const ALLOWED_RICH_TAGS = new Set([
  'p', 'br', 'div', 'span',
  'h1', 'h2', 'h3', 'h4',
  'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'del', 'sub', 'sup',
  'ul', 'ol', 'li',
  'blockquote', 'hr',
  'a', 'font', 'code', 'pre',
  'table', 'thead', 'tbody', 'tr', 'th', 'td',
]);

const VOID_RICH_TAGS = new Set(['br', 'hr']);

const ALLOWED_STYLE_PROPS = new Set([
  'color',
  'background-color',
  'text-align',
  'font-size',
  'font-weight',
  'font-style',
  'text-decoration',
  'line-height',
]);

function isSafeRichUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed || /[<>"'\u0000-\u001F\u007F]/.test(trimmed)) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function sanitizeStyle(rawStyle: string): string {
  const parts: string[] = [];
  for (const decl of rawStyle.split(';')) {
    const idx = decl.indexOf(':');
    if (idx === -1) continue;
    const prop = decl.slice(0, idx).trim().toLowerCase();
    const val = decl.slice(idx + 1).trim();
    if (!ALLOWED_STYLE_PROPS.has(prop) || !val) continue;
    const low = val.toLowerCase();
    if (
      low.includes('url(') ||
      low.includes('expression(') ||
      low.includes('javascript:') ||
      low.includes('behavior:') ||
      /[<>\\]/.test(val)
    ) {
      continue;
    }
    parts.push(`${prop}: ${val.replace(/"/g, "'")}`);
  }
  return parts.join('; ');
}

function escAttr(v: string): string {
  return v
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function sanitizeRichHtml(input: string): string {
  let html = String(input || '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|iframe|object|embed|svg|math|form|textarea|select|button)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|style|iframe|object|embed|svg|math|form|input|meta|link|base)\b[^>]*\/?>/gi, '');

  html = html.replace(/<\/?([a-zA-Z0-9-]+)([^>]*)>/g, (full, rawTag: string, rawAttrs: string) => {
    const tag = rawTag.toLowerCase();
    const isClosing = full.startsWith('</');
    if (!ALLOWED_RICH_TAGS.has(tag)) return '';
    if (isClosing) return VOID_RICH_TAGS.has(tag) ? '' : `</${tag}>`;

    const kept: string[] = [];
    const attrRegex = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    let m: RegExpExecArray | null;
    while ((m = attrRegex.exec(rawAttrs)) !== null) {
      const name = m[1].toLowerCase();
      const val = m[2] ?? m[3] ?? m[4] ?? '';
      if (name.startsWith('on')) continue;

      if (name === 'style') {
        const clean = sanitizeStyle(val);
        if (clean) kept.push(`style="${escAttr(clean)}"`);
      } else if (tag === 'a' && name === 'href') {
        if (isSafeRichUrl(val)) {
          kept.push(`href="${escAttr(val.trim())}"`);
          kept.push('target="_blank"');
          kept.push('rel="noopener noreferrer"');
        }
      } else if (tag === 'font' && name === 'color') {
        if (/^#[0-9a-fA-F]{3,8}$|^rgba?\([0-9.,\s%]+\)$|^[a-zA-Z]{3,20}$/.test(val.trim())) {
          kept.push(`color="${escAttr(val.trim())}"`);
        }
      } else if (tag === 'font' && name === 'size') {
        if (/^[1-7]$/.test(val.trim())) kept.push(`size="${val.trim()}"`);
      } else if ((tag === 'td' || tag === 'th') && (name === 'colspan' || name === 'rowspan')) {
        if (/^\d{1,2}$/.test(val.trim())) kept.push(`${name}="${val.trim()}"`);
      }
    }

    return `<${tag}${kept.length ? ' ' + kept.join(' ') : ''}>`;
  });

  return html.trim();
}

export function stripHtmlToText(input: string): string {
  return String(input || '')
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr)\b[^>]*>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Formats plain-text legacy descriptions into HTML paragraphs while sanitizing rich HTML directly.
 */
export function prepareRichHtmlForDisplay(input: string): string {
  const raw = String(input || '');
  if (!raw.trim()) return '';
  if (/<[a-z][\s\S]*>/i.test(raw)) {
    return sanitizeRichHtml(raw);
  }
  const escaped = raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return escaped
    .split(/\n{2,}/)
    .map((block) => `<p>${block.replace(/\n/g, '<br>')}</p>`)
    .join('');
}

export function isValidSafeLinkUrl(url: string): boolean {
  return isSafeRichUrl(url);
}
