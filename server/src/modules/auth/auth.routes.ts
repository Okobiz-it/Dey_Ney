import { Router, Response } from 'express';
import { z } from 'zod';
import { env } from '../../config/env';
import { UserModel } from '../../database/models/User';
import { VendorProfileModel } from '../../database/models/VendorProfile';
import { MarketplaceSettingModel } from '../../database/models/MarketplaceSetting';
import { NotificationModel } from '../../database/models/Notification';
import { PushSubscriptionModel } from '../../database/models/PushSubscription';
import { asyncHandler, validateBody } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest, isAdminRole, requireAuth } from '../../middleware/authMiddleware';
import { authRateLimiter } from '../../middleware/securityMiddleware';
import { AppError, sendSuccess } from '../../utils/apiResponse';
import {
  generateOpaqueToken,
  hashPassword,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyPassword,
  verifyRefreshToken,
} from '../../utils/crypto';
import { isValidBdPhone, normalizeBdPhone, sanitizePlainText, slugify } from '../../utils/sanitize';
import { sendMail } from '../../services/emailService';
import { recordAuditLog } from '../../services/auditService';

const router = Router();

const registerVendorSchema = z.object({
  businessName: z.string().min(2).max(150),
  contactPerson: z.string().min(2).max(120),
  email: z.string().email().max(160),
  phone: z.string().refine(isValidBdPhone, 'Please enter a valid Bangladeshi mobile number (e.g., 017XXXXXXXX)'),
  password: z.string().min(8).max(100),
  district: z.string().min(2).max(80),
  area: z.string().max(120).optional(),
  address: z.string().max(300).optional(),
  description: z.string().max(2000).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const forgotPasswordSchema = z.object({
  email: z.string().email(),
});

const resetPasswordSchema = z.object({
  token: z.string().min(16),
  password: z.string().min(8).max(100),
});

const verifyEmailSchema = z.object({
  token: z.string().min(16),
});

function authCookieOptions(maxAge?: number) {
  const isProd = env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: (isProd ? 'none' : 'lax') as 'none' | 'lax',
    path: '/',
    ...(typeof maxAge === 'number' ? { maxAge } : {}),
  };
}

function setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
  res.cookie('bh_access_token', accessToken, authCookieOptions(15 * 60 * 1000));
  res.cookie('bh_refresh_token', refreshToken, authCookieOptions(7 * 24 * 60 * 60 * 1000));
}

function clearAuthCookies(res: Response): void {
  const opts = authCookieOptions();
  res.clearCookie('bh_access_token', opts);
  res.clearCookie('bh_refresh_token', opts);
}

