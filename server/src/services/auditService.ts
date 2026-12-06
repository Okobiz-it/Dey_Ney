import { Request } from 'express';
import { Types } from 'mongoose';
import { AuditLogModel } from '../database/models/AuditLog';
import { hashIp } from '../utils/crypto';
import { logger } from '../utils/logger';

export async function recordAuditLog(params: {
  actorId: string | Types.ObjectId;
  actorRole: string;
  action: string;
  targetType: string;
  targetId?: string;
  details?: Record<string, unknown>;
  req?: Request;
}): Promise<void> {
  try {
    await AuditLogModel.create({
      actorId: new Types.ObjectId(String(params.actorId)),
      actorRole: params.actorRole,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId,
      details: params.details,
      ipHash: params.req ? hashIp(params.req.ip) : undefined,
      requestId: params.req ? (params.req.headers['x-request-id'] as string | undefined) : undefined,
    });
  } catch (err) {
    logger.error({ err, action: params.action }, 'Failed to write audit log');
  }
}
