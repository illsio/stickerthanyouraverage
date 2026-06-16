import { Router } from 'express';
import multer from 'multer';
import { prisma } from '../prisma.js';
import { env } from '../env.js';
import { requireAuth, attachUser } from '../middleware/auth.js';
import {
  buildObjectKey,
  buildPublicUrl,
  putObject,
  removeObject,
} from '../minio.js';
import { generateThumbnail } from '../thumbnail.js';
import { getRandomStickers } from '../lib/randomStickers.js';

const router = Router();

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxUploadBytes },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME.has(file.mimetype)) cb(null, true);
    else cb(new Error('Only jpg, png and webp images are allowed'));
  },
});

const stickerInclude = {
  uploader: { select: { id: true, username: true } },
  _count: { select: { upvotes: true, comments: true } },
};

function serialize(sticker) {
  return {
    id: sticker.id,
    url: sticker.url,
    thumbnailUrl: sticker.thumbnailUrl,
    filename: sticker.filename,
    title: sticker.title,
    tags: sticker.tags,
    fanclub: sticker.fanclub,
    mimeType: sticker.mimeType,
    size: sticker.size,
    uploader: sticker.uploader
      ? { id: sticker.uploader.id, username: sticker.uploader.username }
      : null,
    upvotes: sticker._count?.upvotes ?? 0,
    comments: sticker._count?.comments ?? 0,
    createdAt: sticker.createdAt,
  };
}

function parseTags(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map((t) => String(t).trim()).filter(Boolean);
  return String(raw)
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
}

/**
 * @openapi
 * /api/stickers/upload:
 *   post:
 *     tags: [Stickers]
 *     summary: Upload a sticker image (jpg/png/webp, max 10MB)
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [file]
 *             properties:
 *               file: { type: string, format: binary }
 *               title: { type: string }
 *               tags: { type: string, description: "Comma-separated tags" }
 *               fanclub: { type: string }
 *     responses:
 *       201: { description: Created }
 *       400: { description: Validation error }
 *       401: { description: Authentication required }
 */
router.post('/upload', requireAuth, upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'file is required' });

    const objectKey = buildObjectKey(req.file.originalname);
    await putObject(objectKey, req.file.buffer, req.file.mimetype);

    // Generate thumbnail
    const { thumbnailUrl } = await generateThumbnail(req.file.buffer, req.file.originalname);

    const sticker = await prisma.sticker.create({
      data: {
        url: buildPublicUrl(objectKey),
        thumbnailUrl,
        filename: req.file.originalname,
        objectKey,
        mimeType: req.file.mimetype,
        size: req.file.size,
        title: req.body?.title || null,
        fanclub: req.body?.fanclub || null,
        tags: parseTags(req.body?.tags),
        uploaderId: req.user.sub,
      },
      include: stickerInclude,
    });

    res.status(201).json(serialize(sticker));
  } catch (err) {
    next(err);
  }
});

/**
 * @openapi
 * /api/stickers:
 *   get:
 *     tags: [Stickers]
 *     summary: List stickers (newest first, paginated)
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 40, maximum: 100 }
 *       - in: query
 *         name: offset
 *         schema: { type: integer, default: 0 }
 *     responses:
 *       200: { description: OK }
 */
router.get('/', async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit ?? '40', 10) || 40, 100);
    const offset = Math.max(parseInt(req.query.offset ?? '0', 10) || 0, 0);

    const [items, total] = await Promise.all([
      prisma.sticker.findMany({
        orderBy: { createdAt: 'desc' },
        skip: offset,
        take: limit,
        include: stickerInclude,
      }),
      prisma.sticker.count(),
    ]);

    res.json({
      items: items.map(serialize),
      total,
      limit,
      offset,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @openapi
 * /api/stickers/random:
 *   get:
 *     tags: [Stickers]
 *     summary: Get random stickers for the wall (20-40)
 *     parameters:
 *       - in: query
 *         name: count
 *         schema: { type: integer, default: 30, minimum: 1, maximum: 40 }
 *     responses:
 *       200: { description: OK }
 */
router.get('/random', async (req, res, next) => {
  try {
    let count = parseInt(req.query.count ?? '30', 10) || 30;
    count = Math.min(Math.max(count, 1), 100);
    const stickers = await getRandomStickers(count, stickerInclude);
    res.json({ items: stickers.map(serialize) });
  } catch (err) {
    next(err);
  }
});

/**
 * @openapi
 * /api/stickers/most-loved:
 *   get:
 *     tags: [Stickers]
 *     summary: Get stickers with most upvotes
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 40, maximum: 100 }
 *     responses:
 *       200: { description: OK }
 */
router.get('/most-loved', async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit ?? '40', 10) || 40, 100);
    const items = await prisma.sticker.findMany({
      orderBy: { upvotes: { _count: 'desc' } },
      take: limit,
      include: stickerInclude,
    });
    res.json({ items: items.map(serialize) });
  } catch (err) {
    next(err);
  }
});

/**
 * @openapi
 * /api/stickers/my-likes:
 *   get:
 *     tags: [Stickers]
 *     summary: Get stickers liked by current user
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 40, maximum: 100 }
 *     responses:
 *       200: { description: OK }
 *       401: { description: Authentication required }
 */
