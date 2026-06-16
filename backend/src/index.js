import express from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import multer from 'multer';

import { env } from './env.js';
import { ensureBucket } from './minio.js';
import { disconnectPrisma } from './prisma.js';
import { openapiSpec } from './swagger.js';
import { attachUser } from './middleware/auth.js';
import authRoutes from './routes/auth.js';
import stickerRoutes from './routes/stickers.js';

const app = express();

app.use(cors({ origin: env.corsOrigin }));
app.use(express.json());
app.use(attachUser);

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

app.use('/api/auth', authRoutes);
app.use('/api/stickers', stickerRoutes);

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapiSpec));
app.get('/api-docs.json', (_req, res) => res.json(openapiSpec));

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: `Not found: ${req.method} ${req.path}` });
});

// Error handler (covers multer file-size/type errors too).
app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File too large (max 10MB)' });
    }
    return res.status(400).json({ error: err.message });
  }
  if (err?.message?.includes('images are allowed')) {
    return res.status(400).json({ error: err.message });
  }
  console.error('[error]', err);
  res.status(500).json({ error: 'Internal server error' });
});

async function start() {
  await ensureBucket();
  const server = app.listen(env.port, () => {
    console.log(`[stickerwall] API listening on http://localhost:${env.port}`);
    console.log(`[stickerwall] Swagger UI at http://localhost:${env.port}/api-docs`);
  });

  const shutdown = async () => {
    server.close();
    await disconnectPrisma();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('[stickerwall] failed to start:', err);
  process.exit(1);
});
