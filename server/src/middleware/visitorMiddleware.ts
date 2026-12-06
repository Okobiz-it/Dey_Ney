import { Response, NextFunction } from 'express';
import { env } from '../config/env';
import { generateOpaqueToken, signVisitorCookie, verifyVisitorCookie } from '../utils/crypto';
import { AnonymousVisitorModel } from '../database/models/AnonymousVisitor';
import { AuthenticatedRequest } from './authMiddleware';

export const VISITOR_COOKIE_NAME = 'bh_vid';

function getCookieOptions() {
  const maxAgeMs = env.VISITOR_COOKIE_TTL_DAYS * 24 * 60 * 60 * 1000;
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    maxAge: maxAgeMs,
    path: '/',
  };
}

/**
 * Resolves or issues a cryptographically signed, opaque first-party anonymous visitor ID cookie.
 * Never trusts visitor IDs passed in query parameters or request bodies.
 */
export async function resolveAnonymousVisitor(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawCookie = req.cookies?.[VISITOR_COOKIE_NAME] as string | undefined;
    const verifiedId = verifyVisitorCookie(rawCookie);

    const ttlDate = new Date(Date.now() + env.VISITOR_COOKIE_TTL_DAYS * 24 * 60 * 60 * 1000);

    if (verifiedId) {
      const existing = await AnonymousVisitorModel.findOneAndUpdate(
        { visitorId: verifiedId },
        { $set: { lastSeenAt: new Date(), expiresAt: ttlDate } },
        { new: true }
      ).lean();

      if (existing) {
        req.visitor = {
          visitorId: existing.visitorId,
          trackingOptOut: Boolean(existing.trackingOptOut),
          isNewVisitor: false,
        };
        return next();
      }
    }

    const newVisitorId = generateOpaqueToken(16);
    await AnonymousVisitorModel.create({
      visitorId: newVisitorId,
      trackingOptOut: false,
      firstSeenAt: new Date(),
      lastSeenAt: new Date(),
      expiresAt: ttlDate,
    });

    res.cookie(VISITOR_COOKIE_NAME, signVisitorCookie(newVisitorId), getCookieOptions());
    req.visitor = {
      visitorId: newVisitorId,
      trackingOptOut: false,
      isNewVisitor: true,
    };
    return next();
  } catch (err) {
    return next(err);
  }
}
