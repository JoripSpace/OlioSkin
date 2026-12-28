import { decryptJson } from '../security.ts';
import { processOutboxBatch } from './outbox.ts';
import { siteConfig } from '../site-config.ts';
import type { AppEnv } from '../types.ts';

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type InquiryEmailSettings = {
  enabled: boolean;
  recipients: string[];
  subjectPrefix: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecurity: 'ssl' | 'starttls';
  smtpUsername: string;
  smtpPassword: string;
  smtpFromEmail: string;
  smtpFromName: string;
};

type SocketLike = {
  readable: ReadableStream;
  writable: WritableStream;
  startTls(options?: { expectedServerHostname?: string }): SocketLike;
  close(): Promise<void>;
};

export function parseEmailList(value: unknown) {
  const raw = typeof value === 'string' ? value : '';
  const addresses = raw
    .split(/[\s,;]+/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  if (!addresses.length || addresses.length > 10 || addresses.some((item) => item.length > 254 || !emailPattern.test(item))) {
    return null;
  }
  return [...new Set(addresses)];
}

function settingText(settings: Record<string, string>, key: string) {
  return String(settings[key] ?? '').trim();
}

export async function inquiryEmailSettingsFromSiteSettings(
  settings: Record<string, string>,
  encryptionKey: string,
): Promise<InquiryEmailSettings> {
  let smtpPassword = '';
  const cipher = settingText(settings, 'smtp_password_cipher');
  if (cipher) {
    try {
      const decrypted = await decryptJson<{ value?: string }>(cipher, encryptionKey);
      smtpPassword = typeof decrypted.value === 'string' ? decrypted.value : '';
    } catch {
      smtpPassword = '';
    }
  }
  const port = Number.parseInt(settingText(settings, 'smtp_port') || '587', 10);
  const security = settingText(settings, 'smtp_security');
  return {
    enabled: settingText(settings, 'inquiry_email_enabled') === '1',
    recipients: parseEmailList(settingText(settings, 'inquiry_notification_email')) ?? [],
    subjectPrefix: settingText(settings, 'inquiry_subject_prefix'),
    smtpHost: settingText(settings, 'smtp_host'),
    smtpPort: Number.isSafeInteger(port) ? port : 587,
    smtpSecurity: security === 'ssl' ? 'ssl' : 'starttls',
    smtpUsername: settingText(settings, 'smtp_username'),
    smtpPassword,
    smtpFromEmail: settingText(settings, 'smtp_from_email').toLowerCase(),
    smtpFromName: settingText(settings, 'smtp_from_name'),
  };
}

export async function readInquiryEmailSettings(db: D1Database, encryptionKey: string) {
  const keys = [
    'inquiry_email_enabled', 'inquiry_notification_email', 'inquiry_subject_prefix',
    'smtp_host', 'smtp_port', 'smtp_security', 'smtp_username', 'smtp_password_cipher',
    'smtp_from_email', 'smtp_from_name',
  ];
  const { results } = await db.prepare(
    `SELECT setting_key,setting_value FROM site_settings WHERE setting_key IN (${keys.map(() => '?').join(',')})`,
  ).bind(...keys).all<{ setting_key: string; setting_value: string }>();
  return inquiryEmailSettingsFromSiteSettings(Object.fromEntries(results.map((row) => [row.setting_key, row.setting_value])), encryptionKey);
}

export function inquiryEmailReady(settings: InquiryEmailSettings) {
  return Boolean(
    settings.enabled
      && settings.recipients.length
      && settings.smtpHost
      && settings.smtpFromEmail
      && emailPattern.test(settings.smtpFromEmail)
      && settings.smtpPort !== 25
      && (!settings.smtpUsername || settings.smtpPassword),
  );
}

function safeHeader(value: string) {
  return value.replace(/[\r\n\u0000]/g, ' ').trim();
}

function emailSiteSettings() {
  const emailDomain = String(siteConfig.emailDomain ?? siteConfig.id)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9.-]/g, '')
    .replace(/^[.-]+|[.-]+$/g, '') || 'localhost';
  const adminBaseUrl = String(siteConfig.adminBaseUrl ?? '').trim().replace(/\/+$/, '');
  return {
    emailDomain,
    adminUrl: adminBaseUrl ? `${adminBaseUrl}/forms/submissions` : '',
  };
}

function base64Bytes(value: string) {
  const bytes = encoder.encode(value);
  let binary = '';
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return btoa(binary);
}

