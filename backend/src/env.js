import dotenv from 'dotenv';

dotenv.config();

function required(name, fallback) {
  const value = process.env[name] ?? fallback;
  if (value === undefined) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const env = {
  port: parseInt(process.env.PORT ?? '4000', 10),
  databaseUrl: required('DATABASE_URL'),
  jwtSecret: required('JWT_SECRET', 'dev-insecure-secret-change-me'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  corsOrigin: process.env.CORS_ORIGIN ?? '*',

  minio: {
    endPoint: process.env.MINIO_ENDPOINT ?? 'localhost',
    port: parseInt(process.env.MINIO_PORT ?? '9000', 10),
    useSSL: (process.env.MINIO_USE_SSL ?? 'false') === 'true',
    accessKey: required('MINIO_ROOT_USER', 'minioadmin'),
    secretKey: required('MINIO_ROOT_PASSWORD', 'minioadmin'),
    bucket: process.env.MINIO_BUCKET ?? 'stickers',
    // Public base URL the browser uses to fetch objects (host-reachable MinIO).
    publicUrl: process.env.MINIO_PUBLIC_URL ?? 'http://localhost:9000',
  },

  maxUploadBytes: parseInt(process.env.MAX_UPLOAD_BYTES ?? `${10 * 1024 * 1024}`, 10),
};
