<script setup>
import { useAuth } from '../composables/useAuth';

const props = defineProps({
  sticker: {
    type: Object,
    required: true
  }
});

const emit = defineEmits(['select', 'upvote', 'comment']);

const { isLoggedIn } = useAuth();

const handleUpvote = () => {
  if (!isLoggedIn.value) {
    alert('Bitte logge dich ein um zu voten!');
    return;
  }
  emit('upvote', props.sticker.id);
};
</script>

<template>
  <div class="sticker-card" @click="$emit('select', sticker.id)">
    <div class="image-container">
      <img :src="sticker.thumbnailUrl || sticker.url" :alt="sticker.title" />
    </div>
    <div class="card-content">
      <h3 class="title">{{ sticker.title }}</h3>
      <div class="meta">
        <span class="fanclub" v-if="sticker.fanclub">{{ sticker.fanclub }}</span>
        <span class="uploader">{{ sticker.uploader?.username || 'Anonymous' }}</span>
      </div>
      <div class="actions">
        <button class="upvote-btn" @click.stop="handleUpvote">
          <span class="heart">♥</span>
          <span class="count">{{ sticker.upvotes || 0 }}</span>
        </button>
        <button class="comment-btn" @click.stop="$emit('comment', sticker.id)">
          💬 {{ sticker.comments?.length || 0 }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.sticker-card {
  break-inside: avoid;
  margin-bottom: 1rem;
  background: var(--bg-card);
  border-radius: 8px;
  overflow: hidden;
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
}

.sticker-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 16px rgba(0, 0, 0, 0.3);
}

.image-container {
  width: 100%;
  aspect-ratio: 1;
  overflow: hidden;
  background: var(--bg-secondary);
}

.image-container img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.3s;
}

.sticker-card:hover .image-container img {
  transform: scale(1.05);
}

.card-content {
  padding: 0.75rem;
}

.title {
  margin: 0 0 0.5rem 0;
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.meta {
  display: flex;
  justify-content: space-between;
  font-size: 0.75rem;
  color: var(--text-secondary);
  margin-bottom: 0.5rem;
}

.fanclub {
  color: var(--accent);
}

.actions {
  display: flex;
  gap: 0.5rem;
}

.upvote-btn,
.comment-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
  padding: 0.4rem;
  background: var(--bg-secondary);
  border: none;
  border-radius: 4px;
  color: var(--text-primary);
  font-size: 0.85rem;
  cursor: pointer;
  transition: background 0.2s;
}

.upvote-btn:hover,
.comment-btn:hover {
  background: var(--bg-hover);
}

.heart {
  color: var(--accent);
}
</style>
