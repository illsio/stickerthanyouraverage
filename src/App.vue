<script setup>
import { ref, onMounted, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import StickerWall from './components/StickerWall.vue';
import LoginPanel from './components/LoginPanel.vue';
import StickerFeed from './components/StickerFeed.vue';
import StickerDetail from './components/StickerDetail.vue';
import UploadButton from './components/UploadButton.vue';
import { useAuth } from './composables/useAuth.js';
import { useStickers } from './composables/useStickers.js';

const { t, locale } = useI18n();
const { refresh, isLoggedIn } = useAuth();
const { state, loadWall, loadFeed, loadMostLoved, loadMyLikes, loadMyStickers } = useStickers();

const selectedStickerId = ref(null);

onMounted(async () => {
  await refresh();
  // Re-randomizes the wall on every reload.
  loadWall(100);
  loadFeed({ reset: true });
  loadMostLoved();
  if (isLoggedIn.value) {
    loadMyLikes();
    loadMyStickers();
  }
});

watch(isLoggedIn, (loggedIn) => {
  if (loggedIn) {
    loadMyLikes();
    loadMyStickers();
  }
});

function onSelectSticker(id) {
  selectedStickerId.value = id;
}

function onCloseDetail() {
  selectedStickerId.value = null;
}

function toggleLanguage() {
  const newLocale = locale.value === 'de' ? 'en' : 'de';
  locale.value = newLocale;
  localStorage.setItem('locale', newLocale);
}
</script>

<template>
  <div class="app">
    <header class="topbar">
      <div class="brand">{{ t('app.title') }}</div>
      <div class="topbar-right">
        <button class="lang-toggle" @click="toggleLanguage">
          {{ locale === 'de' ? '🇬🇧 EN' : '🇩🇪 DE' }}
        </button>
        <UploadButton />
        <span class="counter">{{ t('app.counter', { count: state.total }) }}</span>
      </div>
    </header>

    <main>
      <div class="hero">
        <StickerWall :stickers="state.wall" :loading="state.loadingWall" @select="onSelectSticker" />
        <div class="login-slot">
          <LoginPanel />
        </div>
      </div>

      <StickerFeed @select="onSelectSticker" />
    </main>

    <StickerDetail
      v-if="selectedStickerId"
      :sticker-id="selectedStickerId"
      @close="onCloseDetail"
    />
  </div>
</template>

<style scoped>
.topbar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 500;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.7rem 1.4rem;
  background: linear-gradient(to bottom, rgba(21, 16, 13, 0.92), transparent);
}
.brand {
  font-weight: 800;
  letter-spacing: 0.12em;
  font-size: 1.05rem;
}
.topbar-right {
  display: flex;
  align-items: center;
  gap: 1rem;
}
.lang-toggle {
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 6px;
  padding: 0.4rem 0.8rem;
  color: var(--text-primary);
  cursor: pointer;
  font-size: 0.9rem;
  transition: all 0.2s;
}
.lang-toggle:hover {
  background: rgba(255, 255, 255, 0.15);
  border-color: rgba(255, 255, 255, 0.3);
}
.counter {
  color: var(--text-dim);
  font-size: 0.85rem;
}

.hero {
  position: relative;
}
.login-slot {
  position: absolute;
  top: 50%;
  right: 2.5rem;
  transform: translateY(-50%);
  z-index: 400;
}

@media (max-width: 640px) {
  .login-slot {
    right: 1rem;
    top: auto;
    bottom: 11rem;
    transform: none;
  }
}
</style>
