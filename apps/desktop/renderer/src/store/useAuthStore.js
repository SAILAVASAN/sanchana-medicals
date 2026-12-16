import { create } from 'zustand';
import api from '../services/api';

const savedUser = (() => {
  try {
    return JSON.parse(localStorage.getItem('medishop_user') || 'null');
  } catch {
    return null;
  }
})();

export const useAuthStore = create((set) => ({
  user: savedUser,
  token: localStorage.getItem('medishop_token'),
  loading: false,
  error: null,

  login: async (username, password) => {
    set({ loading: true, error: null });
    try {
      const { data } = await api.post('/auth/login', { username, password });
      const { token, user } = data.data;
      localStorage.setItem('medishop_token', token);
      localStorage.setItem('medishop_user', JSON.stringify(user));
      set({ user, token, loading: false });
      return true;
    } catch (err) {
      set({
        loading: false,
        error: err.response?.data?.message || 'Login failed',
      });
      return false;
    }
  },

  logout: () => {
    localStorage.removeItem('medishop_token');
    localStorage.removeItem('medishop_user');
    set({ user: null, token: null });
  },
}));
