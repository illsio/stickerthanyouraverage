<script setup>
import { ref } from 'vue';
import { api } from '../api/client.js';
import { useAuth } from '../composables/useAuth.js';
import { useStickers } from '../composables/useStickers.js';

const { isLoggedIn } = useAuth();
const { refreshAll } = useStickers();

const open = ref(false);
const file = ref(null);
const title = ref('');
const tags = ref('');
const fanclub = ref('');
const busy = ref(false);
const error = ref(null);
const fileInput = ref(null);

function onFile(e) {
  file.value = e.target.files?.[0] ?? null;
}

function reset() {
  file.value = null;
  title.value = '';
  tags.value = '';
  fanclub.value = '';
  error.value = null;
  if (fileInput.value) fileInput.value.value = '';
}

async function submit() {
  error.value = null;
  if (!file.value) {
    error.value = 'Bitte ein Bild auswählen.';
    return;
  }
  busy.value = true;
  try {
    const fd = new FormData();
    fd.append('file', file.value);
    if (title.value) fd.append('title', title.value);
    if (tags.value) fd.append('tags', tags.value);
    if (fanclub.value) fd.append('fanclub', fanclub.value);
    await api.uploadSticker(fd);
    reset();
    open.value = false;
    await refreshAll();
  } catch (err) {
    error.value = err.message;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div v-if="isLoggedIn" class="upload">
    <button class="fab" @click="open = true">+ Sticker hochladen</button>

    <div v-if="open" class="overlay" @click.self="open = false">
      <div class="modal">
        <h3>Sticker hochladen</h3>
        <input ref="fileInput" type="file" accept="image/jpeg,image/png,image/webp" @change="onFile" />
        <input v-model="title" type="text" placeholder="Titel (optional)" />
        <input v-model="tags" type="text" placeholder="Tags, kommagetrennt (optional)" />
        <input v-model="fanclub" type="text" placeholder="Fanclub (optional)" />
        <p v-if="error" class="error">{{ error }}</p>
        <div class="row">
          <button class="ghost" @click="open = false">Abbrechen</button>
          <button class="primary" :disabled="busy" @click="submit">
            {{ busy ? 'Lade hoch…' : 'Hochladen' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.fab {
  background: linear-gradient(180deg, var(--red), var(--rust-deep));
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 0.55rem 1rem;
  font-weight: 600;
}

.overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  display: grid;
  place-items: center;
  z-index: 1000;
}

.modal {
  width: 360px;
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 1.4rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  box-shadow: 0 24px 60px var(--shadow);
}
.modal h3 {
  margin: 0 0 0.3rem;
}
.modal input[type='text'],
.modal input[type='file'] {
  background: #1b130e;
  border: 1px solid var(--border);
  color: var(--text);
  border-radius: 6px;
  padding: 0.5rem 0.65rem;
  font-size: 0.88rem;
}
.modal input:focus {
  outline: none;
  border-color: var(--copper);
}

.row {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: 0.4rem;
}
.ghost {
  background: transparent;
  border: 1px solid var(--border);
  color: var(--text-dim);
  border-radius: 6px;
  padding: 0.5rem 0.9rem;
}
.primary {
  background: var(--rust-deep);
  border: 1px solid var(--rust);
  color: #fff;
  border-radius: 6px;
  padding: 0.5rem 1rem;
  font-weight: 600;
}
.primary:disabled {
  opacity: 0.6;
}
.error {
  color: var(--red);
  font-size: 0.8rem;
  margin: 0;
}
</style>
