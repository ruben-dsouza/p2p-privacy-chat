export type ThemeId =
  | 'terracotta'
  | 'indigo'
  | 'olive'
  | 'aubergine'
  | 'pewter'
  | 'ochre'
  | 'rosewood'
  | 'charcoal';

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
  { id: 'terracotta', name: 'Smoked Terracotta', subtitle: 'Muted clay & warm limestone', swatch: '#9E5B45' },
  { id: 'indigo', name: 'Slate Indigo', subtitle: 'Subdued denim & cool paper', swatch: '#525B88' },
  { id: 'olive', name: 'Olive Lichen', subtitle: 'Earthy moss & raw chalk', swatch: '#5F6F52' },
  { id: 'aubergine', name: 'Muted Aubergine', subtitle: 'Dusty plum & soft parchment', swatch: '#764B60' },
  { id: 'pewter', name: 'Pewter Teal', subtitle: 'Weathered mineral & slate', swatch: '#456D6E' },
  { id: 'ochre', name: 'Roasted Ochre', subtitle: 'Warm sandstone & raw cream', swatch: '#966D3B' },
  { id: 'rosewood', name: 'Faded Rosewood', subtitle: 'Antique cedar & warm newsprint', swatch: '#8F5658' },
  { id: 'charcoal', name: 'Charcoal Slate', subtitle: 'Monochrome graphite & mist', swatch: '#4B525A' },
];

const ACCENT_TOKENS: Record<
  ThemeId,
  {
    primary: string;
    deep: string;
    lightBg: string;
    lightPanel: string;
    lightBorder: string;
    lightTint: string;
    darkBg: string;
    darkPanel: string;
    darkCard: string;
    darkBorder: string;
    darkTint: string;
  }
> = {
  terracotta: {
    primary: '#9E5B45',
    deep: '#784230',
    lightBg: '#F4F1ED',
    lightPanel: '#FAF8F5',
    lightBorder: '#E5DFD7',
    lightTint: 'rgba(158, 91, 69, 0.13)',
    darkBg: '#161312',
    darkPanel: '#1D1917',
    darkCard: '#241F1D',
    darkBorder: '#312A27',
    darkTint: 'rgba(158, 91, 69, 0.22)',
  },
  indigo: {
    primary: '#525B88',
    deep: '#3B4266',
    lightBg: '#F1F2F6',
    lightPanel: '#F8F9FC',
    lightBorder: '#DFE2EC',
    lightTint: 'rgba(82, 91, 136, 0.13)',
    darkBg: '#121318',
    darkPanel: '#181A21',
    darkCard: '#1F222B',
    darkBorder: '#2B2F3C',
    darkTint: 'rgba(82, 91, 136, 0.22)',
  },
  olive: {
    primary: '#5F6F52',
    deep: '#45523B',
    lightBg: '#F2F3EE',
    lightPanel: '#F9FAF6',
    lightBorder: '#E0E3D8',
    lightTint: 'rgba(95, 111, 82, 0.13)',
    darkBg: '#131512',
    darkPanel: '#191C18',
    darkCard: '#20241E',
    darkBorder: '#2C3129',
    darkTint: 'rgba(95, 111, 82, 0.22)',
  },
  aubergine: {
    primary: '#764B60',
    deep: '#573546',
    lightBg: '#F5F1F3',
    lightPanel: '#FBF8FA',
    lightBorder: '#E6DDE2',
    lightTint: 'rgba(118, 75, 96, 0.13)',
    darkBg: '#161215',
    darkPanel: '#1E181C',
    darkCard: '#261F24',
    darkBorder: '#332A30',
    darkTint: 'rgba(118, 75, 96, 0.22)',
  },
  pewter: {
    primary: '#456D6E',
    deep: '#315051',
    lightBg: '#F0F3F3',
    lightPanel: '#F7FAFA',
    lightBorder: '#DCE3E3',
    lightTint: 'rgba(69, 109, 110, 0.13)',
    darkBg: '#111516',
    darkPanel: '#171C1D',
    darkCard: '#1E2425',
    darkBorder: '#293233',
    darkTint: 'rgba(69, 109, 110, 0.22)',
  },
  ochre: {
    primary: '#966D3B',
    deep: '#73522A',
    lightBg: '#F5F2EC',
    lightPanel: '#FBF9F5',
    lightBorder: '#E6E0D4',
    lightTint: 'rgba(150, 109, 59, 0.13)',
    darkBg: '#161411',
    darkPanel: '#1E1B16',
    darkCard: '#25211B',
    darkBorder: '#332D25',
    darkTint: 'rgba(150, 109, 59, 0.22)',
  },
  rosewood: {
    primary: '#8F5658',
    deep: '#6B3E40',
    lightBg: '#F5F1F1',
    lightPanel: '#FBF8F8',
    lightBorder: '#E6DEDE',
    lightTint: 'rgba(143, 86, 88, 0.13)',
    darkBg: '#161213',
    darkPanel: '#1E1819',
    darkCard: '#251E1F',
    darkBorder: '#33292B',
    darkTint: 'rgba(143, 86, 88, 0.22)',
  },
  charcoal: {
    primary: '#4B525A',
    deep: '#343A40',
    lightBg: '#F2F3F4',
    lightPanel: '#F9F9FA',
    lightBorder: '#DFE1E4',
    lightTint: 'rgba(75, 82, 90, 0.13)',
    darkBg: '#121315',
    darkPanel: '#181A1C',
    darkCard: '#1F2225',
    darkBorder: '#2B2F33',
    darkTint: 'rgba(148, 156, 166, 0.22)',
  },
};

