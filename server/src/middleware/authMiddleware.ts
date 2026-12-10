import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/apiResponse';
import { AccessTokenPayload, UserRole, verifyAccessToken } from '../utils/crypto';
import { UserModel } from '../database/models/User';
import { VendorProfileModel } from '../database/models/VendorProfile';

export interface AuthenticatedRequest extends Request {
  auth?: AccessTokenPayload & {
    vendorStatus?: string;
  };
  visitor?: {
    visitorId: string;
    trackingOptOut: boolean;
    isNewVisitor: boolean;
  };
}

export const ADMIN_ROLES: UserRole[] = ['admin', 'super_admin', 'support_staff'];

export function isAdminRole(role: UserRole): boolean {
  return ADMIN_ROLES.includes(role);
}

/**
 * Extracts and verifies the access token from HTTP-only cookie (`bh_access_token`)
 * or Authorization Bearer header, and validates live user/vendor status in DB
 * so suspended vendors immediately lose access.
 */
export async function requireAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const cookieToken = req.cookies?.bh_access_token as string | undefined;
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
    const token = cookieToken || bearerToken;

    if (!token) {
      return next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
    }

    let payload: AccessTokenPayload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      return next(new AppError(401, 'Invalid or expired session', 'INVALID_TOKEN'));
    }

    const user = await UserModel.findById(payload.sub)
      .select('role status email emailVerified tokenVersion')
      .lean();

    if (!user) {
      return next(new AppError(401, 'Account no longer exists', 'UNAUTHORIZED'));
    }

    if (
      typeof payload.tokenVersion === 'number' &&
      user.tokenVersion !== payload.tokenVersion
    ) {
      return next(new AppError(401, 'Session has been revoked', 'SESSION_REVOKED'));
    }

    if (user.status === 'suspended' || user.status === 'rejected') {
      return next(new AppError(403, 'Account is suspended or inactive', 'ACCOUNT_SUSPENDED'));
    }

    let vendorId = payload.vendorId;
    let vendorStatus: string | undefined;

    if (user.role === 'vendor') {
      const profile = await VendorProfileModel.findOne({ userId: user._id })
        .select('_id status')
        .lean();
      if (!profile) {
        return next(new AppError(403, 'Vendor profile not found', 'VENDOR_NOT_FOUND'));
      }
      vendorId = String(profile._id);
      vendorStatus = profile.status;
      if (profile.status === 'suspended' || profile.status === 'rejected') {
        return next(new AppError(403, 'Vendor account is suspended', 'VENDOR_SUSPENDED'));
      }
    }

    req.auth = {
      sub: String(user._id),
      role: user.role,
      email: user.email,
      vendorId,
      vendorStatus,
      type: 'access',
    };

    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      return next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
    }
    if (!allowedRoles.includes(req.auth.role)) {
      return next(new AppError(403, 'Insufficient permissions for this action', 'FORBIDDEN'));
    }
    return next();
  };
}

export function requireActiveVendor(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  if (!req.auth) {
    return next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
  }
  if (req.auth.role !== 'vendor') {
    return next(new AppError(403, 'Vendor access required', 'FORBIDDEN'));
  }
  if (req.auth.vendorStatus !== 'active') {
    return next(
      new AppError(
        403,
        'Your vendor account is pending administrator approval and cannot perform this action yet',
        'VENDOR_PENDING_APPROVAL'
      )
    );
  }
  return next();
}