router.get('/my-likes', requireAuth, async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit ?? '40', 10) || 40, 100);
    const userId = req.user.sub;
    const upvotes = await prisma.upvote.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: { sticker: { include: stickerInclude } },
    });
    const items = upvotes.map((u) => u.sticker).filter(Boolean);
    res.json({ items: items.map(serialize) });
  } catch (err) {
    next(err);
  }
});

/**
 * @openapi
 * /api/stickers/my-stickers:
 *   get:
 *     tags: [Stickers]
 *     summary: Get stickers uploaded by current user
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 40, maximum: 100 }
 *     responses:
 *       200: { description: OK }
 *       401: { description: Authentication required }
 */
router.get('/my-stickers', requireAuth, async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit ?? '40', 10) || 40, 100);
    const userId = req.user.sub;
    const items = await prisma.sticker.findMany({
      where: { uploaderId: userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: stickerInclude,
    });
    res.json({ items: items.map(serialize) });
  } catch (err) {
    next(err);
  }
});

/**
 * @openapi
 * /api/stickers/search:
 *   get:
 *     tags: [Stickers]
 *     summary: Search stickers by title, tags, fanclub
 *     parameters:
 *       - in: query
 *         name: q
 *         required: true
 *         schema: { type: string }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 40, maximum: 100 }
 *     responses:
 *       200: { description: OK }
 */
router.get('/search', async (req, res, next) => {
  try {
    const q = (req.query.q ?? '').trim();
    if (!q) return res.json({ items: [] });
    const limit = Math.min(parseInt(req.query.limit ?? '40', 10) || 40, 100);

    const items = await prisma.sticker.findMany({
      where: {
        OR: [
          { title: { contains: q, mode: 'insensitive' } },
          { fanclub: { contains: q, mode: 'insensitive' } },
          { tags: { has: q } },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: stickerInclude,
    });
    res.json({ items: items.map(serialize) });
  } catch (err) {
    next(err);
  }
});

/**
 * @openapi
 * /api/stickers/{id}:
 *   get:
 *     tags: [Stickers]
 *     summary: Get a single sticker
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: OK }
 *       404: { description: Not found }
 */
router.get('/:id', async (req, res, next) => {
  try {
    const sticker = await prisma.sticker.findUnique({
      where: { id: req.params.id },
      include: {
        ...stickerInclude,
        comments: {
          orderBy: { createdAt: 'desc' },
          include: { user: { select: { id: true, username: true } } },
        },
      },
    });
    if (!sticker) return res.status(404).json({ error: 'sticker not found' });
    res.json({
      ...serialize(sticker),
      commentList: sticker.comments.map((c) => ({
        id: c.id,
        body: c.body,
        user: c.user,
        createdAt: c.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @openapi
 * /api/stickers/{id}:
 *   delete:
 *     tags: [Stickers]
 *     summary: Delete a sticker (owner or admin) from MinIO and the database
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       204: { description: Deleted }
 *       403: { description: Forbidden }
 *       404: { description: Not found }
 */
router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const sticker = await prisma.sticker.findUnique({ where: { id: req.params.id } });
    if (!sticker) return res.status(404).json({ error: 'sticker not found' });

    const isOwner = sticker.uploaderId && sticker.uploaderId === req.user.sub;
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: 'not allowed to delete this sticker' });
    }

    await removeObject(sticker.objectKey).catch((err) =>
      console.warn('[minio] failed to remove object:', err.message),
    );
    await prisma.sticker.delete({ where: { id: sticker.id } });

    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

/**
 * @openapi
 * /api/stickers/{id}/upvote:
 *   post:
 *     tags: [Stickers]
 *     summary: Toggle an upvote on a sticker
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: OK }
 */
router.post('/:id/upvote', requireAuth, async (req, res, next) => {
  try {
    const stickerId = req.params.id;
    const userId = req.user.sub;
    const existing = await prisma.upvote.findUnique({
      where: { stickerId_userId: { stickerId, userId } },
    });

    if (existing) {
      await prisma.upvote.delete({ where: { id: existing.id } });
    } else {
      await prisma.upvote.create({ data: { stickerId, userId } });
    }

    const upvotes = await prisma.upvote.count({ where: { stickerId } });
    res.json({ upvotes, upvoted: !existing });
  } catch (err) {
    next(err);
  }
});

/**
 * @openapi
 * /api/stickers/{id}/comments:
 *   post:
 *     tags: [Stickers]
 *     summary: Add a comment to a sticker
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [body]
 *             properties:
 *               body: { type: string }
 *     responses:
 *       201: { description: Created }
 */
router.post('/:id/comments', requireAuth, async (req, res, next) => {
  try {
    const body = (req.body?.body ?? '').trim();
    if (!body) return res.status(400).json({ error: 'body is required' });
    const sticker = await prisma.sticker.findUnique({ where: { id: req.params.id } });
    if (!sticker) return res.status(404).json({ error: 'sticker not found' });

    const comment = await prisma.comment.create({
      data: { stickerId: sticker.id, userId: req.user.sub, body },
      include: { user: { select: { id: true, username: true } } },
    });
    res.status(201).json({
      id: comment.id,
      body: comment.body,
      user: comment.user,
      createdAt: comment.createdAt,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
export { attachUser };
