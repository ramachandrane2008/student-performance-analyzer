export type ThemeId = 'pastel' | 'daylight' | 'stationery' | 'night';

export interface ThemeOption {
  id: ThemeId;
  name: string;
  tagline: string;
  isDark: boolean;
  swatches: [string, string, string];
}

export const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'pastel',
    name: 'Cozy Pastel',
    tagline: 'Soft cream, lavender & sage focus',
    isDark: false,
    swatches: ['#fbf8f4', '#6366f1', '#0d9488'],
  },
  {
    id: 'daylight',
    name: 'Daylight Crisp',
    tagline: 'Clean alabaster & cobalt clarity',
    isDark: false,
    swatches: ['#f8fafc', '#1d4ed8', '#0f766e'],
  },
  {
    id: 'stationery',
    name: 'Warm Stationery',
    tagline: 'Sand notebook & forest ink',
    isDark: false,
    swatches: ['#f7f2e7', '#0f766e', '#b45309'],
  },
  {
    id: 'night',
    name: 'Study Night',
    tagline: 'Low-glare dark mode for evening revision',
    isDark: true,
    swatches: ['#0b1120', '#818cf8', '#2dd4bf'],
  },
];

const THEME_STORAGE_KEY = 'spa_ui_theme_v1';

export function loadSavedTheme(): ThemeId {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (
      raw === 'pastel' ||
      raw === 'daylight' ||
      raw === 'stationery' ||
      raw === 'night'
    ) {
      return raw;
    }
  } catch {
    // Ignore storage read failure
  }
  return 'pastel';
}

export function saveThemePreference(theme: ThemeId): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage write failure
  }
}

export function applyThemeToDocument(theme: ThemeId): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  if (theme === 'night') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}
