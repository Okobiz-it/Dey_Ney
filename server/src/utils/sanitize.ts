/**
 * Sanitization, validation, PII redaction, and Bangladeshi localization helpers.
 */

export function sanitizePlainText(input: string, maxLength = 5000): string {
  return input
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

/**
 * Recursively strips MongoDB operator keys ($...) and dotted keys from untrusted payloads
 * to prevent NoSQL injection.
 */
export function stripNoSqlOperators<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripNoSqlOperators(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (
        key.startsWith('$') ||
        key.includes('.') ||
        key === '__proto__' ||
        key === 'constructor' ||
        key === 'prototype'
      ) {
        continue;
      }
      clean[key] = stripNoSqlOperators(val);
    }
    return clean as T;
  }
  return value;
}

/**
 * Redacts likely email addresses and Bangladeshi/international phone numbers
 * before storing search queries into behavioral analytics logs.
 */
export function redactPiiFromQuery(raw: string): string {
  let q = sanitizePlainText(raw, 200);
  q = q.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]');
  q = q.replace(/(?:\+?880|0)?1[3-9]\d{8}/g, '[phone]');
  q = q.replace(/\b\d{9,15}\b/g, '[number]');
  return q.trim();
}

export function normalizeSearchQuery(raw: string): string {
  return redactPiiFromQuery(raw)
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function toAsciiDigits(input: string): string {
  return input.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6));
}

/**
 * Validates Bangladeshi mobile phone numbers:
 * Accepts 01XXXXXXXXX or +8801XXXXXXXXX or 8801XXXXXXXXX (operators 013..019).
 */
export const BD_PHONE_REGEX = /^(?:\+?88)?01[3-9]\d{8}$/;

export function normalizeBdPhone(phone: string): string {
  const digits = toAsciiDigits(phone).replace(/[\s\-()]/g, '');
  if (digits.startsWith('+880')) return digits;
  if (digits.startsWith('880')) return `+${digits}`;
  if (digits.startsWith('01')) return `+88${digits}`;
  return digits;
}

export function isValidBdPhone(phone: string): boolean {
  const compact = toAsciiDigits(phone).replace(/[\s\-()]/g, '');
  return BD_PHONE_REGEX.test(compact);
}

export function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\u0980-\u09FF\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return base || `item-${Date.now().toString(36)}`;
}

export function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Validates that a user-supplied URL uses a safe relative path (`/uploads/...`, `/products/...`)
 * or `http://` / `https://` protocol, blocking `javascript:`, `data:`, `vbscript:`, etc.
 */
export function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (/[<>"'\u0000-\u001F\u007F]/.test(trimmed)) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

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

function sanitizeStyleAttribute(rawStyle: string): string {
  const safeParts: string[] = [];
  for (const decl of rawStyle.split(';')) {
    const colonIdx = decl.indexOf(':');
    if (colonIdx === -1) continue;
    const prop = decl.slice(0, colonIdx).trim().toLowerCase();
    const val = decl.slice(colonIdx + 1).trim();
    if (!ALLOWED_STYLE_PROPS.has(prop) || !val) continue;
    const lowerVal = val.toLowerCase();
    if (
      lowerVal.includes('url(') ||
      lowerVal.includes('expression(') ||
      lowerVal.includes('javascript:') ||
      lowerVal.includes('behavior:') ||
      /[<>\\]/.test(val)
    ) {
      continue;
    }
    safeParts.push(`${prop}: ${val.replace(/"/g, "'")}`);
  }
  return safeParts.join('; ');
}

function escapeAttrValue(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Strict allowlist HTML sanitizer for rich text editor output (legal pages & product descriptions).
 * Preserves safe Word-style formatting while stripping scripts, event handlers, and unsafe URLs.
 */
export function sanitizeRichHtml(input: string, maxLength = 25000): string {
  let html = String(input || '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    // Remove HTML comments completely
    .replace(/<!--[\s\S]*?-->/g, '')
    // Drop dangerous container tags AND their contents
    .replace(/<(script|style|iframe|object|embed|svg|math|form|textarea|select|button)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|style|iframe|object|embed|svg|math|form|input|meta|link|base)\b[^>]*\/?>/gi, '');

  html = html.replace(/<\/?([a-zA-Z0-9-]+)([^>]*)>/g, (full, rawTag: string, rawAttrs: string) => {
    const tag = rawTag.toLowerCase();
    const isClosing = full.startsWith('</');
    if (!ALLOWED_RICH_TAGS.has(tag)) return '';
    if (isClosing) {
      return VOID_RICH_TAGS.has(tag) ? '' : `</${tag}>`;
    }

    const keptAttrs: string[] = [];
    const attrRegex = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    let match: RegExpExecArray | null;
    while ((match = attrRegex.exec(rawAttrs)) !== null) {
      const attrName = match[1].toLowerCase();
      const attrVal = match[2] ?? match[3] ?? match[4] ?? '';
      if (attrName.startsWith('on')) continue;

      if (attrName === 'style') {
        const cleanStyle = sanitizeStyleAttribute(attrVal);
        if (cleanStyle) keptAttrs.push(`style="${escapeAttrValue(cleanStyle)}"`);
      } else if (tag === 'a' && attrName === 'href') {
        if (isSafeUrl(attrVal)) {
          keptAttrs.push(`href="${escapeAttrValue(attrVal.trim())}"`);
          keptAttrs.push('target="_blank"');
          keptAttrs.push('rel="noopener noreferrer"');
        }
      } else if (tag === 'font' && attrName === 'color') {
        if (/^#[0-9a-fA-F]{3,8}$|^rgba?\([0-9.,\s%]+\)$|^[a-zA-Z]{3,20}$/.test(attrVal.trim())) {
          keptAttrs.push(`color="${escapeAttrValue(attrVal.trim())}"`);
        }
      } else if (tag === 'font' && attrName === 'size') {
        if (/^[1-7]$/.test(attrVal.trim())) {
          keptAttrs.push(`size="${attrVal.trim()}"`);
        }
      } else if ((tag === 'td' || tag === 'th') && (attrName === 'colspan' || attrName === 'rowspan')) {
        if (/^\d{1,2}$/.test(attrVal.trim())) {
          keptAttrs.push(`${attrName}="${attrVal.trim()}"`);
        }
      }
    }

    const attrStr = keptAttrs.length > 0 ? ` ${keptAttrs.join(' ')}` : '';
    return VOID_RICH_TAGS.has(tag) ? `<${tag}${attrStr}>` : `<${tag}${attrStr}>`;
  });

  return html.trim().slice(0, maxLength);
}

/**
 * Extracts readable plain text from rich HTML (for length validation, SEO summaries, and search).
 */
export function stripHtmlToText(input: string, maxLength = 10000): string {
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
    .trim()
    .slice(0, maxLength);
}
