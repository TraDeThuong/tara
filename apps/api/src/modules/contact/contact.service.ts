import type {
  ContactListMeta,
  ContactListQuery,
  ContactMessageDto,
  CreateContactBody,
  CreateContactResponse,
} from '@tara/contracts';
import type { ContactMessage } from '../../generated/prisma/client.js';
import { env, isMailConfigured } from '../../shared/config/env.js';
import { prisma } from '../../shared/db/prisma.js';
import { AppError } from '../../shared/errors/app-error.js';
import { logger } from '../../shared/logging/logger.js';
import {
  escapeHtml,
  getContactNotifyEmail,
  getMailProvider,
  sanitizeHeaderValue,
} from '../../shared/mail/mail.provider.js';
import { resolvePublicOwnerId } from '../portfolio/portfolio.public.js';

function mapContactMessageDto(row: ContactMessage): ContactMessageDto {
  return {
    id: row.id,
    senderName: row.senderName,
    senderEmail: row.senderEmail,
    subject: row.subject,
    message: row.message,
    isRead: row.isRead,
    readAt: row.readAt ? row.readAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

/**
 * Send an asynchronous Gmail SMTP alert to the owner when a new contact message arrives.
 * Never throws so mail provider latency or outages never block the public `201` response.
 */
async function sendNewContactNotification(message: ContactMessageDto): Promise<void> {
  if (!isMailConfigured(env)) {
    return;
  }

  const recipient = getContactNotifyEmail();
  if (!recipient) {
    return;
  }

  const safeName = sanitizeHeaderValue(message.senderName).replace(/"/g, '');
  const safeEmail = sanitizeHeaderValue(message.senderEmail);
  const safeSubject = sanitizeHeaderValue(message.subject);
  const inboxUrl = `${env.WEB_ORIGIN}/admin/inbox`;

  const text = [
    `New contact message received on TARA Portfolio`,
    ``,
    `From: ${message.senderName} <${message.senderEmail}>`,
    `Subject: ${message.subject}`,
    `Received At (UTC): ${message.createdAt}`,
    ``,
    `Message:`,
    message.message,
    ``,
    `---`,
    `Tip: Reply directly to this email to respond to ${message.senderEmail}, or manage it in Admin Inbox:`,
    inboxUrl,
  ].join('\n');

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a; line-height: 1.6;">
      <div style="border: 1px solid #cbd5e1; border-radius: 12px; padding: 24px; background: #f8fafc;">
        <p style="margin: 0 0 8px; font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; color: #0284c7; font-weight: 700;">
          TARA Portfolio // New Contact
        </p>
        <h2 style="margin: 0 0 16px; font-size: 20px; color: #0f172a;">
          ${escapeHtml(message.subject)}
        </h2>
        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; margin-bottom: 16px; font-size: 14px;">
          <p style="margin: 0 0 4px;"><strong>From:</strong> ${escapeHtml(message.senderName)} &lt;${escapeHtml(message.senderEmail)}&gt;</p>
          <p style="margin: 0; color: #64748b; font-size: 12px;"><strong>Received (UTC):</strong> ${escapeHtml(message.createdAt)}</p>
        </div>
        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; white-space: pre-wrap; font-size: 14px; color: #1e293b;">
${escapeHtml(message.message)}
        </div>
        <p style="margin: 20px 0 0; font-size: 13px; color: #475569;">
          You can <strong>Reply</strong> directly to this email to respond to <code>${escapeHtml(message.senderEmail)}</code>, or open
          <a href="${escapeHtml(inboxUrl)}" style="color: #0284c7; font-weight: 600;">Admin Inbox</a>.
        </p>
      </div>
    </div>
  `.trim();

  try {
    await getMailProvider().send({
      to: recipient,
      replyTo: safeName ? `"${safeName}" <${safeEmail}>` : safeEmail,
      subject: `[TARA Contact] ${safeSubject}`,
      text,
      html,
    });
  } catch (err) {
    logger.error(
      { err, contactMessageId: message.id },
      'Failed to send contact email notification.',
    );
  }
}

export async function submitPublicContact(body: CreateContactBody): Promise<CreateContactResponse> {
  const ownerId = await resolvePublicOwnerId();

  const created = await prisma.contactMessage.create({
    data: {
      ownerId,
      senderName: body.senderName,
      senderEmail: body.senderEmail,
      subject: body.subject,
      message: body.message,
    },
  });

  const dto = mapContactMessageDto(created);
  void sendNewContactNotification(dto);

  return {
    id: dto.id,
    createdAt: dto.createdAt,
  };
}

export async function listAdminContactMessages(
  ownerId: string,
  query: ContactListQuery,
): Promise<{ items: ContactMessageDto[]; meta: ContactListMeta }> {
  const where = {
    ownerId,
    ...(query.isRead !== undefined ? { isRead: query.isRead } : {}),
  };

  const [rows, total, unreadCount] = await Promise.all([
    prisma.contactMessage.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }],
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.contactMessage.count({ where }),
    prisma.contactMessage.count({ where: { ownerId, isRead: false } }),
  ]);

  return {
    items: rows.map(mapContactMessageDto),
    meta: {
      total,
      unreadCount,
      page: query.page,
      limit: query.limit,
    },
  };
}

export async function getAdminContactMessage(
  ownerId: string,
  id: string,
): Promise<ContactMessageDto> {
  const message = await prisma.contactMessage.findFirst({
    where: { id, ownerId },
  });

  if (!message) {
    throw AppError.notFound('CONTACT_MESSAGE_NOT_FOUND', 'Contact message not found.');
  }

  return mapContactMessageDto(message);
}

export async function markAdminContactRead(
  ownerId: string,
  id: string,
  isRead: boolean,
): Promise<ContactMessageDto> {
  const existing = await prisma.contactMessage.findFirst({
    where: { id, ownerId },
    select: { id: true },
  });

  if (!existing) {
    throw AppError.notFound('CONTACT_MESSAGE_NOT_FOUND', 'Contact message not found.');
  }

  const updated = await prisma.contactMessage.update({
    where: { id },
    data: {
      isRead,
      readAt: isRead ? new Date() : null,
    },
  });

  return mapContactMessageDto(updated);
}

export async function deleteAdminContactMessage(ownerId: string, id: string): Promise<void> {
  const result = await prisma.contactMessage.deleteMany({
    where: { id, ownerId },
  });

  if (result.count === 0) {
    throw AppError.notFound('CONTACT_MESSAGE_NOT_FOUND', 'Contact message not found.');
  }
}
