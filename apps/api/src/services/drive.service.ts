import { drive, auth as googleAuth } from '@googleapis/drive';
import type { drive_v3 } from '@googleapis/drive';
import { Readable } from 'stream';
import { config } from '../config';
import { decryptSecret, encryptSecret } from '../lib/tokenCrypto';
import type { Client } from '@rinsytek_system/shared';

const FOLDER_MIME = 'application/vnd.google-apps.folder';
const DRIVE_SCOPES = config.google.scopes.join(' ');

const TYPE_FOLDERS: Record<string, string> = {
  COTIZACION: 'Cotizaciones',
  FACTURA: 'Facturas',
};

export interface DriveTreeNode {
  name: string;
  fileCount: number;
  children?: DriveTreeNode[];
}

export class DriveService {
  private drive: drive_v3.Drive;
  private accessToken: string | undefined;

  constructor() {
    const oauth = new googleAuth.OAuth2(
      config.google.clientId,
      config.google.clientSecret,
      config.google.redirectUri
    );
    this.drive = drive({ version: 'v3', auth: oauth });
  }

  setCredentials(accessToken: string): void {
    this.accessToken = accessToken;
    const oauth = new googleAuth.OAuth2(
      config.google.clientId,
      config.google.clientSecret,
      config.google.redirectUri
    );
    oauth.setCredentials({ access_token: accessToken });
    this.drive = drive({ version: 'v3', auth: oauth });
  }

  async authenticateUser(userId: string): Promise<void> {
    const { prisma } = await import('../lib/prisma');
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user?.googleAccessToken) {
      throw new Error('No se ha conectado Google Drive. Inicia sesión con Google para sincronizar.');
    }

    // AAD estable: el email. Así un ciphertext no sirve si se copia a otro usuario.
    const aad = (user.email || '').toLowerCase();
    let accessToken = decryptSecret(user.googleAccessToken, aad);
    let refreshToken = decryptSecret(user.googleRefreshToken, aad);
    let expiry = user.googleTokenExpiry;

    const oauth = new googleAuth.OAuth2(
      config.google.clientId,
      config.google.clientSecret,
      config.google.redirectUri
    );

    const expired = !expiry || expiry.getTime() <= Date.now();
    if (expired && refreshToken) {
      oauth.setCredentials({ refresh_token: refreshToken });
      const { credentials } = await oauth.refreshAccessToken();
      if (credentials.access_token) {
        accessToken = credentials.access_token;
      }
      refreshToken = credentials.refresh_token ?? refreshToken;
      expiry = credentials.expiry_date ? new Date(credentials.expiry_date) : null;
      if (!accessToken) {
        throw new Error('Google no devolvió un access_token al refrescar la sesión de Drive');
      }
      await prisma.user.update({
        where: { id: userId },
        data: {
          googleAccessToken: encryptSecret(accessToken, aad),
          googleRefreshToken: refreshToken ? encryptSecret(refreshToken, aad) : null,
          googleTokenExpiry: expiry,
        },
      });
    }

    oauth.setCredentials({ access_token: accessToken });
    this.drive = drive({ version: 'v3', auth: oauth });
    this.accessToken = accessToken;
  }

  static buildOAuthUrl(): string {
    const oauth = new googleAuth.OAuth2(
      config.google.clientId,
      config.google.clientSecret,
      config.google.redirectUri
    );
    return oauth.generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent',
      scope: DRIVE_SCOPES,
      response_type: 'code',
    });
  }

  async getTokenFromCode(code: string): Promise<{ access_token?: string; refresh_token?: string; expiry_date?: number }> {
    const oauth = new googleAuth.OAuth2(
      config.google.clientId,
      config.google.clientSecret,
      config.google.redirectUri
    );
    const { tokens } = await oauth.getToken(code);
    return tokens as { access_token?: string; refresh_token?: string; expiry_date?: number };
  }

  private client(): drive_v3.Drive {
    if (!this.accessToken) {
      throw new Error('No se ha configurado credencial de Google Drive');
    }
    return this.drive;
  }

  async ensureFolder(folderName: string, parentId?: string): Promise<string> {
    const driveClient = this.client();
    const queryParts = [
      `name='${folderName.replace(/'/g, "\\'")}'`,
      `mimeType='${FOLDER_MIME}'`,
    ];
    if (parentId) {
      queryParts.push(`'${parentId}' in parents`);
    } else {
      queryParts.push(`'root' in parents`);
    }

    const res = await driveClient.files.list({
      q: queryParts.join(' and '),
      fields: 'files(id, name)',
      spaces: 'drive',
    });

    const existing = res.data.files?.[0];
    if (existing?.id) {
      return existing.id;
    }

    const created = await driveClient.files.create({
      requestBody: {
        name: folderName,
        mimeType: FOLDER_MIME,
        parents: parentId ? [parentId] : undefined,
      },
      fields: 'id',
    });

    const id = created.data.id;
    if (!id) {
      throw new Error('No se pudo crear la carpeta en Google Drive');
    }
    return id;
  }

  async uploadPdf(
    fileBuffer: Buffer,
    fileName: string,
    folderId: string
  ): Promise<{ id: string; webViewLink: string }> {
    const driveClient = this.client();
    const res = await driveClient.files.create({
      requestBody: {
        name: fileName,
        mimeType: 'application/pdf',
        parents: [folderId],
      },
      media: {
        mimeType: 'application/pdf',
        body: Readable.from(fileBuffer),
      },
      fields: 'id, webViewLink',
    });
    return {
      id: res.data.id ?? '',
      webViewLink: res.data.webViewLink ?? '',
    };
  }

  async updateFile(fileId: string, fileBuffer: Buffer): Promise<void> {
    const driveClient = this.client();
    await driveClient.files.update({
      fileId,
      media: {
        mimeType: 'application/pdf',
        body: Readable.from(fileBuffer),
      },
    });
  }

  async setupClientFolder(client: { razonSocial: string; driveFolderId?: string | null }): Promise<string> {
    if (client.driveFolderId) {
      return client.driveFolderId;
    }
    const rootId = await this.ensureFolder(config.drive.rootFolder);
    const clientsId = await this.ensureFolder('Clientes', rootId);
    const folderId = await this.ensureFolder(client.razonSocial, clientsId);
    return folderId;
  }

  async getFolderTree(): Promise<DriveTreeNode> {
    const driveClient = this.client();
    const rootId = await this.ensureFolder(config.drive.rootFolder);
    return this.buildTreeNode(driveClient, rootId, config.drive.rootFolder);
  }

  private async buildTreeNode(
    driveClient: drive_v3.Drive,
    folderId: string,
    name: string
  ): Promise<DriveTreeNode> {
    const [subfoldersRes, filesRes] = await Promise.all([
      driveClient.files.list({
        q: `'${folderId}' in parents and mimeType='${FOLDER_MIME}' and trashed=false`,
        fields: 'files(id, name)',
        spaces: 'drive',
        pageSize: 1000,
      }),
      driveClient.files.list({
        q: `'${folderId}' in parents and mimeType!='${FOLDER_MIME}' and trashed=false`,
        fields: 'files(id)',
        spaces: 'drive',
        pageSize: 1000,
      }),
    ]);

    const children: DriveTreeNode[] = [];
    let fileCount = filesRes.data.files?.length ?? 0;
    for (const folder of subfoldersRes.data.files ?? []) {
      const child = await this.buildTreeNode(driveClient, folder.id!, folder.name!);
      fileCount += child.fileCount;
      children.push(child);
    }

    return { name, fileCount, children: children.length ? children : undefined };
  }
}

export const driveService = new DriveService();
