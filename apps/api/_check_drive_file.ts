import { PrismaClient } from '@prisma/client';
import zlib from 'zlib';
import { driveService } from './src/services/drive.service';

const prisma = new PrismaClient();

async function analyze(buffer: Buffer, name: string) {
  const raw = buffer.toString('latin1');
  const decodeds: string[] = [];
  const re = /stream\r?\n([\s\S]*?)\r?\n?endstream/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw)) !== null) {
    const data = Buffer.from(m[1], 'latin1');
    try {
      decodeds.push(zlib.inflateSync(data).toString('utf8'));
    } catch {
      /* no inflatable */
    }
  }
  const joined = decodeds.join('\n');
  const hexSeq = (s: string) =>
    Array.from(s)
      .map((ch) => ch.charCodeAt(0).toString(16).padStart(4, '0'))
      .join('');
  const mojibakeHex = hexSeq('DescripciÃ³n');
  console.log(`[${name}]`);
  console.log('  streams inflables:', decodeds.length);
  console.log('  tiene hex 00F3 (ó correcto):', joined.includes('00f3') || joined.includes('00F3'));
  console.log('  tiene hex 00C300B3 (Ã³ doble-enc.):', joined.includes('00c300b3') || joined.includes('00C300B3'));
  console.log('  contexto hex Descripci:', JSON.stringify((joined.match(/0044[0-9a-f ]{0,60}(?:00f3|00F3)[0-9a-f ]{0,30}/g) || [])[0] ?? '(no match)'));
  const segs = (joined.match(/.{0,30}(?:00f3|00F3).{0,30}/g) || []).slice(0, 4).map((s) => JSON.stringify(s));
  console.log('  muestras 00F3:', segs.length ? segs.join(' | ') : '(ninguna)');
}

async function main() {
  const user = await prisma.user.findFirst({ where: { googleRefreshToken: { not: null } } });
  if (!user?.googleRefreshToken) throw new Error('Sin token');
  await driveService.authenticateUser(user.id);

  const q = await prisma.quote.findUnique({ where: { folio: 'COT-2024-089' } });
  if (!q?.driveFileId) throw new Error('no driveFileId');

  const res = await (driveService as unknown as {
    client: () => { files: { get: (a: object, b: object) => Promise<{ data: unknown }> } };
  }).client().files.get(
    { fileId: q.driveFileId, alt: 'media' } as object,
    { responseType: 'stream' } as object
  );
  const chunks: Buffer[] = [];
  for await (const c of res.data as AsyncIterable<Buffer>) chunks.push(Buffer.from(c));
  const buf = Buffer.concat(chunks);
  console.log('tamano archivo en Drive:', buf.length);
  await analyze(buf, 'Archivo REAL subido en Drive (COT-2024-089)');
}

main()
  .catch((e) => console.error('ERR:', (e as Error).message))
  .finally(() => prisma.$disconnect());