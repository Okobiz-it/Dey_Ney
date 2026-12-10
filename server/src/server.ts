import http from 'http';
import { env } from './config/env';
import { connectDatabase, disconnectDatabase } from './database/connection';
import { createApp } from './app';
import { attachChatSocket } from './sockets/chatSocket';
import { logger } from './utils/logger';
import { cleanupExpiredProducts } from './modules/products/product.routes';
import { ProductModel } from './database/models/Product';

async function migrateLegacyProductExpiryTtlIndex() {
  try {
    const indexes = await ProductModel.collection.indexes();
    const legacyTtl = indexes.find(
      (idx) => idx.name === 'expiresAt_1' && typeof idx.expireAfterSeconds === 'number'
    );
    if (legacyTtl) {
      await ProductModel.collection.dropIndex('expiresAt_1');
      await ProductModel.collection.createIndex({ expiresAt: 1 });
      logger.info('Replaced legacy TTL expiresAt_1 index with standard index to prevent orphaned images');
    }
  } catch (err) {
    logger.warn({ err }, 'Skipped legacy expiresAt TTL index migration');
  }
}

async function bootstrap() {
  await connectDatabase(env.MONGODB_URI);
  await migrateLegacyProductExpiryTtlIndex();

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
  const cleanupInterval = setInterval(runExpiryCleanup, 15 * 60 * 1000);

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
