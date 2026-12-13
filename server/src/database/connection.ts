import dns from 'dns';
import mongoose from 'mongoose';
import { env } from '../config/env';
import { logger } from '../utils/logger';

let connectPromise: Promise<typeof mongoose> | null = null;

export async function connectDatabase(uri = env.MONGODB_URI): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }
  if (connectPromise) {
    return connectPromise;
  }

  connectPromise = (async () => {
    if (uri.startsWith('mongodb+srv://')) {
      try {
        dns.setServers(['8.8.8.8', '1.1.1.1']);
      } catch {
        // Ignore if environment disallows custom DNS servers
      }
    }
    mongoose.set('strictQuery', true);
    const conn = await mongoose.connect(uri, {
      maxPoolSize: 20,
      serverSelectionTimeoutMS: 8000,
    });
    logger.info({ db: conn.connection.name }, 'Connected to MongoDB');
    return conn;
  })().finally(() => {
    connectPromise = null;
  });

  return connectPromise;
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === 1;
}
