import { Response, NextFunction } from 'express';
import { env } from '../config/env';
import { generateOpaqueToken, signVisitorCookie, verifyVisitorCookie } from '../utils/crypto';
import { AnonymousVisitorModel } from '../database/models/AnonymousVisitor';
import { AuthenticatedRequest } from './authMiddleware';

export const VISITOR_COOKIE_NAME = 'bh_vid';

function getCookieOptions() {
  const isProd = env.NODE_ENV === 'production';
  const maxAgeMs = env.VISITOR_COOKIE_TTL_DAYS * 24 * 60 * 60 * 1000;
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: (isProd ? 'none' : 'lax') as 'none' | 'lax',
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
    const rawHeader =
      typeof req.headers['x-visitor-token'] === 'string'
        ? req.headers['x-visitor-token'].trim()
        : undefined;

    // Prefer client-pinned server-signed X-Visitor-Token header (prevents parallel first-load cookie races),
    // falling back to the first-party httpOnly bh_vid cookie. Both are HMAC-verified with VISITOR_COOKIE_SECRET.
    const verifiedFromHeader = verifyVisitorCookie(rawHeader);
    const verifiedFromCookie = verifyVisitorCookie(rawCookie);
    const verifiedId = verifiedFromHeader || verifiedFromCookie;

    const ttlDate = new Date(Date.now() + env.VISITOR_COOKIE_TTL_DAYS * 24 * 60 * 60 * 1000);

    if (verifiedId) {
      const existing = await AnonymousVisitorModel.findOneAndUpdate(
        { visitorId: verifiedId },
        {
          $set: { lastSeenAt: new Date(), expiresAt: ttlDate },
          $setOnInsert: { visitorId: verifiedId, trackingOptOut: false, firstSeenAt: new Date() },
        },
        { upsert: true, new: true }
      ).lean();

      const signedToken = signVisitorCookie(existing.visitorId);
      // Keep the httpOnly bh_vid cookie in sync with the canonical visitor ID
      if (verifiedFromCookie !== existing.visitorId) {
        res.cookie(VISITOR_COOKIE_NAME, signedToken, getCookieOptions());
      }
      res.setHeader('X-Visitor-Token', signedToken);

      req.visitor = {
        visitorId: existing.visitorId,
        trackingOptOut: Boolean(existing.trackingOptOut),
        isNewVisitor: false,
      };
      return next();
    }

    const newVisitorId = generateOpaqueToken(16);
    await AnonymousVisitorModel.create({
      visitorId: newVisitorId,
      trackingOptOut: false,
      firstSeenAt: new Date(),
      lastSeenAt: new Date(),
      expiresAt: ttlDate,
    });

    const signedToken = signVisitorCookie(newVisitorId);
    res.cookie(VISITOR_COOKIE_NAME, signedToken, getCookieOptions());
    res.setHeader('X-Visitor-Token', signedToken);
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
