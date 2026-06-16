import { reactive, computed } from 'vue';
import { api, getToken, setToken } from '../api/client.js';

const state = reactive({
  user: null,
  loading: false,
  error: null,
});

async function refresh() {
  if (!getToken()) {
    state.user = null;
    return;
  }
  try {
    const { user } = await api.me();
    state.user = user;
  } catch {
    setToken(null);
    state.user = null;
  }
}

async function login(username, password) {
  state.loading = true;
  state.error = null;
  try {
    const { token, user } = await api.login({ username, password });
    setToken(token);
    state.user = user;
  } catch (err) {
    state.error = err.message;
    throw err;
  } finally {
    state.loading = false;
  }
}

async function register(username, email, password) {
  state.loading = true;
  state.error = null;
  try {
    const { token, user } = await api.register({ username, email, password });
    setToken(token);
    state.user = user;
  } catch (err) {
    state.error = err.message;
    throw err;
  } finally {
    state.loading = false;
  }
}

function logout() {
  setToken(null);
  state.user = null;
}

export function useAuth() {
  return {
    state,
    isLoggedIn: computed(() => !!state.user),
    login,
    register,
    logout,
    refresh,
  };
}