function base64Ascii(value: string) {
  return btoa(value);
}

function encodedHeader(value: string) {
  return `=?UTF-8?B?${base64Bytes(safeHeader(value))}?=`;
}

function wrapBase64(value: string) {
  return value.match(/.{1,76}/g)?.join('\r\n') ?? '';
}

function formatAddress(email: string, name: string) {
  return name ? `${encodedHeader(name)} <${email}>` : `<${email}>`;
}

function normalizeBody(value: string) {
  return value.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').map((line) => (line.startsWith('.') ? `.${line}` : line)).join('\r\n');
}

type SmtpReply = { code: number; lines: string[] };

class SmtpConnection {
  private socket: SocketLike;
  private reader: ReadableStreamDefaultReader<Uint8Array>;
  private writer: WritableStreamDefaultWriter<Uint8Array>;
  private buffer = '';
  private readonly timeoutMs = 15_000;

  constructor(socket: SocketLike) {
    this.socket = socket;
    this.reader = socket.readable.getReader() as ReadableStreamDefaultReader<Uint8Array>;
    this.writer = socket.writable.getWriter() as WritableStreamDefaultWriter<Uint8Array>;
  }

  private async readChunk() {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        this.reader.read(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('smtp_timeout')), this.timeoutMs);
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  private async readLine() {
    while (!this.buffer.includes('\r\n')) {
      const result = await this.readChunk();
      if (result.done) throw new Error('smtp_connection_closed');
      this.buffer += decoder.decode(result.value, { stream: true });
    }
    const index = this.buffer.indexOf('\r\n');
    const line = this.buffer.slice(0, index);
    this.buffer = this.buffer.slice(index + 2);
    return line;
  }

  async reply(): Promise<SmtpReply> {
    const lines: string[] = [];
    let code = 0;
    while (true) {
      const line = await this.readLine();
      const match = /^(\d{3})([- ])(.*)$/.exec(line);
      if (!match) throw new Error('smtp_invalid_reply');
      code = Number(match[1]);
      lines.push(match[3]);
      if (match[2] === ' ') return { code, lines };
    }
  }

  async write(value: string) {
    await this.writer.write(encoder.encode(value));
  }

  async command(value: string, expected: number[]) {
    await this.write(`${value}\r\n`);
    const reply = await this.reply();
    if (!expected.includes(reply.code)) throw new Error(`smtp_${reply.code}`);
    return reply;
  }

  async upgradeTls(hostname: string) {
    this.reader.releaseLock();
    this.writer.releaseLock();
    this.socket = this.socket.startTls({ expectedServerHostname: hostname });
    this.reader = this.socket.readable.getReader() as ReadableStreamDefaultReader<Uint8Array>;
    this.writer = this.socket.writable.getWriter() as WritableStreamDefaultWriter<Uint8Array>;
    this.buffer = '';
  }

  async close() {
    try { this.reader.releaseLock(); } catch { /* already released */ }
    try { this.writer.releaseLock(); } catch { /* already released */ }
    try { await this.socket.close(); } catch { /* best effort */ }
  }

  async quit() {
    try { await this.command('QUIT', [221, 250]); } finally { await this.close(); }
  }
}

async function openSmtpConnection(settings: InquiryEmailSettings) {
  const { connect } = await import('cloudflare:sockets');
  const { emailDomain } = emailSiteSettings();
  const socket = connect(
    { hostname: settings.smtpHost, port: settings.smtpPort },
    { secureTransport: settings.smtpSecurity === 'ssl' ? 'on' : 'starttls', allowHalfOpen: false },
  );
  const connection = new SmtpConnection(socket);
  try {
    const greeting = await connection.reply();
    if (greeting.code !== 220) throw new Error(`smtp_${greeting.code}`);
    let capabilities = await connection.command(`EHLO ${emailDomain}`, [250]);
    if (settings.smtpSecurity === 'starttls') {
      await connection.command('STARTTLS', [220]);
      await connection.upgradeTls(settings.smtpHost);
      capabilities = await connection.command(`EHLO ${emailDomain}`, [250]);
    }
    if (settings.smtpUsername) {
      if (!settings.smtpPassword) throw new Error('smtp_auth_credentials_missing');
      const authLine = capabilities.lines.find((line) => /^AUTH\s/i.test(line));
      if (authLine && /\bPLAIN\b/i.test(authLine)) {
        await connection.command(`AUTH PLAIN ${base64Ascii(`\u0000${settings.smtpUsername}\u0000${settings.smtpPassword}`)}`, [235]);
      } else {
        await connection.command('AUTH LOGIN', [334]);
        await connection.command(base64Ascii(settings.smtpUsername), [334]);
        await connection.command(base64Ascii(settings.smtpPassword), [235]);
      }
    }
    return connection;
  } catch (error) {
    await connection.close();
    throw error;
  }
}

