const allowedTags = new Set([
  'p', 'h2', 'h3', 'h4', 'strong', 'b', 'em', 'i', 'u', 's', 'del', 'span', 'sub', 'sup',
  'blockquote', 'ul', 'ol', 'li', 'pre', 'code', 'br', 'hr', 'a', 'div', 'img',
]);

function escapeText(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function decodeEntities(value: string) {
  return value
    .replace(/&(amp|lt|gt|quot|#39|#x27|nbsp);/gi, (_, entity: string) => ({
      amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", '#x27': "'", nbsp: ' ',
    }[entity.toLowerCase()] ?? _))
    .replace(/&#(x[0-9a-f]+|\d+);/gi, (_, entity: string) => {
      const code = entity.toLowerCase().startsWith('x') ? Number.parseInt(entity.slice(1), 16) : Number.parseInt(entity, 10);
      return Number.isFinite(code) && code >= 32 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    });
}

function plainTextHtml(value: string) {
  return value
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph) => `<p>${escapeText(paragraph).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

function safeHref(value: string) {
  try {
    const url = new URL(value.trim());
    return ['http:', 'https:', 'mailto:'].includes(url.protocol) ? url.toString() : null;
  } catch {
    return null;
  }
}

function attributeValue(attrs: string, name: string) {
  const match = attrs.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return decodeEntities(match?.[1] ?? match?.[2] ?? match?.[3] ?? '');
}

function safeMediaSrc(value: string) {
  const match = value.trim().match(/^\/media\/(site\/[a-z0-9/_-]+\.(?:jpe?g|png|webp|gif))$/i);
  return match ? `/media/${match[1]}` : null;
}

function safeTextAlign(attrs: string) {
  const style = attrs.match(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
  const align = attrs.match(/\balign\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
  const className = attrs.match(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
  const classAlign = (className?.[1] ?? className?.[2] ?? className?.[3] ?? '').match(/\bql-align-(left|center|right|justify)\b/i)?.[1];
  const raw = style?.[1] ?? style?.[2] ?? style?.[3] ?? align?.[1] ?? align?.[2] ?? align?.[3] ?? classAlign ?? '';
  const value = style ? raw.match(/(?:^|;)\s*text-align\s*:\s*(left|center|right|justify)\s*(?:;|$)/i)?.[1] : raw;
  return value && ['left', 'center', 'right', 'justify'].includes(value.toLowerCase()) ? value.toLowerCase() : null;
}

function safeIndent(attrs: string) {
  const className = attrs.match(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
  const level = (className?.[1] ?? className?.[2] ?? className?.[3] ?? '').match(/\bql-indent-([1-8])\b/i)?.[1];
  if (level) return `${Number(level) * 3}em`;
  const inlineIndent = styleValue(attrs, 'padding-left').trim().toLowerCase();
  return /^(?:3|6|9|12|15|18|21|24)em$/.test(inlineIndent) ? inlineIndent : null;
}

function hasClass(attrs: string, name: string) {
  const className = attrs.match(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
  return new RegExp(`(?:^|\\s)${name}(?:\\s|$)`, 'i').test(className?.[1] ?? className?.[2] ?? className?.[3] ?? '');
}

function classNames(attrs: string) {
  const className = attrs.match(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
  return (className?.[1] ?? className?.[2] ?? className?.[3] ?? '').split(/\s+/).filter(Boolean);
}

function styleValue(attrs: string, property: string) {
  const style = attrs.match(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
  const declarations = style?.[1] ?? style?.[2] ?? style?.[3] ?? '';
  return declarations.match(new RegExp(`(?:^|;)\\s*${property}\\s*:\\s*([^;]+)`, 'i'))?.[1]?.trim() ?? '';
}

function safeCssColor(value: string) {
  const normalized = value.trim().toLowerCase();
  if (/^#[0-9a-f]{3,8}$/.test(normalized)) return normalized;
  const rgb = normalized.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*(0|1|0?\.\d+))?\s*\)$/);
  if (rgb && [rgb[1], rgb[2], rgb[3]].every((part) => Number(part) <= 255)) return normalized.replace(/\s+/g, ' ');
  const named = new Set(['black', 'white', 'red', 'green', 'blue', 'gray', 'grey', 'yellow', 'orange', 'purple']);
  return named.has(normalized) ? normalized : null;
}

function safeCssSize(value: string) {
  const normalized = value.trim().toLowerCase();
  const match = normalized.match(/^(\d+(?:\.\d+)?)(px|em|rem|%)$/);
  if (!match) return null;
  const amount = Number(match[1]);
  return amount >= 8 && amount <= 72 ? `${amount}${match[2]}` : null;
}

function safeCssFont(value: string) {
  const normalized = value.trim().toLowerCase().replace(/["']/g, '');
  if (normalized === 'serif') return 'Georgia,serif';
  if (normalized === 'monospace') return 'ui-monospace,monospace';
  if (normalized === 'sans-serif') return 'ui-sans-serif,sans-serif';
  if (normalized === 'georgia,serif') return 'Georgia,serif';
  if (normalized === 'ui-monospace,monospace') return 'ui-monospace,monospace';
  if (normalized === 'ui-sans-serif,sans-serif') return 'ui-sans-serif,sans-serif';
  return null;
}

function safeInlineStyles(attrs: string) {
  const classes = classNames(attrs);
  const styles: string[] = [];
  const sizeClass = classes.find((name) => name === 'ql-size-small' || name === 'ql-size-large' || name === 'ql-size-huge');
  if (sizeClass) styles.push(`font-size:${sizeClass === 'ql-size-small' ? '.75em' : sizeClass === 'ql-size-large' ? '1.5em' : '2.5em'}`);
  const fontClass = classes.find((name) => name === 'ql-font-serif' || name === 'ql-font-monospace');
  if (fontClass) styles.push(`font-family:${fontClass === 'ql-font-serif' ? 'Georgia,serif' : 'ui-monospace,monospace'}`);
  const size = safeCssSize(styleValue(attrs, 'font-size'));
  if (size) styles.push(`font-size:${size}`);
  const font = safeCssFont(styleValue(attrs, 'font-family'));
  if (font) styles.push(`font-family:${font}`);
  const color = safeCssColor(styleValue(attrs, 'color'));
  if (color) styles.push(`color:${color}`);
  const background = safeCssColor(styleValue(attrs, 'background-color'));
  if (background) styles.push(`background-color:${background}`);
  return styles;
}

function safeDirection(attrs: string) {
  return hasClass(attrs, 'ql-direction-rtl') || styleValue(attrs, 'direction').toLowerCase() === 'rtl' ? 'direction:rtl' : null;
}

function hasDataList(attrs: string, value: 'bullet' | 'ordered') {
  const dataList = attrs.match(/\bdata-list\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
  return (dataList?.[1] ?? dataList?.[2] ?? dataList?.[3] ?? '').toLowerCase() === value;
}

function hasVisibleText(value: string) {
  return decodeEntities(value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()).length > 0;
}

/** Convert editor HTML or legacy plain text into a small, safe HTML subset. */
export function sanitizeRichText(value: string) {
  const source = value.trim();
  if (!source) return '';
  if (!/<\/?[a-z][^>]*>/i.test(source)) return plainTextHtml(source);

  const withoutDangerousBlocks = source
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[\s\S]*?<\/script\s*>/gi, '')
    .replace(/<style\b[\s\S]*?<\/style\s*>/gi, '')
    .replace(/<iframe\b[\s\S]*?<\/iframe\s*>/gi, '');
  const tokens = withoutDangerousBlocks.match(/<[^>]*>|[^<]+/g) ?? [];
  const output: string[] = [];
  const listTags: ('ol' | 'ul')[] = [];
  const codeBlocks: ('container' | 'line')[] = [];
  const styledSpans: boolean[] = [];
  let codeLineCount = 0;
  for (let tokenIndex = 0; tokenIndex < tokens.length; tokenIndex += 1) {
    const token = tokens[tokenIndex];
    if (!token.startsWith('<')) {
      output.push(escapeText(decodeEntities(token)));
      continue;
    }
    const match = token.match(/^<\s*(\/?)\s*([a-z0-9]+)([^>]*)>$/i);
    if (!match) continue;
    const closing = Boolean(match[1]);
    const tag = match[2].toLowerCase();
    const attrs = match[3] ?? '';

    // Quill 2 renders a code block as a container div with one div per line.
    // Convert that internal structure to the stable public <pre><code> shape.
    if (!closing && tag === 'div' && hasClass(attrs, 'ql-code-block-container')) {
      output.push('<pre><code>');
      codeBlocks.push('container');
      codeLineCount = 0;
      continue;
    }
    if (!closing && tag === 'div' && hasClass(attrs, 'ql-code-block')) {
      if (codeLineCount > 0) output.push('\n');
      codeLineCount += 1;
      codeBlocks.push('line');
      continue;
    }
    if (closing && tag === 'div') {
      const codeBlock = codeBlocks.pop();
      if (codeBlock === 'line') continue;
      if (codeBlock === 'container') {
        output.push('</code></pre>');
        codeLineCount = 0;
        continue;
      }
    }

    if (tag === 'span') {
      if (closing) {
        if (styledSpans.pop()) output.push('</span>');
      } else {
        const styles = safeInlineStyles(attrs);
        styledSpans.push(styles.length > 0);
        if (styles.length) output.push(`<span style="${styles.join(';')}">`);
      }
      continue;
    }

    // Quill uses <ol><li data-list="bullet"> for both list variants.
    // Use the data-list marker to preserve bullets on the public page.
    if (!closing && (tag === 'ol' || tag === 'ul')) {
      let listTag: 'ol' | 'ul' = tag;
      if (tag === 'ol') {
        const end = tokens.findIndex((candidate, candidateIndex) => candidateIndex > tokenIndex
          && /^<\s*\/\s*ol\s*>$/i.test(candidate));
        const listTokens = tokens.slice(tokenIndex + 1, end >= 0 ? end : tokens.length);
        if (listTokens.some((candidate) => {
          const listItem = candidate.match(/^<\s*li\b([^>]*)>/i);
          return Boolean(listItem && hasDataList(listItem[1] ?? '', 'bullet'));
        })) {
          listTag = 'ul';
        }
      }
      listTags.push(listTag);
      output.push(`<${listTag}>`);
      continue;
    }
    if (closing && (tag === 'ol' || tag === 'ul')) {
      output.push(`</${listTags.pop() ?? tag}>`);
      continue;
    }

    if (!allowedTags.has(tag)) continue;
    if (closing) {
      if (tag === 'img') continue;
      if (!['br', 'hr'].includes(tag)) output.push(`</${tag === 'b' ? 'strong' : tag === 'i' ? 'em' : tag === 'del' ? 's' : tag}>`);
      continue;
    }
    if (tag === 'br' || tag === 'hr') {
      output.push(`<${tag}>`);
      continue;
    }
    if (tag === 'a') {
      const hrefMatch = attrs.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
      const href = safeHref(hrefMatch?.[1] ?? hrefMatch?.[2] ?? hrefMatch?.[3] ?? '');
      if (href) output.push(`<a href="${escapeText(href)}" target="_blank" rel="noopener noreferrer">`);
      continue;
    }
    if (tag === 'img') {
      const src = safeMediaSrc(attributeValue(attrs, 'src'));
      if (!src) continue;
      const alt = attributeValue(attrs, 'alt').slice(0, 200);
      output.push(`<img src="${escapeText(src)}" alt="${escapeText(alt)}">`);
      continue;
    }
    const normalizedTag = tag === 'b' ? 'strong' : tag === 'i' ? 'em' : tag === 'del' ? 's' : tag;
    const blockTag = ['p', 'h2', 'h3', 'h4', 'blockquote', 'div', 'li'].includes(normalizedTag);
    const textAlign = blockTag ? safeTextAlign(attrs) : null;
    const indent = blockTag ? safeIndent(attrs) : null;
    const direction = blockTag ? safeDirection(attrs) : null;
    const styles = [textAlign ? `text-align:${textAlign}` : '', indent ? `padding-left:${indent}` : '', direction ?? ''].filter(Boolean);
    output.push(`<${normalizedTag}${styles.length ? ` style="${styles.join(';')}"` : ''}>`);
  }
  const result = output.join('').trim();
  return hasVisibleText(result) || /<img\b/i.test(result) ? result : '';
}

export function richTextPlainText(description: string) {
  return decodeEntities(sanitizeRichText(description).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

/** Count visible text separately from HTML formatting and media URLs. */
export function richTextLength(html: string) {
  return decodeEntities(html.replace(/<[^>]*>/g, ''))
    .replace(/\s+/g, ' ').trim().length;
}
