<script setup>
import { computed, ref, onMounted, onUnmounted } from 'vue';

const props = defineProps({
  stickers: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
});

const emit = defineEmits(['select']);

const isMobile = ref(false);

function checkMobile() {
  isMobile.value = window.innerWidth <= 640;
}

onMounted(() => {
  checkMobile();
  window.addEventListener('resize', checkMobile);
});
onUnmounted(() => {
  window.removeEventListener('resize', checkMobile);
});

function hashSeed(id, salt) {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) {
    h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

/**
 * Desktop: grid-based placement — stickers are distributed across a grid
 * with slight random jitter inside each cell. This gives a dense collage
 * feel while keeping overlap to a minimum (only at cell edges).
 *
 * Mobile: keep the original free-random placement.
 */
const placed = computed(() => {
  const stickers = props.stickers;
  if (!stickers.length) return [];

  if (isMobile.value) {
    return stickers.map((s, i) => {
      const top = 4 + hashSeed(s.id, 1) * 80;
      const left = 2 + hashSeed(s.id, 2) * 86;
      const rotate = (hashSeed(s.id, 3) - 0.5) * 36;
      const size = 100 + hashSeed(s.id, 4) * 100;
      const z = Math.floor(hashSeed(s.id, 5) * 100) + i;
      return {
        ...s,
        style: {
          top: `${top}%`,
          left: `${left}%`,
          width: `${size}px`,
          transform: `translate(-50%, -50%) rotate(${rotate}deg)`,
          zIndex: z,
        },
      };
    });
  }

  // Desktop grid placement
  const count = stickers.length;
  // Choose grid dimensions to roughly fill 16:9 / widescreen
  const cols = Math.ceil(Math.sqrt(count * 1.6));
  const rows = Math.ceil(count / cols);
  const cellW = 100 / cols; // percent width per cell
  const cellH = 100 / rows; // percent height per cell

  // Shuffle stickers into cells using a seeded shuffle
  const shuffled = stickers.map((s, i) => ({ s, i }));
  // Fisher-Yates with deterministic seed
  for (let k = shuffled.length - 1; k > 0; k--) {
    const j = Math.floor(hashSeed(shuffled[k].s.id, 99) * (k + 1));
    [shuffled[k], shuffled[j]] = [shuffled[j], shuffled[k]];
  }

  return shuffled.map(({ s }, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);

    // Center of the cell
    const cx = (col + 0.5) * cellW;
    const cy = (row + 0.5) * cellH;

    // Jitter: up to ±30% of cell size — enough for organic feel,
    // but stickers stay mostly in their cell
    const jitterX = (hashSeed(s.id, 10) - 0.5) * cellW * 0.55;
    const jitterY = (hashSeed(s.id, 11) - 0.5) * cellH * 0.55;

    const left = cx + jitterX;
    const top = cy + jitterY;

    const rotate = (hashSeed(s.id, 13) - 0.5) * 24;
    const z = Math.floor(hashSeed(s.id, 14) * 50) + idx;

    return {
      ...s,
      style: {
        top: `${top}%`,
        left: `${left}%`,
        width: `22.70288vmin`,
        transform: `translate(-50%, -50%) rotate(${rotate}deg)`,
        zIndex: z,
      },
    };
  });
});

function selectSticker(sticker) {
  emit('select', sticker.id);
}
</script>

<template>
  <section class="wall">
    <div v-if="loading && stickers.length === 0" class="wall-loading">Lade Wand…</div>
    <div
      v-for="s in placed"
      :key="s.id"
      class="wall-sticker"
      :style="s.style"
      :title="s.title || s.filename"
      @click="selectSticker(s)"
    >
      <img :src="s.thumbnailUrl || s.url" :alt="s.title || s.filename" loading="lazy" />
    </div>
    <div class="wall-fade"></div>
  </section>
</template>

<style scoped>
.wall {
  position: relative;
  width: 100%;
  height: 100vh;
  overflow: hidden;
  background:
    radial-gradient(circle at 30% 20%, #2a1c14 0%, transparent 60%),
    radial-gradient(circle at 80% 70%, #241610 0%, transparent 55%),
    var(--bg);
}

.wall-loading {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: var(--text-dim);
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.wall-sticker {
  position: absolute;
  filter: drop-shadow(0 10px 18px var(--shadow));
  transition: transform 0.25s ease;
  cursor: pointer;
}

.wall-sticker:hover {
  transform: translate(-50%, -50%) scale(1.06) rotate(0deg) !important;
  z-index: 999 !important;
}

.wall-sticker img {
  display: block;
  width: 100%;
  height: auto;
  border-radius: 6px;
  border: 2px solid rgba(255, 255, 255, 0.06);
}

.wall-fade {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 160px;
  pointer-events: none;
  background: linear-gradient(to bottom, transparent, var(--bg));
}
</style>
