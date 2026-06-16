<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useAuth } from '../composables/useAuth';
import { useStickers } from '../composables/useStickers';
import StickerCard from './StickerCard.vue';

const emit = defineEmits(['select']);

const { isLoggedIn } = useAuth();
const {
  state,
  loadFeed,
  loadMostLoved,
  loadMyLikes,
  loadMyStickers,
  searchStickers,
  upvoteSticker,
  hasMore
} = useStickers();

const searchQuery = ref('');
const searchLoading = ref(false);
const activeTab = ref('newest');

const tabs = [
  { id: 'newest', label: 'sections.newest' },
  { id: 'mostLoved', label: 'sections.mostLoved' },
  { id: 'iLike', label: 'sections.iLike' },
  { id: 'myStickers', label: 'sections.myStickers' }
];

const stickers = computed(() => state.feed);
const loading = computed(() => state.loadingFeed);
const mostLoved = computed(() => state.mostLoved);
const mostLovedLoading = computed(() => state.loadingMostLoved);
const myLikes = computed(() => state.myLikes);
const myLikesLoading = computed(() => state.loadingMyLikes);
const myStickers = computed(() => state.myStickers);
const myStickersLoading = computed(() => state.loadingMyStickers);
const searchResults = computed(() => state.searchResults);

let searchTimeout = null;

const handleSearch = () => {
  if (searchTimeout) clearTimeout(searchTimeout);

  if (!searchQuery.value.trim()) {
    state.searchResults = [];
    return;
  }

  searchLoading.value = true;
  searchTimeout = setTimeout(async () => {
    await searchStickers(searchQuery.value);
    searchLoading.value = false;
  }, 300);
};

const handleSelect = (id) => {
  emit('select', id);
};

const handleUpvote = async (id) => {
  await upvoteSticker(id);
};

const handleComment = (id) => {
  emit('select', id);
};

let scrollHandler = null;

onMounted(() => {
  loadFeed();
  loadMostLoved();

  if (isLoggedIn.value) {
    loadMyLikes();
    loadMyStickers();
  }

  scrollHandler = () => {
    if (activeTab.value !== 'newest') return;

    const scrollY = window.scrollY;
    const windowHeight = window.innerHeight;
    const documentHeight = document.documentElement.scrollHeight;

    if (scrollY + windowHeight >= documentHeight - 500 && !loading.value && hasMore()) {
      loadFeed();
    }
  };

  window.addEventListener('scroll', scrollHandler);
});

onUnmounted(() => {
  if (scrollHandler) {
    window.removeEventListener('scroll', scrollHandler);
  }
  if (searchTimeout) {
    clearTimeout(searchTimeout);
  }
});
</script>

<style scoped>
.sticker-feed {
  padding: 1rem;
}

.search-container {
  position: relative;
  margin-bottom: 1.5rem;
}

.search-input {
  width: 100%;
  padding: 0.75rem 1rem;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 8px;
  color: var(--text-primary);
  font-size: 1rem;
}

.search-input:focus {
  outline: none;
  border-color: var(--accent);
}

.search-loading {
  position: absolute;
  right: 1rem;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-secondary);
  font-size: 0.875rem;
}

.search-results h2 {
  margin-bottom: 1rem;
  color: var(--text-primary);
}

.tabs-container {
  margin-top: 1rem;
}

.tabs {
  display: flex;
  gap: 0.5rem;
  margin-bottom: 1.5rem;
  border-bottom: 2px solid var(--border);
  overflow-x: auto;
}

.tab {
  padding: 0.75rem 1.5rem;
  background: none;
  border: none;
  border-bottom: 3px solid transparent;
  color: var(--text-secondary);
  font-size: 1rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
}

.tab:hover {
  color: var(--text-primary);
}

.tab.active {
  color: var(--accent);
  border-bottom-color: var(--accent);
}

.tab-content {
  min-height: 200px;
}

.masonry-grid {
  column-count: 4;
  column-gap: 1rem;
}

@media (max-width: 1200px) {
  .masonry-grid {
    column-count: 3;
  }
}