router.post(
  '/vendor/register',
  authRateLimiter,
  validateBody(registerVendorSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof registerVendorSchema>;
    const normalizedEmail = body.email.toLowerCase().trim();

    const existing = await UserModel.findOne({ email: normalizedEmail }).lean();
    if (existing) {
      throw new AppError(409, 'An account with this email already exists', 'EMAIL_EXISTS');
    }

    const settings = await MarketplaceSettingModel.findOne({ key: 'global' }).lean();
    const autoApprove = settings?.autoApproveVendors ?? false;

    const rawVerificationToken = generateOpaqueToken(24);
    const passwordHash = await hashPassword(body.password);

    const user = await UserModel.create({
      email: normalizedEmail,
      passwordHash,
      role: 'vendor',
      name: sanitizePlainText(body.contactPerson, 120),
      phone: normalizeBdPhone(body.phone),
      status: autoApprove ? 'active' : 'pending',
      emailVerified: false,
      verificationTokenHash: hashToken(rawVerificationToken),
      verificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    const baseSlug = slugify(body.businessName);
    let slug = baseSlug;
    let counter = 1;
    while (await VendorProfileModel.exists({ slug })) {
      slug = `${baseSlug}-${counter++}`;
    }

    let vendorProfile;
    try {
      vendorProfile = await VendorProfileModel.create({
        userId: user._id,
        businessName: sanitizePlainText(body.businessName, 150),
        slug,
        contactPerson: sanitizePlainText(body.contactPerson, 120),
        email: normalizedEmail,
        phone: normalizeBdPhone(body.phone),
        district: sanitizePlainText(body.district, 80),
        area: body.area ? sanitizePlainText(body.area, 120) : undefined,
        address: body.address ? sanitizePlainText(body.address, 300) : undefined,
        description: body.description ? sanitizePlainText(body.description, 2000) : undefined,
        publicContactPhone: normalizeBdPhone(body.phone),
        publicContactEmail: normalizedEmail,
        status: autoApprove ? 'active' : 'pending',
      });
    } catch (err) {
      await UserModel.deleteOne({ _id: user._id }).catch(() => undefined);
      throw err;
    }

    // Notify admins of new vendor registration
    const admins = await UserModel.find({ role: { $in: ['admin', 'super_admin'] }, status: 'active' })
      .select('_id role')
      .lean();
    if (admins.length > 0) {
      await NotificationModel.insertMany(
        admins.map((a) => ({
          recipientUserId: a._id,
          recipientRole: a.role,
          type: 'vendor_registered',
          title: 'New Vendor Registration',
          message: `${vendorProfile.businessName} (${vendorProfile.district}) registered and awaits review.`,
          link: '/admin/vendors',
        }))
      );
    }

    await sendMail({
      to: normalizedEmail,
      subject: 'Verify your BongoHaat Vendor email',
      text: `Welcome to BongoHaat! Verify your email with this token: ${rawVerificationToken}`,
    });

    return sendSuccess(
      res,
      {
        userId: user._id,
        vendorId: vendorProfile._id,
        slug: vendorProfile.slug,
        status: vendorProfile.status,
        emailVerified: user.emailVerified,
      },
      'Vendor registration submitted. Please verify your email and await admin approval.',
      201
    );
  })
);

router.post(
  '/verify-email',
  authRateLimiter,
  validateBody(verifyEmailSchema),
  asyncHandler(async (req, res) => {
    const { token } = req.body as z.infer<typeof verifyEmailSchema>;
    const tokenHash = hashToken(token);
    const user = await UserModel.findOne({
      verificationTokenHash: tokenHash,
      verificationExpires: { $gt: new Date() },
    });

    if (!user) {
      throw new AppError(400, 'Verification token is invalid or expired', 'INVALID_VERIFICATION_TOKEN');
    }

    user.emailVerified = true;
    user.verificationTokenHash = undefined;
    user.verificationExpires = undefined;
    await user.save();

    return sendSuccess(res, { emailVerified: true }, 'Email verified successfully');
  })
);

const DUMMY_BCRYPT_HASH = '$2a$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW';

async function performLogin(
  email: string,
  password: string,
  expectedKind: 'vendor' | 'admin',
  res: Response
) {
  const user = await UserModel.findOne({ email: email.toLowerCase().trim() });
  if (!user) {
    await verifyPassword(password, DUMMY_BCRYPT_HASH);
    throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const now = new Date();
  if (user.lockUntil && user.lockUntil > now) {
    throw new AppError(429, 'Account temporarily locked due to failed attempts. Try again later.', 'ACCOUNT_LOCKED');
  }

  // If a previous lockout window expired, clear stale counter so 1 typo does not re-lock immediately
  if (user.lockUntil && user.lockUntil <= now) {
    user.failedLoginAttempts = 0;
    user.lockUntil = undefined;
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    user.failedLoginAttempts += 1;
    if (user.failedLoginAttempts >= 5) {
      user.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
    }
    await user.save();
    throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (expectedKind === 'vendor' && user.role !== 'vendor') {
    throw new AppError(403, 'Please use the administrator login portal', 'WRONG_PORTAL');
  }
  if (expectedKind === 'admin' && !isAdminRole(user.role)) {
    throw new AppError(403, 'Administrator access required', 'WRONG_PORTAL');
  }

  if (user.status === 'suspended' || user.status === 'rejected') {
    throw new AppError(403, 'Your account has been suspended or rejected', 'ACCOUNT_SUSPENDED');
  }

  let vendorProfile = null;
  if (user.role === 'vendor') {
    vendorProfile = await VendorProfileModel.findOne({ userId: user._id }).lean();
    if (!vendorProfile) {
      throw new AppError(403, 'Vendor profile missing', 'VENDOR_NOT_FOUND');
    }
    if (vendorProfile.status === 'suspended' || vendorProfile.status === 'rejected') {
      throw new AppError(403, 'Your vendor account is suspended', 'VENDOR_SUSPENDED');
    }
  }

  user.failedLoginAttempts = 0;
  user.lockUntil = undefined;
  user.lastLoginAt = new Date();
  await user.save();

  const accessToken = signAccessToken({
    sub: String(user._id),
    role: user.role,
    email: user.email,
    vendorId: vendorProfile ? String(vendorProfile._id) : undefined,
    tokenVersion: user.tokenVersion,
  });

  const refreshToken = signRefreshToken({
    sub: String(user._id),
    role: user.role,
    tokenVersion: user.tokenVersion,
  });

  setAuthCookies(res, accessToken, refreshToken);

  return {
    accessToken,
    refreshToken,
    user: {
      id: user._id,
      email: user.email,
      name: user.name,
      role: user.role,
      status: user.status,
      emailVerified: user.emailVerified,
    },
    vendor: vendorProfile
      ? {
          id: vendorProfile._id,
          businessName: vendorProfile.businessName,
          slug: vendorProfile.slug,
          status: vendorProfile.status,
          district: vendorProfile.district,
          logoUrl: vendorProfile.logoUrl,
        }
      : null,
  };
}

router.post(
  '/vendor/login',
  authRateLimiter,
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body as z.infer<typeof loginSchema>;
    const result = await performLogin(email, password, 'vendor', res);
    return sendSuccess(res, result, 'Vendor login successful');
  })
);

router.post(
  '/admin/login',
  authRateLimiter,
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body as z.infer<typeof loginSchema>;
    const result = await performLogin(email, password, 'admin', res);
    await recordAuditLog({
      actorId: result.user.id,
      actorRole: result.user.role,
      action: 'admin_login',
      targetType: 'User',
      targetId: String(result.user.id),
      req,
    });
    return sendSuccess(res, result, 'Administrator login successful');
  })
);

