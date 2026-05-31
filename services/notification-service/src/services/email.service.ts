import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

export interface EmailPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

function buildFromAddress(): string {
  const user = process.env.EMAIL_USER?.trim();
  const from = process.env.EMAIL_FROM?.trim();

  if (from && from.includes('@')) {
    return from;
  }

  const displayName = from?.replace(/[<>]/g, '').trim() || 'FEMS System';
  if (user) {
    return `"${displayName}" <${user}>`;
  }

  return 'FEMS System <noreply@fems.local>';
}

export class EmailService {
  private transporter: Transporter | null = null;
  private smtpConfigured = false;

  private getTransporter(): Transporter {
    if (!this.transporter) {
      const host = process.env.EMAIL_HOST || 'smtp.gmail.com';
      const port = parseInt(process.env.EMAIL_PORT || '587', 10);
      const user = process.env.EMAIL_USER?.trim();
      const pass = process.env.EMAIL_PASS?.replace(/\s+/g, '');

      if (host && user && pass) {
        this.smtpConfigured = true;
        this.transporter = nodemailer.createTransport({
          host,
          port,
          secure: process.env.EMAIL_SECURE === 'true',
          auth: { user, pass },
          requireTLS: true,
        });
        void this.transporter
          .verify()
          .then(() => console.log(`[EmailService] SMTP ready (${host})`))
          .catch((err: Error) => console.error('[EmailService] SMTP verify failed:', err.message));
      } else {
        this.transporter = nodemailer.createTransport({ jsonTransport: true });
        console.warn('[EmailService] SMTP not configured – using jsonTransport (dev mode)');
      }
    }
    return this.transporter;
  }

  async send(payload: EmailPayload): Promise<{ messageId: string; preview?: string }> {
    const from = buildFromAddress();
    const result = await this.getTransporter().sendMail({
      from,
      to: payload.to,
      subject: payload.subject,
      text: payload.text,
      html: payload.html || payload.text,
    });

    if (this.smtpConfigured) {
      console.log(`[EmailService] Sent to ${payload.to}: ${result.messageId}`);
    }

    return {
      messageId: result.messageId,
      preview: typeof result.message === 'string' ? result.message : undefined,
    };
  }
}
