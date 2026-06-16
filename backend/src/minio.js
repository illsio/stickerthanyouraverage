import { Client } from 'minio';
import { v4 as uuidv4 } from 'uuid';
import path from 'node:path';
import { env } from './env.js';

export const minioClient = new Client({
  endPoint: env.minio.endPoint,
  port: env.minio.port,
  useSSL: env.minio.useSSL,
  accessKey: env.minio.accessKey,
  secretKey: env.minio.secretKey,
});

const BUCKET = env.minio.bucket;

const publicReadPolicy = (bucket) =>
  JSON.stringify({
    Version: '2012-10-17',
    Statement: [
      {
        Effect: 'Allow',
        Principal: { AWS: ['*'] },
        Action: ['s3:GetObject'],
        Resource: [`arn:aws:s3:::${bucket}/*`],
      },
    ],
  });

export async function ensureBucket() {
  const exists = await minioClient.bucketExists(BUCKET).catch(() => false);
  if (!exists) {
    await minioClient.makeBucket(BUCKET);
    console.log(`[minio] created bucket "${BUCKET}"`);
  }
  // Make objects publicly readable so the browser can load image URLs directly.
  try {
    await minioClient.setBucketPolicy(BUCKET, publicReadPolicy(BUCKET));
  } catch (err) {
    console.warn('[minio] could not set public bucket policy:', err.message);
  }
}

export function buildObjectKey(originalName) {
  const ext = (path.extname(originalName || '') || '').toLowerCase();
  return `${uuidv4()}${ext}`;
}

export function buildPublicUrl(objectKey) {
  const base = env.minio.publicUrl.replace(/\/+$/, '');
  return `${base}/${BUCKET}/${encodeURIComponent(objectKey)}`;
}

export async function putObject(objectKey, buffer, mimeType) {
  await minioClient.putObject(BUCKET, objectKey, buffer, buffer.length, {
    'Content-Type': mimeType,
  });
}

export async function removeObject(objectKey) {
  await minioClient.removeObject(BUCKET, objectKey);
}

export { BUCKET };
