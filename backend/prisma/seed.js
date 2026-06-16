// Seeds the test system: creates a test user + admin and uploads every image
// in ../seed-images to MinIO, inserting a matching Sticker row.
// Idempotent: re-running does not duplicate the test user or seed stickers.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';

import { prisma } from '../src/prisma.js';
import {
  ensureBucket,
  buildObjectKey,
  buildPublicUrl,
  putObject,
} from '../src/minio.js';
import { generateThumbnail } from '../src/thumbnail.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const seedDir = path.join(__dirname, '..', 'seed-images');

const MIME_BY_EXT = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

const SAMPLE_TAGS = [
  ['kiez', 'street'],
  ['rust', 'collage'],
  ['copper', 'archive'],
  ['paste-up', 'urban'],
  ['spray', 'wall'],
  ['block', 'print'],
];
const SAMPLE_FANCLUBS = ['RedBlock', 'Hafenhalle', 'Nachtschicht', 'KupferCrew', 'WallRats'];

function prettyTitle(filename) {
  return path
    .basename(filename, path.extname(filename))
    .split(/[-_]/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

async function ensureUser({ username, email, password, role }) {
  const existing = await prisma.user.findUnique({ where: { username } });
  if (existing) {
    console.log(`[seed] user "${username}" already exists`);
    return existing;
  }
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: { username, email, passwordHash, role },
  });
  console.log(`[seed] created ${role} "${username}" (password: ${password})`);
  return user;
}

async function ensureSchema() {
  try {
    await prisma.user.findFirst({ select: { id: true } });
    return;
  } catch (err) {
    if (err?.code !== 'P2021') throw err;
    console.warn('[seed] schema tables missing, running prisma migrate deploy once');
    const { spawn } = await import('node:child_process');
    await new Promise((resolve, reject) => {
      const child = spawn('npx', ['prisma', 'migrate', 'deploy'], {
        stdio: 'inherit',
        shell: true,
      });
      child.on('error', reject);
      child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`migrate deploy exited ${code}`))));
    });
  }
}

async function main() {
  await ensureSchema();
  await ensureBucket();

  const testUser = await ensureUser({
    username: process.env.SEED_USER_NAME ?? 'testuser',
    email: process.env.SEED_USER_EMAIL ?? 'test@stickerwall.local',
    password: process.env.SEED_USER_PASSWORD ?? 'test1234',
    role: 'user',
  });

  await ensureUser({
    username: process.env.SEED_ADMIN_NAME ?? 'admin',
    email: process.env.SEED_ADMIN_EMAIL ?? 'admin@stickerwall.local',
    password: process.env.SEED_ADMIN_PASSWORD ?? 'admin1234',
    role: 'admin',
  });

  const existingSeedCount = await prisma.sticker.count({
    where: { filename: { startsWith: 'seed:' } },
  });
  if (existingSeedCount > 0) {
    console.log(`[seed] ${existingSeedCount} seed stickers already present, skipping image upload`);
    
    // Generate thumbnails for existing stickers that don't have one
    const stickersWithoutThumb = await prisma.sticker.findMany({
      where: { thumbnailUrl: null },
    });
    
    if (stickersWithoutThumb.length > 0) {
      console.log(`[seed] generating thumbnails for ${stickersWithoutThumb.length} existing stickers...`);
      for (const sticker of stickersWithoutThumb) {
        try {
          // Download original from MinIO
          const { minioClient, BUCKET } = await import('../src/minio.js');
          const stream = await minioClient.getObject(BUCKET, sticker.objectKey);
          const chunks = [];
          for await (const chunk of stream) {
            chunks.push(chunk);
          }
          const buffer = Buffer.concat(chunks);
          
          const { thumbnailUrl } = await generateThumbnail(buffer, sticker.filename);
          await prisma.sticker.update({
            where: { id: sticker.id },
            data: { thumbnailUrl },
          });
          console.log(`[seed] thumbnail generated for ${sticker.filename}`);
        } catch (err) {
          console.warn(`[seed] failed to generate thumbnail for ${sticker.filename}:`, err.message);
        }
      }
    }
    return;
  }

  if (!fs.existsSync(seedDir)) {
    console.warn(`[seed] seed-images directory not found at ${seedDir}`);
    return;
  }

  const files = fs
    .readdirSync(seedDir)
    .filter((f) => MIME_BY_EXT[path.extname(f).toLowerCase()]);

  if (files.length === 0) {
    console.warn('[seed] no seed images found');
    return;
  }

  let i = 0;
  for (const file of files) {
    const ext = path.extname(file).toLowerCase();
    const mimeType = MIME_BY_EXT[ext];
    const buffer = fs.readFileSync(path.join(seedDir, file));
    const objectKey = buildObjectKey(file);

    await putObject(objectKey, buffer, mimeType);

    // Generate thumbnail
    const { thumbnailUrl } = await generateThumbnail(buffer, file);

    await prisma.sticker.create({
      data: {
        url: buildPublicUrl(objectKey),
        thumbnailUrl,
        // "seed:" prefix marks idempotent seed data.
        filename: `seed:${file}`,
        objectKey,
        mimeType,
        size: buffer.length,
        title: prettyTitle(file),
        tags: SAMPLE_TAGS[i % SAMPLE_TAGS.length],
        fanclub: SAMPLE_FANCLUBS[i % SAMPLE_FANCLUBS.length],
        uploaderId: testUser.id,
      },
    });
    console.log(`[seed] uploaded ${file}`);
    i++;
  }

  console.log(`[seed] done: ${files.length} stickers seeded`);
}

main()
  .catch((err) => {
    console.error('[seed] failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
