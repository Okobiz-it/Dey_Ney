import { Request, Response, NextFunction } from 'express';
import { ZodError, ZodSchema } from 'zod';
import { AppError } from '../utils/apiResponse';
import { logger } from '../utils/logger';
import { env } from '../config/env';

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return next(
        new AppError(400, 'Validation failed', 'VALIDATION_ERROR', result.error.flatten().fieldErrors)
      );
    }
    req.body = result.data;
    return next();
  };
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): Response {
  const requestId = req.headers['x-request-id'] as string | undefined;

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      code: err.code,
      ...(err.details ? { details: err.details } : {}),
      ...(requestId ? { requestId } : {}),
    });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      code: 'VALIDATION_ERROR',
      details: err.flatten().fieldErrors,
      ...(requestId ? { requestId } : {}),
    });
  }

  // Handle Mongoose duplicate key error cleanly without exposing internals
  if (typeof err === 'object' && err !== null && 'code' in err && (err as { code: number }).code === 11000) {
    return res.status(409).json({
      success: false,
      message: 'A record with the same unique identifier already exists',
      code: 'DUPLICATE_KEY',
      ...(requestId ? { requestId } : {}),
    });
  }

  // Handle Mongoose invalid ObjectId / CastError cleanly
  if (typeof err === 'object' && err !== null && 'name' in err && (err as { name: string }).name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: 'Invalid identifier format',
      code: 'INVALID_ID',
      ...(requestId ? { requestId } : {}),
    });
  }

  // Handle Mongoose schema ValidationError cleanly
  if (
    typeof err === 'object' &&
    err !== null &&
    'name' in err &&
    (err as { name: string }).name === 'ValidationError'
  ) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      code: 'VALIDATION_ERROR',
      ...(requestId ? { requestId } : {}),
    });
  }

  // Handle Multer errors
  if (typeof err === 'object' && err !== null && 'name' in err && (err as { name: string }).name === 'MulterError') {
    const multerErr = err as { message?: string; code?: string };
    return res.status(400).json({
      success: false,
      message: multerErr.message || 'File upload failed',
      code: multerErr.code || 'UPLOAD_ERROR',
      ...(requestId ? { requestId } : {}),
    });
  }

  logger.error({ err, requestId, path: req.originalUrl, method: req.method }, 'Unhandled server error');

  return res.status(500).json({
    success: false,
    message: env.NODE_ENV === 'production' ? 'Internal server error' : (err as Error)?.message || 'Internal server error',
    code: 'INTERNAL_ERROR',
    ...(requestId ? { requestId } : {}),
  });
}
