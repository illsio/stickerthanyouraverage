import { prisma } from '../prisma.js';

// Threshold below which a simple ORDER BY RANDOM() is fine.
const SMALL_DATASET = 1000;

/**
 * Returns up to `count` random stickers without scanning the whole table on
 * large datasets. Strategy:
 *  - small dataset: ORDER BY RANDOM() (cheap, perfectly uniform)
 *  - large dataset: pick random offsets and fetch single rows by skip/take,
 *    which uses the primary-key index instead of sorting the whole table.
 */
export async function getRandomStickers(count, include) {
  const total = await prisma.sticker.count();
  if (total === 0) return [];

  const take = Math.min(count, total);

  try {
    if (total <= SMALL_DATASET) {
      const rows = await prisma.$queryRawUnsafe(
        `SELECT id FROM "Sticker" ORDER BY RANDOM() LIMIT ${take}`,
      );
      const ids = rows.map((r) => r.id);
      return fetchByIds(ids, include);
    }

    // Large dataset: sample distinct random offsets, fetch one row each.
    const offsets = new Set();
    while (offsets.size < take) {
      offsets.add(Math.floor(Math.random() * total));
    }

    const ids = [];
    for (const offset of offsets) {
      const row = await prisma.sticker.findFirst({
        skip: offset,
        take: 1,
        orderBy: { id: 'asc' },
        select: { id: true },
      });
      if (row) ids.push(row.id);
    }

    return fetchByIds(ids, include);
  } catch (err) {
    console.warn('[random] optimized strategy failed, falling back to safe query:', err?.message);
    const rows = await prisma.sticker.findMany({
      take,
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    });
    const ids = rows.map((r) => r.id);
    return fetchByIds(ids, include);
  }
}

async function fetchByIds(ids, include) {
  if (ids.length === 0) return [];
  const rows = await prisma.sticker.findMany({
    where: { id: { in: ids } },
    include,
  });
  // Preserve random ordering of the sampled ids.
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.map((id) => byId.get(id)).filter(Boolean);
}
