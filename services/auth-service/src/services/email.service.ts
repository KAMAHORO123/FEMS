import nodemailer, { Transporter } from 'nodemailer';

function getFrontendUrl(): string {
  const url = process.env.FRONTEND_URL?.trim() || 'http://localhost:5173';
  return url.replace(/\/$/, '');
}

function buildPasswordResetLink(resetToken: string): string {
  return `${getFrontendUrl()}/reset-password?token=${encodeURIComponent(resetToken)}`;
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

function getSmtpCredentials(): { user: string; pass: string } | null {
  const user = process.env.EMAIL_USER?.trim();
  const pass = process.env.EMAIL_PASS?.replace(/\s+/g, '');

  if (!user || !pass) {
    return null;
  }

  return { user, pass };
}

export class EmailService {
  private transporter: Transporter | null = null;
  private readyPromise: Promise<void> | null = null;

  private createTransporter(): Transporter {
    const credentials = getSmtpCredentials();
    if (!credentials) {
      throw new Error('EMAIL_USER and EMAIL_PASS must be set in the auth-service .env file.');
    }

    const host = process.env.EMAIL_HOST || 'smtp.gmail.com';
    const port = parseInt(process.env.EMAIL_PORT || '587', 10);
    const secure = process.env.EMAIL_SECURE === 'true' || port === 465;

    return nodemailer.createTransport({
      host,
      port,
      secure,
      auth: credentials,
      requireTLS: !secure,
    });
  }

  private resetConnection(): void {
    this.transporter = null;
    this.readyPromise = null;
  }

  async ensureReady(): Promise<void> {
    if (this.readyPromise) {
      return this.readyPromise;
    }

    this.readyPromise = (async () => {
      const credentials = getSmtpCredentials();
      if (!credentials) {
        throw new Error('EMAIL_USER and EMAIL_PASS must be set in the auth-service .env file.');
      }

      if (credentials.pass.length !== 16) {
        throw new Error(
          'EMAIL_PASS must be a 16-character Gmail App Password. Generate one in Google Account → Security → App passwords.'
        );
      }

      this.transporter = this.createTransporter();
      await this.transporter.verify();
      console.log(`[EmailService] SMTP ready — sending as ${buildFromAddress()}`);
    })().catch((error) => {
      this.resetConnection();
      throw error;
    });

    return this.readyPromise;
  }

  isConfigured(): boolean {
    return getSmtpCredentials() !== null;
  }

  async sendOtpEmail(to: string, otpCode: string, purpose: string): Promise<void> {
    const subject = 'Your FEMS verification code';
    const text = `Your verification code for ${purpose} is: ${otpCode}\n\nThis code expires in 10 minutes. Do not share it with anyone.`;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto;">
        <h2 style="color: #c2410c;">Fire Extinguisher Management System</h2>
        <p>Your verification code for <strong>${purpose}</strong> is:</p>
        <p style="font-size: 28px; font-weight: bold; letter-spacing: 4px; color: #1f2937;">${otpCode}</p>
        <p style="color: #6b7280; font-size: 14px;">This code expires in 10 minutes. Do not share it with anyone.</p>
      </div>
    `;
    await this.sendMail(to, subject, text, html);
  }

  async sendPasswordResetEmail(to: string, resetToken: string): Promise<void> {
    const resetLink = buildPasswordResetLink(resetToken);
    const subject = 'Reset your FEMS password';
    const text = [
      'We received a request to reset your FEMS password.',
      '',
      `Open this link to choose a new password (valid for 1 hour):`,
      resetLink,
      '',
      'If you did not request this, you can ignore this email.',
    ].join('\n');
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #1f2937;">
        <h2 style="color: #c2410c;">Reset your password</h2>
        <p>We received a request to reset your FEMS account password.</p>
        <p style="margin: 24px 0;">
          <a href="${resetLink}" style="display: inline-block; background: #e63946; color: #ffffff; text-decoration: none; padding: 12px 20px; border-radius: 8px; font-weight: bold;">
            Reset password
          </a>
        </p>
        <p style="color: #6b7280; font-size: 14px;">This link expires in 1 hour. If the button does not work, copy and paste this URL into your browser:</p>
        <p style="font-size: 13px; word-break: break-all; color: #374151;">${resetLink}</p>
        <p style="color: #6b7280; font-size: 14px;">If you did not request a password reset, you can safely ignore this email.</p>
      </div>
    `;
    await this.sendMail(to, subject, text, html);
  }

  private async sendMail(to: string, subject: string, text: string, html: string): Promise<void> {
    try {
      await this.ensureReady();
      if (!this.transporter) {
        throw new Error('Email transport is not available.');
      }

      const info = await this.transporter.sendMail({
        from: buildFromAddress(),
        to,
        subject,
        text,
        html,
      });

      console.log(`[EmailService] Sent to ${to}: ${info.messageId}`);
    } catch (error) {
      this.resetConnection();
      const message = error instanceof Error ? error.message : 'Unknown email error';
      throw new Error(`Failed to send email: ${message}`);
    }
  }
}

export const emailService = new EmailService();
