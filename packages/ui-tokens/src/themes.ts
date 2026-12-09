export interface Palette {
  surface: string;
  surfaceRaised: string;
  onSurface: string;
  onSurfaceMuted: string;
  border: string;
  accent: string;
  onAccent: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
  focusRing: string;
}

export const THEME_IDS = [
  'light',
  'dark',
  'protanopia',
  'deuteranopia',
  'tritanopia',
  'high-contrast',
] as const;
export type ThemeId = (typeof THEME_IDS)[number];

/** Root font-size percentages; all type and spacing use rem so the whole UI scales with them. */
export const FONT_SCALES = {
  small: 87.5,
  default: 100,
  large: 125,
  xlarge: 150,
} as const;
export type FontScale = keyof typeof FONT_SCALES;

const light: Palette = {
  surface: '#eef3f1',
  surfaceRaised: '#ffffff',
  onSurface: '#0e2428',
  onSurfaceMuted: '#476067',
  border: '#6f8a8e',
  accent: '#006b6b',
  onAccent: '#ffffff',
  success: '#17703a',
  warning: '#a84e08',
  danger: '#b3261e',
  info: '#1d4ed8',
  focusRing: '#1d4ed8',
};

const dark: Palette = {
  surface: '#09191e',
  surfaceRaised: '#12272e',
  onSurface: '#e6f0ee',
  onSurfaceMuted: '#9db6b6',
  border: '#6c8a8c',
  accent: '#4fd0be',
  onAccent: '#03211f',
  success: '#5bdc8a',
  warning: '#f2b84b',
  danger: '#ff8a80',
  info: '#8fb8ff',
  focusRing: '#f2b84b',
};

// Okabe-Ito derived; success and danger also differ in lightness, and the UI pairs color with icons and text.
const redGreenSafe: Palette = {
  ...light,
  accent: '#0072b2',
  success: '#00503c',
  warning: '#8a6100',
  danger: '#ba4d00',
  info: '#0072b2',
  focusRing: '#18181b',
};

const tritanSafe: Palette = {
  ...light,
  accent: '#c2185b',
  success: '#14532d',
  warning: '#9a5b00',
  danger: '#c0392b',
  info: '#5e35b1',
  focusRing: '#18181b',
};

const highContrast: Palette = {
  surface: '#000000',
  surfaceRaised: '#111111',
  onSurface: '#ffffff',
  onSurfaceMuted: '#e0e0e0',
  border: '#ffffff',
  accent: '#ffe600',
  onAccent: '#000000',
  success: '#5cff9d',
  warning: '#ffd400',
  danger: '#ff7b72',
  info: '#7dd3fc',
  focusRing: '#ffe600',
};

export const THEMES: Record<ThemeId, Palette> = {
  light,
  dark,
  protanopia: redGreenSafe,
  deuteranopia: redGreenSafe,
  tritanopia: tritanSafe,
  'high-contrast': highContrast,
};
