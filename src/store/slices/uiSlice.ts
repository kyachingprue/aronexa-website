import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export type ThemeMode = 'light' | 'dark' | 'system';
export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'SGD' | 'JPY' | 'CHF';
export type LanguageCode = 'en' | 'fr' | 'de' | 'ja';
export type DashboardLayoutMode = 'contained' | 'fluid';

interface UiState {
  theme: ThemeMode;
  currency: CurrencyCode;
  language: LanguageCode;
  sidebarCollapsed: boolean;
  dashboardLayout: DashboardLayoutMode;
  soundEnabled: boolean;
}

const getInitialTheme = (): ThemeMode => {
  if (typeof window === 'undefined') return 'light';
  const saved = window.localStorage.getItem('aeronexa_theme');
  if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
  return 'light';
};

const getInitialLayout = (): DashboardLayoutMode => {
  if (typeof window === 'undefined') return 'contained';
  const saved = window.localStorage.getItem('aeronexa_dashboard_layout');
  if (saved === 'contained' || saved === 'fluid') return saved;
  return 'contained';
};

const getInitialSound = (): boolean => {
  if (typeof window === 'undefined') return true;
  const saved = window.localStorage.getItem('aeronexa_sound');
  if (saved === 'false') return false;
  return true;
};

const initialState: UiState = {
  theme: getInitialTheme(),
  currency: 'USD',
  language: 'en',
  sidebarCollapsed: false,
  dashboardLayout: getInitialLayout(),
  soundEnabled: getInitialSound(),
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    setThemeMode(state, action: PayloadAction<ThemeMode>) {
      state.theme = action.payload;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('aeronexa_theme', action.payload);
      }
    },
    setCurrency(state, action: PayloadAction<CurrencyCode>) {
      state.currency = action.payload;
    },
    setLanguage(state, action: PayloadAction<LanguageCode>) {
      state.language = action.payload;
    },
    toggleSidebar(state) {
      state.sidebarCollapsed = !state.sidebarCollapsed;
    },
    setDashboardLayout(state, action: PayloadAction<DashboardLayoutMode>) {
      state.dashboardLayout = action.payload;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('aeronexa_dashboard_layout', action.payload);
      }
    },
    toggleDashboardLayout(state) {
      const next = state.dashboardLayout === 'contained' ? 'fluid' : 'contained';
      state.dashboardLayout = next;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('aeronexa_dashboard_layout', next);
      }
    },
    setSoundEnabled(state, action: PayloadAction<boolean>) {
      state.soundEnabled = action.payload;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('aeronexa_sound', String(action.payload));
      }
    },
    toggleSoundEnabled(state) {
      const next = !state.soundEnabled;
      state.soundEnabled = next;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('aeronexa_sound', String(next));
      }
    },
  },
});

export const {
  setThemeMode,
  setCurrency,
  setLanguage,
  toggleSidebar,
  setDashboardLayout,
  toggleDashboardLayout,
  setSoundEnabled,
  toggleSoundEnabled,
} = uiSlice.actions;
export default uiSlice.reducer;