function inquiryMessage(settings: InquiryEmailSettings, item: { publicCode: string; category: string; subject: string; body: string }, contact: { name: string; phone: string; email: string }) {
  const { emailDomain, adminUrl } = emailSiteSettings();
  const subject = `${settings.subjectPrefix}${item.subject}`.trim();
  const text = [
    '새 제출 내역이 있습니다.',
    '',
    `접수번호: ${item.publicCode}`,
    `분류: ${item.category}`,
    `제목: ${item.subject}`,
    ...(contact.name || contact.phone || contact.email ? [`이름: ${contact.name}`,
    `연락처: ${contact.phone}`,
    `이메일: ${contact.email || '입력하지 않음'}`,
    '',
    '문의 내용'] : []),
    item.body,
    ...(adminUrl ? ['', `관리자 화면: ${adminUrl}`] : []),
  ].join('\n');
  const headers = [
    `From: ${formatAddress(settings.smtpFromEmail, settings.smtpFromName)}`,
    `To: ${settings.recipients.join(', ')}`,
    ...(contact.email ? [`Reply-To: <${contact.email}>`] : []),
    `Subject: ${encodedHeader(subject)}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${item.publicCode.replace(/[^A-Z0-9-]/gi, '')}@${emailDomain}>`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    wrapBase64(base64Bytes(text)),
  ];
  return normalizeBody(headers.join('\n'));
}

export async function sendInquiryEmail(
  settings: InquiryEmailSettings,
  item: { publicCode: string; category: string; subject: string; body: string },
  contact: { name: string; phone: string; email: string },
) {
  const connection = await openSmtpConnection(settings);
  try {
    await connection.command(`MAIL FROM:<${settings.smtpFromEmail}>`, [250]);
    for (const recipient of settings.recipients) await connection.command(`RCPT TO:<${recipient}>`, [250, 251]);
    await connection.command('DATA', [354]);
    await connection.write(`${inquiryMessage(settings, item, contact)}\r\n.\r\n`);
    const sent = await connection.reply();
    if (![250, 251].includes(sent.code)) throw new Error(`smtp_${sent.code}`);
    await connection.quit();
  } catch (error) {
    await connection.close();
    throw error;
  }
}

export async function testInquirySmtpConnection(settings: InquiryEmailSettings) {
  const connection = await openSmtpConnection(settings);
  await connection.command('NOOP', [250]);
  await connection.quit();
}

export async function processInquiryEmailOutbox(env: AppEnv['Bindings']) {
  const settings = await readInquiryEmailSettings(env.DB, env.DATA_ENCRYPTION_KEY);
  if (!inquiryEmailReady(settings)) return { examined: 0, completed: 0 };
  return processOutboxBatch(env.DB, {
    'email.form_received': async (event) => {
      const item = await env.DB.prepare('SELECT f.title FROM form_submissions s JOIN forms f ON f.id=s.form_id WHERE s.id=?')
        .bind(event.aggregateId).first<{title:string}>();
      if (!item) return;
      await sendInquiryEmail(settings, {
        publicCode: event.aggregateId, category: '폼 접수', subject: item.title,
        body: '제출 내용은 관리자 화면에서 확인해 주세요.',
      }, { name:'', phone:'', email:'' });
    },
    'email.inquiry_received': async (event) => {
      const item = await env.DB.prepare(
        'SELECT public_code,category,subject,body,contact_cipher FROM inquiries WHERE id=?',
      ).bind(event.aggregateId).first<{ public_code: string; category: string; subject: string; body: string; contact_cipher: string }>();
      if (!item) return;
      const contact = await decryptJson<{ name: string; phone: string; email: string }>(item.contact_cipher, env.DATA_ENCRYPTION_KEY);
      await sendInquiryEmail(settings, {
        publicCode: item.public_code,
        category: item.category,
        subject: item.subject,
        body: item.body,
      }, contact);
    },
  }, 10);
}
