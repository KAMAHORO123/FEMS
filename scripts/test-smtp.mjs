/**
 * Test Gmail SMTP from auth-service .env
 * Usage: node scripts/test-smtp.mjs
 */
import 'dotenv/config';
import nodemailer from 'nodemailer';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { config } from 'dotenv';

config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '../services/auth-service/.env') });

const user = process.env.EMAIL_USER?.trim();
const pass = process.env.EMAIL_PASS?.replace(/\s+/g, '');

if (!user || !pass) {
  console.error('Set EMAIL_USER and EMAIL_PASS in services/auth-service/.env');
  process.exit(1);
}

const transport = nodemailer.createTransport({
  service: 'gmail',
  auth: { user, pass },
});

console.log(`Testing SMTP for ${user}...`);

try {
  await transport.verify();
  console.log('SMTP connection OK');

  const to = process.argv[2] || user;
  const info = await transport.sendMail({
    from: `"FEMS System" <${user}>`,
    to,
    subject: 'FEMS SMTP test',
    text: 'If you received this, OTP emails are configured correctly.',
  });
  console.log('Test email sent:', info.messageId);
} catch (error) {
  console.error('SMTP failed:', error instanceof Error ? error.message : error);
  console.error('\nCheck:');
  console.error('- EMAIL_USER is the Gmail that created the "FEMS system" app password');
  console.error('- 2-Step Verification is enabled');
  console.error('- App password is copied without spaces');
  process.exit(1);
}
