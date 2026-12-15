import { getCookie, setCookie } from 'hono/cookie';
import { html } from 'hono/html';
import type { Context } from 'hono';
import type { AppEnv } from '../types.ts';
import { englishAdminMessages } from './locale-messages.ts';

export type AdminLocale = 'ko' | 'en';

const cookieName = 'jorip_admin_locale';
const hangul = /\p{Script=Hangul}/u;
const interpolation = '\uE000';
let renderingLocale: AdminLocale = 'ko';
const englishTemplates = new WeakMap<TemplateStringsArray, TemplateStringsArray>();

export function parseAdminLocale(value: unknown): AdminLocale | undefined {
  return value === 'ko' || value === 'en' ? value : undefined;
}

export async function readAdminLocale(c: Context<AppEnv>, username?: string): Promise<AdminLocale> {
  if (username) {
    const row = await c.env.DB.prepare('SELECT interface_locale FROM admin_accounts WHERE username=?')
      .bind(username).first<{ interface_locale: string | null }>();
    const stored = parseAdminLocale(row?.interface_locale);
    if (stored) return stored;
  }
  return parseAdminLocale(getCookie(c, cookieName)) ?? 'ko';
}

export async function saveAdminLocale(c: Context<AppEnv>, locale: AdminLocale, username?: string) {
  if (username) {
    await c.env.DB.prepare('UPDATE admin_accounts SET interface_locale=? WHERE username=?').bind(locale, username).run();
  }
  setCookie(c, cookieName, locale, {
    path: '/',
    httpOnly: true,
    sameSite: 'Lax',
    secure: new URL(c.req.url).protocol === 'https:',
    maxAge: 60 * 60 * 24 * 365,
  });
}

export function withAdminLocale<T>(locale: AdminLocale | undefined, render: () => T): T {
  const previous = renderingLocale;
  renderingLocale = locale ?? 'ko';
  try {
    return render();
  } finally {
    renderingLocale = previous;
  }
}

export function adminLocale() {
  return renderingLocale;
}

export function adminFormatLocale() {
  return renderingLocale === 'en' ? 'en-US' : 'ko-KR';
}

export function formatAdminWon(value: number) {
  if (renderingLocale === 'ko') return value.toLocaleString('ko-KR') + '원';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'KRW', currencyDisplay: 'narrowSymbol' }).format(value);
}

export function tAdmin(message: string, locale = renderingLocale): string {
  if (locale === 'ko' || !hangul.test(message)) return message;
  return message.replace(/^(\s*)([\s\S]*?)(\s*)$/, (original, before: string, phrase: string, after: string) =>
    Object.hasOwn(englishAdminMessages, phrase) ? before + englishAdminMessages[phrase] + after : original,
  );
}

function escapeEnglish(text: string) {
  return text.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]!);
}

// Only author-written markup is passed here. Interpolation values may contain stored content.
export function translateAdminMarkup(markup: string, translate: (message: string) => string): string {
  const text = (value: string) => value.split(interpolation).map(part => {
    const localized = translate(part);
    return localized === part ? part : escapeEnglish(localized);
  }).join(interpolation);
  let result = '';
  let cursor = 0;
  for (const tag of markup.matchAll(/<!--[\s\S]*?-->|<\/?[a-zA-Z](?:[^"'<>]|"[^"]*"|'[^']*')*>/g)) {
    result += text(markup.slice(cursor, tag.index));
    result += tag[0].startsWith('<!--') ? tag[0] : tag[0].replace(
      /(\s)(aria-label|aria-description|placeholder|title|alt|data-copy-success|data-label)=(?:"([^"]*)"|'([^']*)')/g,
      (_match, space: string, name: string, double: string | undefined, single: string | undefined) => {
        const original = double ?? single ?? '';
        const quote = double === undefined ? "'" : '"';
        const localized = text(original);
        if (name === 'data-label') {
          return space + name + '=' + quote + original + quote + (original === localized || original.includes(interpolation) ? '' : ' data-label-en=' + quote + localized + quote);
        }
        return space + name + '=' + quote + localized + quote;
      },
    );
    cursor = tag.index + tag[0].length;
  }
  return result + text(markup.slice(cursor));
}

export function adminHtml(strings: TemplateStringsArray, ...values: Parameters<typeof html> extends [unknown, ...infer V] ? V : never) {
  if (renderingLocale === 'ko' || !strings.some(part => hangul.test(part))) return html(strings, ...values);
  let localized = englishTemplates.get(strings);
  if (!localized) {
    const parts = translateAdminMarkup(strings.join(interpolation), message => tAdmin(message, 'en')).split(interpolation);
    localized = Object.assign(parts, { raw: parts });
    englishTemplates.set(strings, localized);
  }
  return html(localized, ...values);
}
