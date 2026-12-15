import { ADMIN_CLIENT_JS } from './client.ts';
import { adminClientTranslations } from './client-messages.ts';
import { tAdmin, translateAdminMarkup } from './locale.ts';

let englishClient: string | undefined;

export function localizedAdminClient(english: boolean) {
  if (!english) return ADMIN_CLIENT_JS;
  if (englishClient !== undefined) return englishClient;

  const edits = [];
  for (const [left, token, right, text, kind] of adminClientTranslations) {
    const localized = kind.endsWith('html')
      ? translateAdminMarkup(text, phrase => tAdmin(phrase, 'en'))
      : tAdmin(text, 'en');
    if (localized === text) continue;
    const anchor = left + token + right;
    const start = ADMIN_CLIENT_JS.indexOf(anchor);
    if (start < 0 || ADMIN_CLIENT_JS.indexOf(anchor, start + anchor.length) >= 0) continue;
    const offset = start + left.length;
    const value = kind.startsWith('string') ? JSON.stringify(localized)
      : token.slice(0, 1) + JSON.stringify(localized).slice(1, -1).replace(/[`\$]/g, '\\$&')
        + (kind.startsWith('tail') ? '`' : '${');
    edits.push({ offset, end: offset + token.length, value });
  }
  let code = ADMIN_CLIENT_JS;
  for (const { offset, end, value } of edits.sort((a, b) => b.offset - a.offset)) {
    code = code.slice(0, offset) + value + code.slice(end);
  }
  englishClient = code.replaceAll("'ko-KR'", "'en-US'").replaceAll('"ko-KR"', '"en-US"');
  return englishClient;
}
