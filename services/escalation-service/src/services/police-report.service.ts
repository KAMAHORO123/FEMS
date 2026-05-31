import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { fetchCustomerContact } from '../clients/customer.client.js';

const CUSTOMER_SERVICE_URL = process.env.CUSTOMER_SERVICE_URL || 'http://localhost:4002';

export interface PoliceReportInput {
  assetId: string;
  assetCode: string;
  customerId: string;
  expirationDate: string;
  reportNumber: string;
  escalationId: string;
}

function buildFromAddress(): string {
  const user = process.env.EMAIL_USER?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (from && from.includes('@')) return from;
  const displayName = from?.replace(/[<>]/g, '').trim() || 'FEMS Compliance';
  if (user) return `"${displayName}" <${user}>`;
  return 'FEMS Compliance <noreply@fems.local>';
}

export class PoliceReportService {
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
      } else {
        this.transporter = nodemailer.createTransport({ jsonTransport: true });
        console.warn('[PoliceReportService] SMTP not configured – police reports logged only');
      }
    }
    return this.transporter;
  }

  async sendExpiredAssetReport(input: PoliceReportInput): Promise<{ messageId: string; sent: boolean }> {
    const policeEmail = process.env.POLICE_EMAIL?.trim();
    const enabled = process.env.POLICE_REPORT_ENABLED !== 'false';

    if (!enabled) {
      console.log('[PoliceReportService] Police reporting disabled by POLICE_REPORT_ENABLED=false');
      return { messageId: 'disabled', sent: false };
    }

    if (!policeEmail) {
      console.warn('[PoliceReportService] POLICE_EMAIL is not configured');
      return { messageId: 'missing-email', sent: false };
    }

    const customer = await fetchCustomerContact(input.customerId);
    const customerName = customer?.fullName ?? 'Unknown customer';
    const customerEmail = customer?.email ?? 'N/A';
    const customerPhone = customer?.phoneNumber ?? 'N/A';

    const subject = `Expired fire extinguisher compliance report – ${input.assetCode}`;
    const text = [
      'FEMS Automated Compliance Report',
      '',
      `Report number: ${input.reportNumber}`,
      `Escalation ID: ${input.escalationId}`,
      '',
      'Expired asset details:',
      `- Asset code: ${input.assetCode}`,
      `- Asset ID: ${input.assetId}`,
      `- Expiration date: ${input.expirationDate}`,
      '',
      'Customer details:',
      `- Name: ${customerName}`,
      `- Email: ${customerEmail}`,
      `- Phone: ${customerPhone}`,
      `- Customer ID: ${input.customerId}`,
      '',
      'This extinguisher has passed its expiration date and requires regulatory follow-up.',
    ].join('\n');

    const result = await this.getTransporter().sendMail({
      from: buildFromAddress(),
      to: policeEmail,
      subject,
      text,
    });

    if (this.smtpConfigured) {
      console.log(`[PoliceReportService] Report sent to ${policeEmail}: ${result.messageId}`);
    } else {
      console.log('[PoliceReportService] Dev mode report:', text);
    }

    return { messageId: result.messageId, sent: true };
  }
}
