import { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { generateOpaqueToken, verifyVisitorCookie } from '../utils/crypto';
import { stripNoSqlOperators } from '../utils/sanitize';
import { env } from '../config/env';

const SAFE_REQUEST_ID_RE = /^[A-Za-z0-9._-]{1,64}$/;

export function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const existing = req.headers['x-request-id'];
  const requestId =
    typeof existing === 'string' && SAFE_REQUEST_ID_RE.test(existing)
      ? existing
      : generateOpaqueToken(8);
  req.headers['x-request-id'] = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
}

export function noSqlSanitizeMiddleware(req: Request, _res: Response, next: NextFunction): void {
  if (req.body && typeof req.body === 'object') {
    req.body = stripNoSqlOperators(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = stripNoSqlOperators(req.query);
  }
  next();
}

const isTest = env.NODE_ENV === 'test';

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: isTest ? 1000 : 25,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again in 15 minutes.',
    code: 'RATE_LIMITED',
  },
});

export const inquiryRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: isTest ? 1000 : 15,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many inquiries submitted. Please wait before sending another.',
    code: 'RATE_LIMITED',
  },
});

export const eventsRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: isTest ? 2000 : 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Event ingestion rate limit exceeded.',
    code: 'RATE_LIMITED',
  },
});

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: isTest ? 5000 : 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
});

export const publicUploadRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: isTest ? 1000 : 25,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many image uploads. Please wait a few minutes before uploading again.',
    code: 'RATE_LIMITED',
  },
});

export const chatMessageRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: isTest ? 1000 : 35,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many chat messages sent. Please wait a moment.',
    code: 'RATE_LIMITED',
  },
});

export const publicSubmitRateLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  limit: isTest ? 1000 : 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req: Request) => {
    // Only trust HMAC-verified visitor cookies/tokens or client IP — never unverified X-Device-Id headers
    const rawHeader =
      typeof req.headers['x-visitor-token'] === 'string'
        ? req.headers['x-visitor-token'].trim()
        : undefined;
    const rawCookie = typeof req.cookies?.bh_vid === 'string' ? req.cookies.bh_vid.trim() : undefined;
    const verifiedVisitor = verifyVisitorCookie(rawHeader) || verifyVisitorCookie(rawCookie);
    return verifiedVisitor ? `vid:${verifiedVisitor.slice(0, 32)}` : `ip:${req.ip || 'unknown'}`;
  },
  message: {
    success: false,
    message: 'Upload limit reached: a maximum of 10 product listings per device is allowed.',
    code: 'RATE_LIMITED',
  },
});

export const publicSubmitIpRateLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  limit: isTest ? 1000 : 15,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Upload limit reached for this network. Please try again later.',
    code: 'RATE_LIMITED',
  },
});
