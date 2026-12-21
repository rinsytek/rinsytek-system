import nodemailer, { type Transporter } from 'nodemailer';
import { config } from '../config';

export interface EnviarCorreoInput {
  to: string | string[];
  subject: string;
  text?: string;
  html?: string;
  attachments?: { filename: string; content: Buffer; contentType?: string }[];
}

export class EmailService {
  private transporter: Transporter;

  constructor() {
    this.transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      auth:
        config.smtp.user && config.smtp.password
          ? { user: config.smtp.user, pass: config.smtp.password }
          : undefined,
    });
  }

  get configured(): boolean {
    return Boolean(config.smtp.host && config.smtp.fromEmail);
  }

  async enviar(input: EnviarCorreoInput): Promise<{ messageId: string | undefined }> {
    if (!this.configured) {
      throw new Error(
        'SMTP no configurado. Define SMTP_HOST, SMTP_FROM_EMAIL y credenciales en el archivo .env de apps/api.'
      );
    }
    const from = `"${config.smtp.fromName}" <${config.smtp.fromEmail}>`;
    const info = await this.transporter.sendMail({
      from,
      to: Array.isArray(input.to) ? input.to.join(', ') : input.to,
      subject: input.subject,
      text: input.text,
      html: input.html,
      attachments: input.attachments,
    });
    return { messageId: info.messageId };
  }
}

export const emailService = new EmailService();