router.post(
  '/refresh',
  authRateLimiter,
  asyncHandler(async (req, res) => {
    const bodyToken = (req.body as { refreshToken?: string } | undefined)?.refreshToken;
    const headerToken = req.headers['x-refresh-token'] as string | undefined;
    const token = (req.cookies?.bh_refresh_token as string | undefined) || bodyToken || headerToken;
    if (!token) {
      throw new AppError(401, 'Refresh token missing', 'UNAUTHORIZED');
    }

    let payload;
    try {
      payload = verifyRefreshToken(token);
    } catch {
      clearAuthCookies(res);
      throw new AppError(401, 'Invalid or expired refresh token', 'INVALID_TOKEN');
    }

    const user = await UserModel.findById(payload.sub);
    if (!user || user.tokenVersion !== payload.tokenVersion || user.status === 'suspended' || user.status === 'rejected') {
      clearAuthCookies(res);
      throw new AppError(401, 'Session revoked', 'SESSION_REVOKED');
    }

    let vendorId: string | undefined;
    if (user.role === 'vendor') {
      const vp = await VendorProfileModel.findOne({ userId: user._id }).select('_id status').lean();
      if (!vp || vp.status === 'suspended' || vp.status === 'rejected') {
        clearAuthCookies(res);
        throw new AppError(403, 'Vendor suspended', 'VENDOR_SUSPENDED');
      }
      vendorId = String(vp._id);
    }

    const accessToken = signAccessToken({
      sub: String(user._id),
      role: user.role,
      email: user.email,
      vendorId,
      tokenVersion: user.tokenVersion,
    });

    const newRefresh = signRefreshToken({
      sub: String(user._id),
      role: user.role,
      tokenVersion: user.tokenVersion,
    });

    setAuthCookies(res, accessToken, newRefresh);
    return sendSuccess(res, { accessToken, refreshToken: newRefresh }, 'Session refreshed');
  })
);