function buildTheme(id: ThemeId): { light: ColorPalette; dark: ColorPalette } {
  const a = ACCENT_TOKENS[id];
  return {
    light: {
      text: '#27292C',
      tint: a.primary,
      background: a.lightBg,
      panel: a.lightPanel,
      foreground: '#27292C',
      card: '#FFFFFF',
      cardForeground: '#27292C',
      primary: a.primary,
      primaryDeep: a.deep,
      primaryForeground: '#FFFFFF',
      secondary: '#ECEAE4',
      secondaryForeground: '#27292C',
      muted: a.lightBg,
      mutedForeground: '#6E737B',
      accent: a.lightTint,
      accentForeground: a.deep,
      destructive: '#B85450',
      destructiveForeground: '#FFFFFF',
      border: a.lightBorder,
      input: a.lightBg,
    },
    dark: {
      text: '#E6E7E9',
      tint: a.primary,
      background: a.darkBg,
      panel: a.darkPanel,
      foreground: '#E6E7E9',
      card: a.darkCard,
      cardForeground: '#E6E7E9',
      primary: id === 'charcoal' ? '#8C95A0' : a.primary,
      primaryDeep: a.deep,
      primaryForeground: id === 'charcoal' ? '#121315' : '#FFFFFF',
      secondary: '#26292E',
      secondaryForeground: '#E6E7E9',
      muted: a.darkPanel,
      mutedForeground: '#969CA4',
      accent: a.darkTint,
      accentForeground: '#E6E7E9',
      destructive: '#D46A66',
      destructiveForeground: '#1F0909',
      border: a.darkBorder,
      input: a.darkPanel,
    },
  };
}

export const THEMES: Record<ThemeId, { light: ColorPalette; dark: ColorPalette }> = {
  terracotta: buildTheme('terracotta'),
  indigo: buildTheme('indigo'),
  olive: buildTheme('olive'),
  aubergine: buildTheme('aubergine'),
  pewter: buildTheme('pewter'),
  ochre: buildTheme('ochre'),
  rosewood: buildTheme('rosewood'),
  charcoal: buildTheme('charcoal'),
};

const colors = {
  light: THEMES.terracotta.light,
  dark: THEMES.terracotta.dark,
  radius: 16,
};

export default colors;
