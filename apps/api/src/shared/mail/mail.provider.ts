import nodemailer, { type Transporter } from 'nodemailer';
import { env, isMailConfigured } from '../config/env.js';
import { logger } from '../logging/logger.js';

export interface MailMessage {
  to: string;
  replyTo?: string;
  subject: string;
  text: string;
  html?: string;
}

export interface MailProvider {
  send(message: MailMessage): Promise<void>;
}

/**
 * Strip CR/LF control characters to prevent email header injection.
 */
export function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

/**
 * Escape HTML special characters before interpolating user-supplied content into email templates.
 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export class GmailSmtpMailProvider implements MailProvider {
  private readonly transporter: Transporter;
  private readonly fromAddress: string;

  constructor(options: { host: string; port: number; user: string; appPassword: string }) {
    this.fromAddress = `"TARA Portfolio" <${options.user}>`;
    this.transporter = nodemailer.createTransport({
      host: options.host,
      port: options.port,
      secure: options.port === 465,
      auth: {
        user: options.user,
        pass: options.appPassword,
      },
    });
  }

  async send(message: MailMessage): Promise<void> {
    await this.transporter.sendMail({
      from: this.fromAddress,
      to: message.to,
      replyTo: message.replyTo,
      subject: sanitizeHeaderValue(message.subject),
      text: message.text,
      html: message.html,
    });
  }
}

export class NoopMailProvider implements MailProvider {
  async send(message: MailMessage): Promise<void> {
    logger.debug(
      { to: message.to, subject: message.subject },
      'Mail notification skipped: SMTP is not configured.',
    );
  }
}

let cachedMailProvider: MailProvider | null = null;

export function getMailProvider(): MailProvider {
  if (!cachedMailProvider) {
    if (isMailConfigured(env)) {
      cachedMailProvider = new GmailSmtpMailProvider({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        user: env.SMTP_USER!,
        appPassword: env.SMTP_APP_PASSWORD!,
      });
    } else {
      cachedMailProvider = new NoopMailProvider();
    }
  }
  return cachedMailProvider;
}

export function getContactNotifyEmail(): string | null {
  return env.CONTACT_NOTIFY_EMAIL ?? env.SMTP_USER ?? null;
}
