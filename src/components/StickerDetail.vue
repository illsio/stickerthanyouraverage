<script setup>
import { onMounted, watch } from 'vue';
import { useStickers } from '../composables/useStickers.js';
import { useAuth } from '../composables/useAuth.js';
import StickerCard from './StickerCard.vue';

const props = defineProps({
  stickerId: { type: String, required: true },
});

const emit = defineEmits(['close']);

const { state, loadStickerDetail, clearStickerDetail } = useStickers();
const { isLoggedIn } = useAuth();

onMounted(() => {
  loadStickerDetail(props.stickerId);
});

watch(() => props.stickerId, (newId) => {
  if (newId) loadStickerDetail(newId);
});

function close() {
  clearStickerDetail();
  emit('close');
}
</script>

<template>
  <div class="detail-overlay" @click.self="close">
    <div class="detail-content">
      <button class="close-btn" @click="close">✕</button>

      <div v-if="state.loadingDetail" class="loading">Lade Sticker…</div>

      <template v-else-if="state.currentSticker">
        <div class="detail-image">
          <img :src="state.currentSticker.url" :alt="state.currentSticker.title || state.currentSticker.filename" />
        </div>

        <div class="detail-meta">
          <h2 v-if="state.currentSticker.title">{{ state.currentSticker.title }}</h2>
          <p class="filename">{{ state.currentSticker.filename }}</p>

          <div v-if="state.currentSticker.tags?.length" class="tags">
            <span v-for="t in state.currentSticker.tags" :key="t" class="tag">#{{ t }}</span>
          </div>

          <div class="info">
            <span v-if="state.currentSticker.fanclub">Fanclub: {{ state.currentSticker.fanclub }}</span>
            <span>Uploader: {{ state.currentSticker.uploader?.username || 'anonym' }}</span>
            <span>Hochgeladen: {{ new Date(state.currentSticker.createdAt).toLocaleDateString('de-DE') }}</span>
          </div>

          <div class="stats">
            <span>♥ {{ state.currentSticker.upvotes ?? 0 }}</span>
            <span>💬 {{ state.currentSticker.comments ?? 0 }}</span>
          </div>

          <div v-if="state.currentSticker.commentList?.length" class="comments">
            <h3>Kommentare</h3>
            <div v-for="c in state.currentSticker.commentList" :key="c.id" class="comment">
              <strong>{{ c.user?.username || 'anonym' }}</strong>
              <p>{{ c.body }}</p>
              <small>{{ new Date(c.createdAt).toLocaleDateString('de-DE') }}</small>
            </div>
          </div>
        </div>
      </template>

      <div v-else class="error">Sticker nicht gefunden</div>
    </div>
  </div>
</template>

<style scoped>
.detail-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.92);
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2rem;
  overflow-y: auto;
}

.detail-content {
  background: var(--bg-card);
  border-radius: 12px;
  max-width: 900px;
  width: 100%;
  max-height: 90vh;
  overflow-y: auto;
  position: relative;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
}

.close-btn {
  position: absolute;
  top: 1rem;
  right: 1rem;
  background: rgba(0, 0, 0, 0.5);
  border: none;
  color: white;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  font-size: 1.5rem;
  cursor: pointer;
  z-index: 10;
  transition: background 0.2s;
}
.close-btn:hover {
  background: rgba(0, 0, 0, 0.8);
}

.loading,
.error {
  padding: 4rem 2rem;
  text-align: center;
  color: var(--text-dim);
  font-size: 1.1rem;
}

.detail-image {
  width: 100%;
  background: #0a0a0a;
  display: flex;
  align-items: center;
  justify-content: center;
}
.detail-image img {
  max-width: 100%;
  max-height: 60vh;
  object-fit: contain;
  display: block;
}

.detail-meta {
  padding: 2rem;
}

.detail-meta h2 {
  margin: 0 0 0.5rem;
  font-size: 1.8rem;
}

.filename {
  color: var(--text-dim);
  font-size: 0.9rem;
  margin: 0 0 1rem;
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 1rem;
}
.tag {
  font-size: 0.85rem;
  color: var(--copper);
  background: rgba(201, 122, 74, 0.15);
  padding: 0.3rem 0.7rem;
  border-radius: 6px;
}

.info {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  font-size: 0.9rem;
  color: var(--text-dim);
  margin-bottom: 1rem;
}

.stats {
  display: flex;
  gap: 1.5rem;
  font-size: 1.1rem;
  margin-bottom: 1.5rem;
  padding: 1rem;
  background: rgba(0, 0, 0, 0.3);
  border-radius: 8px;
}

.comments {
  margin-top: 2rem;
  padding-top: 2rem;
  border-top: 1px solid var(--border);
}
.comments h3 {
  margin: 0 0 1rem;
  font-size: 1.2rem;
}

.comment {
  background: rgba(0, 0, 0, 0.2);
  padding: 1rem;
  border-radius: 8px;
  margin-bottom: 0.8rem;
}
.comment strong {
  color: var(--copper);
  font-size: 0.9rem;
}
.comment p {
  margin: 0.5rem 0;
  line-height: 1.5;
}
.comment small {
  color: var(--text-dim);
  font-size: 0.8rem;
}
</style>