router.post(
  '/logout',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const bodyObj = (req.body as { refreshToken?: string; pushEndpoint?: string } | undefined) || {};
    const refreshToken = (req.cookies?.bh_refresh_token as string | undefined) || bodyObj.refreshToken;
    let revokedUserId: string | null = null;

    if (refreshToken) {
      try {
        const decoded = verifyRefreshToken(refreshToken);
        revokedUserId = decoded.sub;
      } catch {
        // Fall through to access token check
      }
    }

    if (!revokedUserId) {
      const authHeader = req.headers.authorization;
      const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
      const accessToken = (req.cookies?.bh_access_token as string | undefined) || bearer;
      if (accessToken) {
        try {
          const decoded = verifyAccessToken(accessToken);
          revokedUserId = decoded.sub;
        } catch {
          // Ignore expired access token during logout
        }
      }
    }

    if (revokedUserId) {
      await UserModel.updateOne({ _id: revokedUserId }, { $inc: { tokenVersion: 1 } });
      if (typeof bodyObj.pushEndpoint === 'string' && bodyObj.pushEndpoint.trim()) {
        await PushSubscriptionModel.deleteOne({
          userId: revokedUserId,
          endpoint: bodyObj.pushEndpoint.trim(),
        }).catch(() => undefined);
      }
    }
    clearAuthCookies(res);
    return sendSuccess(res, { loggedOut: true }, 'Logged out successfully');
  })
);

router.post(
  '/forgot-password',
  authRateLimiter,
  validateBody(forgotPasswordSchema),
  asyncHandler(async (req, res) => {
    const { email } = req.body as z.infer<typeof forgotPasswordSchema>;
    // Strictly scope public password reset to vendor accounts (admin accounts cannot be reset publicly)
    const user = await UserModel.findOne({
      email: email.toLowerCase().trim(),
      role: 'vendor',
    });

    if (user) {
      const rawToken = generateOpaqueToken(24);
      user.resetTokenHash = hashToken(rawToken);
      user.resetExpires = new Date(Date.now() + 60 * 60 * 1000);
      await user.save();

      await sendMail({
        to: user.email,
        subject: 'DeyNey Vendor Password Reset',
        text: `Use this reset token within 1 hour: ${rawToken}`,
      });
    }

    return sendSuccess(
      res,
      { requested: true },
      'If an account exists for that email, reset instructions have been sent.'
    );
  })
);

router.post(
  '/reset-password',
  authRateLimiter,
  validateBody(resetPasswordSchema),
  asyncHandler(async (req, res) => {
    const { token, password } = req.body as z.infer<typeof resetPasswordSchema>;
    const user = await UserModel.findOne({
      role: 'vendor',
      resetTokenHash: hashToken(token),
      resetExpires: { $gt: new Date() },
    });

    if (!user) {
      throw new AppError(400, 'Password reset token is invalid or expired', 'INVALID_RESET_TOKEN');
    }

    user.passwordHash = await hashPassword(password);
    user.resetTokenHash = undefined;
    user.resetExpires = undefined;
    user.tokenVersion += 1;
    user.failedLoginAttempts = 0;
    user.lockUntil = undefined;
    await user.save();

    return sendSuccess(res, { reset: true }, 'Password updated successfully');
  })
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const user = await UserModel.findById(req.auth!.sub)
      .select('email name phone role status emailVerified lastLoginAt createdAt')
      .lean();
    if (!user) {
      throw new AppError(404, 'User not found', 'NOT_FOUND');
    }

    let vendor = null;
    if (user.role === 'vendor') {
      vendor = await VendorProfileModel.findOne({ userId: user._id }).lean();
    }

    return sendSuccess(res, { user, vendor }, 'Session retrieved');
  })
);

export default router;
