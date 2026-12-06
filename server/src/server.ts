import http from 'http';
import { env } from './config/env';
import { connectDatabase, disconnectDatabase } from './database/connection';
import { createApp } from './app';
import { attachChatSocket } from './sockets/chatSocket';
import { logger } from './utils/logger';

async function bootstrap() {
  await connectDatabase(env.MONGODB_URI);

  const app = createApp();
  const server = http.createServer(app);
  attachChatSocket(server);

  server.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, 'BongoHaat API server listening');
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutting down server gracefully');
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
