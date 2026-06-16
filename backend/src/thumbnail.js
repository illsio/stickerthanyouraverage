import sharp from 'sharp';
import { v4 as uuidv4 } from 'uuid';
import path from 'node:path';
import { minioClient, BUCKET, buildPublicUrl } from './minio.js';

const THUMB_WIDTH = 720;
const THUMB_QUALITY = 80;

/**
 * Generate a thumbnail from an image buffer and upload it to MinIO.
 * Returns the thumbnail object key and public URL.
 */
export async function generateThumbnail(buffer, originalName) {
  const ext = (path.extname(originalName || '') || '.jpg').toLowerCase();
  const thumbKey = `thumb_${uuidv4()}${ext}`;

  const thumbBuffer = await sharp(buffer)
    .resize(THUMB_WIDTH, null, { withoutEnlargement: true })
    .jpeg({ quality: THUMB_QUALITY })
    .toBuffer();

  await minioClient.putObject(BUCKET, thumbKey, thumbBuffer, thumbBuffer.length, {
    'Content-Type': 'image/jpeg',
  });

  return {
    thumbnailKey: thumbKey,
    thumbnailUrl: buildPublicUrl(thumbKey),
  };
}
