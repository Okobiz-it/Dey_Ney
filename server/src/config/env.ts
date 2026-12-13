import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().min(1).default('mongodb://localhost:27017/bd_marketplace'),
  JWT_ACCESS_SECRET: z.string().min(16).default('dev-access-secret-change-in-production-32chars'),
  JWT_REFRESH_SECRET: z.string().min(16).default('dev-refresh-secret-change-in-production-32chars'),
  VISITOR_COOKIE_SECRET: z.string().min(16).default('dev-visitor-secret-change-in-production-32chars'),
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_TTL: z.string().default('7d'),
  VISITOR_COOKIE_TTL_DAYS: z.coerce.number().int().positive().default(90),
  CLIENT_URL: z.string().default('http://localhost:3000'),
  ADMIN_URL: z.string().default('http://localhost:3001'),
  COOKIE_DOMAIN: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: z.string().transform((v) => v === 'true').default('false'),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().default('DeyNey Marketplace <no-reply@deyney.local>'),
  STORAGE_PROVIDER: z.enum(['local', 'cloudinary', 's3']).default('local'),
  CLOUDINARY_URL: z.string().optional(),
  UPLOAD_DIR: z
    .string()
    .default(process.env.VERCEL ? '/tmp/uploads' : path.resolve(process.cwd(), 'uploads')),
  MAX_UPLOAD_MB: z.coerce.number().positive().default(5),

  // Generic / default courier selection
  COURIER_PROVIDER: z
    .enum(['unconfigured', 'steadfast', 'steadfast_sandbox', 'pathao', 'pathao_sandbox'])
    .default('unconfigured'),
  COURIER_API_BASE_URL: z.string().optional(),
  COURIER_API_KEY: z.string().optional(),
  COURIER_API_SECRET: z.string().optional(),
  COURIER_WEBHOOK_SECRET: z.string().optional(),

  // Steadfast Courier API credentials (.env ready)
  STEADFAST_API_BASE_URL: z.string().default('https://portal.packzy.com/api/v1'),
  STEADFAST_API_KEY: z.string().optional(),
  STEADFAST_API_SECRET: z.string().optional(),

  // Pathao Courier API credentials (.env ready)
  PATHAO_API_BASE_URL: z.string().default('https://api-hermes.pathao.com'),
  PATHAO_CLIENT_ID: z.string().optional(),
  PATHAO_CLIENT_SECRET: z.string().optional(),
  PATHAO_USERNAME: z.string().optional(),
  PATHAO_PASSWORD: z.string().optional(),
  PATHAO_STORE_ID: z.string().optional(),

  BEHAVIOR_RETENTION_DAYS: z.coerce.number().int().positive().default(90),
  RECOMMENDATION_HALF_LIFE_DAYS: z.coerce.number().positive().default(7),
}).superRefine((data, ctx) => {
  if (data.NODE_ENV === 'production') {
    const devDefaults: Array<keyof typeof data> = [
      'JWT_ACCESS_SECRET',
      'JWT_REFRESH_SECRET',
      'VISITOR_COOKIE_SECRET',
    ];
    for (const key of devDefaults) {
      const value = String(data[key] || '');
      if (!value || value.startsWith('dev-') || value.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [key],
          message: `${key} must be explicitly configured with at least 32 non-default characters in production`,
        });
      }
    }
  }
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Environment validation failed');
}

export const env = parsed.data;