@media (max-width: 768px) {
  .masonry-grid {
    column-count: 2;
  }
}

@media (max-width: 480px) {
  .masonry-grid {
    column-count: 1;
  }
}

.loading,
.empty,
.login-required {
  text-align: center;
  padding: 2rem;
  color: var(--text-secondary);
  font-size: 1rem;
}
</style>

<template>
  <div class="sticker-feed">
    <!-- Search Bar -->
    <div class="search-container">
      <input
        v-model="searchQuery"
        @input="handleSearch"
        type="text"
        placeholder="Search stickers..."
        class="search-input"
      />
      <div v-if="searchLoading" class="search-loading">
        {{ $t('common.loading') }}
      </div>
    </div>

    <!-- Search Results -->
    <div v-if="searchResults.length > 0" class="search-results">
      <h2>{{ $t('feed.searchResults') }}</h2>
      <div class="masonry-grid">
        <StickerCard
          v-for="sticker in searchResults"
          :key="sticker.id"
          :sticker="sticker"
          @select="handleSelect"
          @upvote="handleUpvote"
          @comment="handleComment"
        />
      </div>
    </div>

    <!-- Tabs -->
    <div class="tabs-container">
      <div class="tabs">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          @click="activeTab = tab.id"
          :class="['tab', { active: activeTab === tab.id }]"
        >
          {{ $t(tab.label) }}
        </button>
      </div>
    </div>

    <!-- Tab Contents -->
    <!-- Newest Tab -->
    <div v-if="activeTab === 'newest'" class="tab-content">
      <div v-if="loading" class="loading">
        {{ $t('common.loading') }}
      </div>
      <div v-else-if="stickers.length === 0" class="empty">
        {{ $t('feed.noStickers') }}
      </div>
      <div v-else class="masonry-grid">
        <StickerCard
          v-for="sticker in stickers"
          :key="sticker.id"
          :sticker="sticker"
          @select="handleSelect"
          @upvote="handleUpvote"
          @comment="handleComment"
        />
      </div>
    </div>

    <!-- Most Loved Tab -->
    <div v-if="activeTab === 'mostLoved'" class="tab-content">
      <div v-if="mostLovedLoading" class="loading">
        {{ $t('common.loading') }}
      </div>
      <div v-else-if="mostLoved.length === 0" class="empty">
        {{ $t('feed.noMostLoved') }}
      </div>
      <div v-else class="masonry-grid">
        <StickerCard
          v-for="sticker in mostLoved"
          :key="sticker.id"
          :sticker="sticker"
          @select="handleSelect"
          @upvote="handleUpvote"
          @comment="handleComment"
        />
      </div>
    </div>

    <!-- I Like Tab -->
    <div v-if="activeTab === 'iLike'" class="tab-content">
      <div v-if="!isLoggedIn" class="login-required">
        {{ $t('card.loginToUpvote') }}
      </div>
      <template v-else>
        <div class="masonry-grid">
          <StickerCard
            v-for="sticker in myLikes"
            :key="sticker.id"
            :sticker="sticker"
            @select="handleSelect"
            @upvote="handleUpvote"
            @comment="handleComment"
          />
        </div>
        <div v-if="!myLikesLoading && myLikes.length === 0" class="empty">
          {{ $t('feed.noMyLikes') }}
        </div>
      </template>
    </div>

    <!-- My Stickers Tab -->
    <div v-if="activeTab === 'myStickers'" class="tab-content">
      <div v-if="!isLoggedIn" class="login-required">
        {{ $t('card.loginToUpvote') }}
      </div>
      <template v-else>
        <div class="masonry-grid">
          <StickerCard
            v-for="sticker in myStickers"
            :key="sticker.id"
            :sticker="sticker"
            @select="handleSelect"
            @upvote="handleUpvote"
            @comment="handleComment"
          />
        </div>
        <div v-if="!myStickersLoading && myStickers.length === 0" class="empty">
          {{ $t('feed.noMyStickers') }}
        </div>
      </template>
    </div>
  </div>
</template>
