export type ThemeId = 'sage' | 'rose' | 'blue' | 'brick';
export type ThemeMode = 'light' | 'dark';

export interface ColorPalette {
  text: string;
  tint: string;
  background: string;
  panel: string;
  foreground: string;
  card: string;
  cardForeground: string;
  primary: string;
  primaryDeep: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  accentForeground: string;
  destructive: string;
  destructiveForeground: string;
  border: string;
  input: string;
}

export const THEME_OPTIONS: {
  id: ThemeId;
  name: string;
  subtitle: string;
  swatch: string;
}[] = [
  { id: 'sage', name: 'Sage Green', subtitle: 'Muted eucalyptus & warm stone', swatch: '#5e8b7e' },
  { id: 'rose', name: 'Dusty Rose', subtitle: 'Soft blush & warm stone', swatch: '#b07488' },
  { id: 'blue', name: 'Steel Blue', subtitle: 'Calm slate & warm stone', swatch: '#5d7d9e' },
  { id: 'brick', name: 'Soft Brick', subtitle: 'Warm terracotta & stone', swatch: '#b5605c' },
];

const ACCENT_TOKENS: Record<ThemeId, { primary: string; deep: string; lightTint: string; darkTint: string }> = {
  sage: {
    primary: '#5e8b7e',
    deep: '#3f6157',
    lightTint: 'rgba(94, 139, 126, 0.14)',
    darkTint: 'rgba(94, 139, 126, 0.22)',
  },
  rose: {
    primary: '#b07488',
    deep: '#8a5468',
    lightTint: 'rgba(176, 116, 136, 0.15)',
    darkTint: 'rgba(176, 116, 136, 0.22)',
  },
  blue: {
    primary: '#5d7d9e',
    deep: '#42596f',
    lightTint: 'rgba(93, 125, 158, 0.14)',
    darkTint: 'rgba(93, 125, 158, 0.22)',
  },
  brick: {
    primary: '#b5605c',
    deep: '#8f4643',
    lightTint: 'rgba(181, 96, 92, 0.14)',
    darkTint: 'rgba(181, 96, 92, 0.22)',
  },
};

function buildTheme(id: ThemeId): { light: ColorPalette; dark: ColorPalette } {
  const a = ACCENT_TOKENS[id];
  return {
    light: {
      text: '#2b2d30',
      tint: a.primary,
      background: '#f3f2ef',
      panel: '#fbfaf8',
      foreground: '#2b2d30',
      card: '#ffffff',
      cardForeground: '#2b2d30',
      primary: a.primary,
      primaryDeep: a.deep,
      primaryForeground: '#ffffff',
      secondary: '#efede8',
      secondaryForeground: '#2b2d30',
      muted: '#f3f2ef',
      mutedForeground: '#777d84',
      accent: a.lightTint,
      accentForeground: a.deep,
      destructive: '#c95a56',
      destructiveForeground: '#ffffff',
      border: '#e5e3dd',
      input: '#f3f2ef',
    },
    dark: {
      text: '#e7e9eb',
      tint: a.primary,
      background: '#131518',
      panel: '#1a1d21',
      foreground: '#e7e9eb',
      card: '#21252a',
      cardForeground: '#e7e9eb',
      primary: a.primary,
      primaryDeep: a.deep,
      primaryForeground: '#ffffff',
      secondary: '#262b31',
      secondaryForeground: '#e7e9eb',
      muted: '#1a1d21',
      mutedForeground: '#98a0a8',
      accent: a.darkTint,
      accentForeground: '#e7e9eb',
      destructive: '#e06c68',
      destructiveForeground: '#1f0909',
      border: '#2b3036',
      input: '#1a1d21',
    },
  };
}

export const THEMES: Record<ThemeId, { light: ColorPalette; dark: ColorPalette }> = {
  sage: buildTheme('sage'),
  rose: buildTheme('rose'),
  blue: buildTheme('blue'),
  brick: buildTheme('brick'),
};

const colors = {
  light: THEMES.sage.light,
  dark: THEMES.sage.dark,
  radius: 16,
};

export default colors;
