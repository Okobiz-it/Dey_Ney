import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';

export type UserRole = 'vendor' | 'admin' | 'super_admin' | 'support_staff';

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  email: string;
  vendorId?: string;
  tokenVersion?: number;
  type: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  role: UserRole;
  tokenVersion: number;
  type: 'refresh';
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function hashIp(ip: string | undefined): string {
  if (!ip) return 'unknown';
  return crypto.createHmac('sha256', env.VISITOR_COOKIE_SECRET).update(ip).digest('hex').slice(0, 16);
}

export function signAccessToken(payload: Omit<AccessTokenPayload, 'type'>): string {
  return jwt.sign({ ...payload, type: 'access' }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.ACCESS_TOKEN_TTL as SignOptions['expiresIn'],
  });
}

export function signRefreshToken(payload: Omit<RefreshTokenPayload, 'type'>): string {
  return jwt.sign({ ...payload, type: 'refresh' }, env.JWT_REFRESH_SECRET, {
    expiresIn: env.REFRESH_TOKEN_TTL as SignOptions['expiresIn'],
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
    algorithms: ['HS256'],
  }) as AccessTokenPayload;
  if (decoded.type !== 'access') {
    throw new Error('Invalid token type');
  }
  return decoded;
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET, {
    algorithms: ['HS256'],
  }) as RefreshTokenPayload;
  if (decoded.type !== 'refresh') {
    throw new Error('Invalid token type');
  }
  return decoded;
}

/**
 * Signs an opaque anonymous visitor ID with HMAC-SHA256 so clients cannot forge
 * arbitrary visitorIds via cookies or query parameters.
 */
export function signVisitorCookie(visitorId: string): string {
  const sig = crypto
    .createHmac('sha256', env.VISITOR_COOKIE_SECRET)
    .update(visitorId)
    .digest('base64url');
  return `${visitorId}.${sig}`;
}

export function verifyVisitorCookie(cookieValue: string | undefined): string | null {
  if (!cookieValue || typeof cookieValue !== 'string') return null;
  const parts = cookieValue.split('.');
  if (parts.length !== 2) return null;
  const [visitorId, sig] = parts;
  if (!visitorId || !sig || visitorId.length > 64) return null;
  const expectedSig = crypto
    .createHmac('sha256', env.VISITOR_COOKIE_SECRET)
    .update(visitorId)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  return visitorId;
}
