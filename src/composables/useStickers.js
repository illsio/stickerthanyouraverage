import { reactive } from 'vue';
import { api } from '../api/client.js';

const FEED_LIMIT = 40;
const WALL_MIN = 20;
const WALL_MAX = 100;

const state = reactive({
  wall: [],
  feed: [],
  mostLoved: [],
  myLikes: [],
  myStickers: [],
  searchResults: [],
  currentSticker: null,
  total: 0,
  offset: 0,
  loadingWall: false,
  loadingFeed: false,
  loadingMostLoved: false,
  loadingMyLikes: false,
  loadingMyStickers: false,
  loadingSearch: false,
  loadingDetail: false,
  error: null,
});

function clampWallCount(count = 30) {
  return Math.min(Math.max(parseInt(count, 10) || 30, WALL_MIN), WALL_MAX);
}

async function loadWall(count = 30) {
  state.loadingWall = true;
  try {
    const { items } = await api.randomStickers(clampWallCount(count));
    state.wall = items;
  } catch (err) {
    state.error = err.message;
  } finally {
    state.loadingWall = false;
  }
}

async function loadFeed({ reset = false } = {}) {
  if (reset) {
    state.feed = [];
    state.offset = 0;
    state.total = 0;
  }
  state.loadingFeed = true;
  try {
    const { items, total } = await api.listStickers(FEED_LIMIT, state.offset);
    state.feed = reset ? items : [...state.feed, ...items];
    state.total = total;
    state.offset += items.length;
  } catch (err) {
    state.error = err.message;
  } finally {
    state.loadingFeed = false;
  }
}

async function loadMostLoved() {
  state.loadingMostLoved = true;
  try {
    const { items } = await api.mostLoved(FEED_LIMIT);
    state.mostLoved = items;
  } catch (err) {
    state.error = err.message;
  } finally {
    state.loadingMostLoved = false;
  }
}

async function loadMyLikes() {
  state.loadingMyLikes = true;
  try {
    const { items } = await api.myLikes(FEED_LIMIT);
    state.myLikes = items;
  } catch (err) {
    state.error = err.message;
  } finally {
    state.loadingMyLikes = false;
  }
}

async function loadMyStickers() {
  state.loadingMyStickers = true;
  try {
    const { items } = await api.myStickers(FEED_LIMIT);
    state.myStickers = items;
  } catch (err) {
    state.error = err.message;
  } finally {
    state.loadingMyStickers = false;
  }
}

async function searchStickers(q) {
  if (!q || !q.trim()) {
    state.searchResults = [];
    return;
  }
  state.loadingSearch = true;
  try {
    const { items } = await api.search(q.trim(), FEED_LIMIT);
    state.searchResults = items;
  } catch (err) {
    state.error = err.message;
  } finally {
    state.loadingSearch = false;
  }
}

async function loadStickerDetail(id) {
  state.loadingDetail = true;
  try {
    state.currentSticker = await api.getSticker(id);
  } catch (err) {
    state.error = err.message;
  } finally {
    state.loadingDetail = false;
  }
}

function clearStickerDetail() {
  state.currentSticker = null;
}

function clearSearch() {
  state.searchResults = [];
}

function hasMore() {
  return state.feed.length < state.total;
}

async function upvote(id) {
  const result = await api.upvote(id);
  applyUpvote(id, result.upvotes);
  return result;
}

// Alias for compatibility
const upvoteSticker = upvote;

function applyUpvote(id, upvotes) {
  for (const list of [state.wall, state.feed, state.mostLoved, state.myLikes, state.myStickers]) {
    const s = list.find((x) => x.id === id);
    if (s) s.upvotes = upvotes;
  }
}

async function addComment(id, body) {
  const comment = await api.comment(id, body);
  for (const list of [state.wall, state.feed, state.mostLoved, state.myLikes, state.myStickers]) {
    const s = list.find((x) => x.id === id);
    if (s) s.comments = (s.comments ?? 0) + 1;
  }
  return comment;
}

async function refreshAll() {
  await Promise.all([loadWall(), loadFeed({ reset: true })]);
}

export function useStickers() {
  return {
    state,
    loadWall,
    loadFeed,
    loadMostLoved,
    loadMyLikes,
    loadMyStickers,
    searchStickers,
    loadStickerDetail,
    clearStickerDetail,
    clearSearch,
    hasMore,
    upvote,
    upvoteSticker,
    addComment,
    refreshAll,
  };
}
