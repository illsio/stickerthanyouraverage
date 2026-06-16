<script setup>
import { ref } from 'vue';
import { useAuth } from '../composables/useAuth.js';

const { state, isLoggedIn, login, register, logout } = useAuth();

const mode = ref('login'); // 'login' | 'register'
const username = ref('');
const email = ref('');
const password = ref('');
const localError = ref(null);

async function submit() {
  localError.value = null;
  try {
    if (mode.value === 'login') {
      await login(username.value, password.value);
    } else {
      await register(username.value, email.value, password.value);
    }
    password.value = '';
  } catch (err) {
    localError.value = err.message;
  }
}
</script>

<template>
  <aside class="login-card">
    <template v-if="isLoggedIn">
      <h2>Eingeloggt</h2>
      <p class="who">
        als <strong>{{ state.user.username }}</strong>
        <span class="role">{{ state.user.role }}</span>
      </p>
      <button class="btn primary" @click="logout">Logout</button>
    </template>

    <template v-else>
      <div class="tabs">
        <button :class="{ active: mode === 'login' }" @click="mode = 'login'">Login</button>
        <button :class="{ active: mode === 'register' }" @click="mode = 'register'">
          Registrieren
        </button>
      </div>

      <form @submit.prevent="submit">
        <input v-model="username" type="text" placeholder="Username" autocomplete="username" />
        <input
          v-if="mode === 'register'"
          v-model="email"
          type="email"
          placeholder="E-Mail"
          autocomplete="email"
        />
        <input
          v-model="password"
          type="password"
          placeholder="Passwort"
          autocomplete="current-password"
        />
        <button class="btn primary" type="submit" :disabled="state.loading">
          {{ state.loading ? '…' : mode === 'login' ? 'Einloggen' : 'Account erstellen' }}
        </button>
      </form>

      <p v-if="localError" class="error">{{ localError }}</p>
      <p class="hint">Test-Login: <code>testuser / test1234</code></p>
    </template>
  </aside>
</template>

<style scoped>
.login-card {
  width: 280px;
  background: rgba(36, 26, 20, 0.92);
  backdrop-filter: blur(6px);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 1.2rem;
  box-shadow: 0 18px 40px var(--shadow);
}

h2 {
  margin: 0 0 0.6rem;
  font-size: 1.1rem;
}

.tabs {
  display: flex;
  gap: 0.4rem;
  margin-bottom: 0.9rem;
}
.tabs button {
  flex: 1;
  background: transparent;
  color: var(--text-dim);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 0.4rem;
  font-size: 0.85rem;
}
.tabs button.active {
  background: var(--rust-deep);
  color: var(--text);
  border-color: var(--rust);
}

form {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

input {
  background: #1b130e;
  border: 1px solid var(--border);
  color: var(--text);
  border-radius: 6px;
  padding: 0.55rem 0.7rem;
  font-size: 0.9rem;
}
input:focus {
  outline: none;
  border-color: var(--copper);
}

.btn {
  border: none;
  border-radius: 6px;
  padding: 0.6rem;
  font-weight: 600;
  font-size: 0.9rem;
}
.btn.primary {
  background: linear-gradient(180deg, var(--red), var(--rust-deep));
  color: #fff;
}
.btn.primary:disabled {
  opacity: 0.6;
  cursor: default;
}

.who {
  margin: 0 0 0.8rem;
  color: var(--text-dim);
}
.role {
  margin-left: 0.4rem;
  font-size: 0.7rem;
  text-transform: uppercase;
  background: var(--rust-deep);
  padding: 0.1rem 0.4rem;
  border-radius: 4px;
}

.error {
  color: var(--red);
  font-size: 0.8rem;
  margin: 0.6rem 0 0;
}
.hint {
  margin: 0.8rem 0 0;
  font-size: 0.72rem;
  color: var(--text-dim);
}
code {
  color: var(--copper);
}
</style>
