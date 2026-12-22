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
