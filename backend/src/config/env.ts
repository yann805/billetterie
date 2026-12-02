import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

function required(key: string, fallback?: string): string {
  const value = process.env[key] ?? fallback;
  if (value === undefined) {
    throw new Error(`Missing required env var: ${key}`);
  }
  return value;
}

function bool(key: string, fallback: boolean): boolean {
  const v = process.env[key];
  if (v === undefined) return fallback;
  return v === 'true' || v === '1';
}

function int(key: string, fallback: number): number {
  const v = process.env[key];
  if (v === undefined) return fallback;
  const n = parseInt(v, 10);
  return Number.isNaN(n) ? fallback : n;
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: int('PORT', 5000),
  apiPrefix: process.env.API_PREFIX ?? '/api',
  corsOrigin: (process.env.CORS_ORIGIN ?? 'http://localhost:5173').split(',').map((s) => s.trim()),
  cookieSecret: required('COOKIE_SECRET', 'dev-secret'),

  jwt: {
    secret: required('JWT_SECRET', 'dev-jwt-secret'),
    expiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '30d',
  },

  mongo: {
    uri: required('MONGODB_URI', 'mongodb://localhost:27017/billetterie?replicaSet=rs0'),
    dbName: process.env.MONGODB_DB ?? 'billetterie',
  },

  redis: {
    url: process.env.REDIS_URL ?? 'redis://localhost:6379',
    sentinelEnabled: bool('REDIS_SENTINEL_ENABLED', false),
    sentinelHosts: (process.env.REDIS_SENTINEL_HOSTS ?? 'localhost:26379')
      .split(',')
      .map((s) => {
        const [host, port] = s.trim().split(':');
        return { host, port: parseInt(port, 10) };
      }),
    sentinelName: process.env.REDIS_SENTINEL_NAME ?? 'mymaster',
  },

  reservationTtl: int('RESERVATION_TTL_SECONDS', 600),

  queue: {
    maxActive: int('QUEUE_MAX_ACTIVE', 200),
    batchSize: int('QUEUE_BATCH_SIZE', 20),
    pollIntervalMs: int('QUEUE_POLL_INTERVAL_MS', 2000),
  },

  media: {
    storage: process.env.MEDIA_STORAGE ?? 'local',
    localDir: process.env.MEDIA_LOCAL_DIR ?? './uploads',
    baseUrl: process.env.MEDIA_BASE_URL ?? 'http://localhost:5000/media',
    s3: {
      endpoint: process.env.S3_ENDPOINT ?? '',
      bucket: process.env.S3_BUCKET ?? '',
      accessKey: process.env.S3_ACCESS_KEY ?? '',
      secretKey: process.env.S3_SECRET_KEY ?? '',
      region: process.env.S3_REGION ?? 'us-east-1',
    },
  },

  payment: {
    provider: process.env.PAYMENT_PROVIDER ?? 'simulator',
    successRate: parseFloat(process.env.PAYMENT_SIMULATOR_SUCCESS_RATE ?? '1'),
  },

  rateLimit: {
    windowMs: int('RATE_LIMIT_WINDOW_MS', 900000),
    max: int('RATE_LIMIT_MAX', 300),
  },

  logLevel: process.env.LOG_LEVEL ?? 'info',

  isProd: (process.env.NODE_ENV ?? 'development') === 'production',
  isDev: (process.env.NODE_ENV ?? 'development') !== 'production',
};

export type Env = typeof env;
