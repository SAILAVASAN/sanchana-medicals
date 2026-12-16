import { create } from 'zustand';

export const useThemeStore = create((set) => ({
  mode: localStorage.getItem('medishop_theme') || 'light',
  toggleMode: () =>
    set((state) => {
      const next = state.mode === 'light' ? 'dark' : 'light';
      localStorage.setItem('medishop_theme', next);
      return { mode: next };
    }),
}));
