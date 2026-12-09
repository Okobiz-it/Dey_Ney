import http from 'http';
import { env } from './config/env';
import { connectDatabase, disconnectDatabase } from './database/connection';
import { createApp } from './app';
import { attachChatSocket } from './sockets/chatSocket';
import { logger } from './utils/logger';
import { cleanupExpiredProducts } from './modules/products/product.routes';

async function bootstrap() {
  await connectDatabase(env.MONGODB_URI);

  const app = createApp();
  const server = http.createServer(app);
  attachChatSocket(server);

  server.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, 'BongoHaat API server listening');
  });

  const runExpiryCleanup = () => {
    void cleanupExpiredProducts()
      .then((count) => {
        if (count > 0) {
          logger.info({ count }, 'Archived expired 2-month products and removed their images');
        }
      })
      .catch((err) => logger.warn({ err }, 'Expired product image cleanup skipped'));
  };

  const initialCleanupTimer = setTimeout(runExpiryCleanup, 10_000);
  const cleanupInterval = setInterval(runExpiryCleanup, 6 * 60 * 60 * 1000);

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutting down server gracefully');
    clearTimeout(initialCleanupTimer);
    clearInterval(cleanupInterval);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.error({ err }, 'Fatal startup error');
  process.exit(1);
});
