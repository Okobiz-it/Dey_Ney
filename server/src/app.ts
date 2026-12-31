import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import path from 'path';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { openApiSpec } from './config/swagger';
import { connectDatabase, isDatabaseConnected } from './database/connection';
import { errorHandler } from './middleware/errorMiddleware';
import {
  apiRateLimiter,
  noSqlSanitizeMiddleware,
  requestIdMiddleware,
} from './middleware/securityMiddleware';
import { sendSuccess } from './utils/apiResponse';

import authRoutes from './modules/auth/auth.routes';
import vendorRoutes from './modules/vendors/vendor.routes';
import categoryRoutes from './modules/categories/category.routes';
import productRoutes from './modules/products/product.routes';
import moderationRoutes from './modules/moderation/moderation.routes';
import inventoryRoutes from './modules/inventory/inventory.routes';
import eventsRoutes from './modules/events/events.routes';
import recommendationRoutes from './modules/recommendations/recommendations.routes';
import inquiryRoutes from './modules/inquiries/inquiry.routes';
import conversationRoutes from './modules/conversations/conversation.routes';
import courierRoutes from './modules/couriers/courier.routes';
import orderRoutes from './modules/orders/order.routes';
import uploadRoutes from './modules/uploads/upload.routes';
import analyticsRoutes from './modules/analytics/analytics.routes';
import notificationRoutes from './modules/notifications/notification.routes';
import legalRoutes from './modules/legal/legal.routes';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(requestIdMiddleware);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  const allowedOrigins = new Set(
    [env.CLIENT_URL, env.ADMIN_URL, 'http://localhost:3000', 'http://localhost:3001']
      .flatMap((v) => String(v || '').split(','))
      .map((s) => s.trim().replace(/\/+$/, ''))
      .filter(Boolean)
  );
  const corsOptions: cors.CorsOptions = {
    origin: (origin, callback) => {
      // Allow same-origin / server-to-server / curl requests with no Origin header
      if (!origin) return callback(null, true);
      const normalized = origin.trim().replace(/\/+$/, '');
      if (allowedOrigins.has(normalized)) return callback(null, true);
      return callback(null, false);
    },
    credentials: true,
    exposedHeaders: ['X-Visitor-Token', 'X-Request-Id'],
  };
  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions));
  app.use(compression());
  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    })
  );
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());
  app.use(noSqlSanitizeMiddleware);

  // Health check MUST sit above apiRateLimiter so uptime probes/load balancers are never throttled
  app.get('/api/v1/health', (_req, res) => {
    return sendSuccess(res, {
      status: 'ok',
      database: isDatabaseConnected() ? 'connected' : 'disconnected',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api', apiRateLimiter);

  // Serve local uploaded images safely when using local storage adapter
  app.use('/uploads', express.static(path.resolve(env.UPLOAD_DIR), { maxAge: '7d' }));

  app.get('/', (_req, res) => {
    return sendSuccess(res, { service: 'DeyNey API', status: 'ok' });
  });
  app.get('/favicon.ico', (_req, res) => {
    res.status(204).end();
  });

  // Ensure MongoDB connection is established in serverless environments (e.g. Vercel)
  app.use(async (_req, _res, next) => {
    try {
      if (!isDatabaseConnected()) {
        await connectDatabase();
      }
      next();
    } catch (err) {
      next(err);
    }
  });

  if (env.NODE_ENV !== 'production') {
    app.use('/api/v1/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));
  }

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/vendors', vendorRoutes);
  app.use('/api/v1/categories', categoryRoutes);
  app.use('/api/v1/products', productRoutes);
  app.use('/api/v1/moderation', moderationRoutes);
  app.use('/api/v1/inventory', inventoryRoutes);
  app.use('/api/v1/events', eventsRoutes);
  app.use('/api/v1/recommendations', recommendationRoutes);
  app.use('/api/v1/inquiries', inquiryRoutes);
  app.use('/api/v1/conversations', conversationRoutes);
  app.use('/api/v1/couriers', courierRoutes);
  app.use('/api/v1/orders', orderRoutes);
  app.use('/api/v1/uploads', uploadRoutes);
  app.use('/api/v1/analytics', analyticsRoutes);
  app.use('/api/v1/notifications', notificationRoutes);
  app.use('/api/v1/legal', legalRoutes);

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      message: 'API endpoint not found',
      code: 'NOT_FOUND',
    });
  });

  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
