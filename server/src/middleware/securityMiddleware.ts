import { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { generateOpaqueToken } from '../utils/crypto';
import { stripNoSqlOperators } from '../utils/sanitize';
import { env } from '../config/env';

export function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const existing = req.headers['x-request-id'];
  const requestId = typeof existing === 'string' && existing.length <= 64 ? existing : generateOpaqueToken(8);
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

export const publicSubmitRateLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  limit: isTest ? 1000 : 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req: Request) => {
    const deviceId =
      typeof req.headers['x-device-id'] === 'string'
        ? req.headers['x-device-id'].trim().slice(0, 64)
        : '';
    const visitorHeader =
      typeof req.headers['x-visitor-token'] === 'string'
        ? req.headers['x-visitor-token'].trim().slice(0, 40)
        : '';
    const visitorCookie =
      typeof req.cookies?.bh_vid === 'string' ? req.cookies.bh_vid.trim().slice(0, 40) : '';
    const deviceKey = deviceId || visitorHeader || visitorCookie || 'anon';
    return `${req.ip || 'unknown'}:${deviceKey}`;
  },
  message: {
    success: false,
    message: 'Upload limit reached: a maximum of 10 product listings per device is allowed.',
    code: 'RATE_LIMITED',
  },
});
