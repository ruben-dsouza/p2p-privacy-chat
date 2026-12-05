export type ThemeId =
  | 'lime'
  | 'terracotta'
  | 'indigo'
  | 'olive'
  | 'aubergine'
  | 'pewter'
  | 'ochre'
  | 'rosewood'
  | 'charcoal';

export type ThemeMode = 'light' | 'dim' | 'oled';
export type FontStyleId = 'system' | 'mono' | 'geist' | 'archivo';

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
  { id: 'lime', name: 'Lime Green', subtitle: 'High-contrast acid lime & crisp ink', swatch: '#84CC16' },
  { id: 'terracotta', name: 'Smoked Terracotta', subtitle: 'Muted clay & warm limestone', swatch: '#9E5B45' },
  { id: 'indigo', name: 'Slate Indigo', subtitle: 'Subdued denim & cool paper', swatch: '#525B88' },
  { id: 'olive', name: 'Olive Lichen', subtitle: 'Earthy moss & raw chalk', swatch: '#5F6F52' },
  { id: 'aubergine', name: 'Muted Aubergine', subtitle: 'Dusty plum & soft parchment', swatch: '#764B60' },
  { id: 'pewter', name: 'Pewter Teal', subtitle: 'Weathered mineral & slate', swatch: '#456D6E' },
  { id: 'ochre', name: 'Roasted Ochre', subtitle: 'Warm sandstone & raw cream', swatch: '#966D3B' },
  { id: 'rosewood', name: 'Faded Rosewood', subtitle: 'Antique cedar & warm newsprint', swatch: '#8F5658' },
  { id: 'charcoal', name: 'Charcoal Slate', subtitle: 'Monochrome graphite & mist', swatch: '#4B525A' },
];

export const FONT_OPTIONS: {
  id: FontStyleId;
  name: string;
  subtitle: string;
  sample: string;
  webFamily: string;
  nativeFamily?: string;
}[] = [
  {
    id: 'system',
    name: 'System Sans',
    subtitle: 'Native UI clarity',
    sample: 'Clean native readability',
    webFamily: '-apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif',
  },
  {
    id: 'mono',
    name: 'Mono',
    subtitle: 'Fixed-width terminal',
    sample: '0x7c41 · ed25519',
    webFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    nativeFamily: 'monospace',
  },
  {
    id: 'geist',
    name: 'Geist',
    subtitle: 'Modern neo-grotesque',
    sample: 'Precision key typography',
    webFamily: '"Geist", "Inter", -apple-system, sans-serif',
  },
  {
    id: 'archivo',
    name: 'Archivo Narrow',
    subtitle: 'Condensed high-density',
    sample: 'Compact threads & handles',
    webFamily: '"Archivo Narrow", "Roboto Condensed", -apple-system, sans-serif',
    nativeFamily: 'sans-serif-condensed',
  },
];

const ACCENT_TOKENS: Record<
  ThemeId,
  {
    primaryLight: string;
    primaryDark: string;
    deep: string;
    fgLight: string;
    fgDark: string;
    lightBg: string;
    lightPanel: string;
    lightBorder: string;
    lightTint: string;
    dimBg: string;
    dimPanel: string;
    dimCard: string;
    dimBorder: string;
    darkTint: string;
  }
> = {
  lime: {
    primaryLight: '#65A30D',
    primaryDark: '#A3E635',
    deep: '#4D7C0F',
    fgLight: '#FFFFFF',
    fgDark: '#111509',
    lightBg: '#F4F6F0',
    lightPanel: '#FAFBF7',
    lightBorder: '#DFE5D4',
    lightTint: 'rgba(101, 163, 13, 0.14)',
    dimBg: '#141712',
    dimPanel: '#1B1F18',
    dimCard: '#22271E',
    dimBorder: '#2E3528',
    darkTint: 'rgba(163, 230, 53, 0.18)',
  },
  terracotta: {
    primaryLight: '#9E5B45',
    primaryDark: '#B8725A',
    deep: '#784230',
    fgLight: '#FFFFFF',
    fgDark: '#FFFFFF',
    lightBg: '#F4F1ED',
    lightPanel: '#FAF8F5',
    lightBorder: '#E5DFD7',
    lightTint: 'rgba(158, 91, 69, 0.13)',
    dimBg: '#161312',
    dimPanel: '#1D1917',
    dimCard: '#241F1D',
    dimBorder: '#312A27',
    darkTint: 'rgba(184, 114, 90, 0.20)',
  },
  indigo: {
    primaryLight: '#525B88',
    primaryDark: '#747FB3',
    deep: '#3B4266',
    fgLight: '#FFFFFF',
    fgDark: '#FFFFFF',
    lightBg: '#F1F2F6',
    lightPanel: '#F8F9FC',
    lightBorder: '#DFE2EC',
    lightTint: 'rgba(82, 91, 136, 0.13)',
    dimBg: '#121318',
    dimPanel: '#181A21',
    dimCard: '#1F222B',
    dimBorder: '#2B2F3C',
    darkTint: 'rgba(116, 127, 179, 0.20)',
  },
  olive: {
    primaryLight: '#5F6F52',
    primaryDark: '#7D916D',
    deep: '#45523B',
    fgLight: '#FFFFFF',
    fgDark: '#FFFFFF',
    lightBg: '#F2F3EE',
    lightPanel: '#F9FAF6',
    lightBorder: '#E0E3D8',
    lightTint: 'rgba(95, 111, 82, 0.13)',
    dimBg: '#131512',
    dimPanel: '#191C18',
    dimCard: '#20241E',
    dimBorder: '#2C3129',
    darkTint: 'rgba(125, 145, 109, 0.20)',
  },
  aubergine: {
    primaryLight: '#764B60',
    primaryDark: '#9A6880',
    deep: '#573546',
    fgLight: '#FFFFFF',
    fgDark: '#FFFFFF',
    lightBg: '#F5F1F3',
    lightPanel: '#FBF8FA',
    lightBorder: '#E6DDE2',
    lightTint: 'rgba(118, 75, 96, 0.13)',
    dimBg: '#161215',
    dimPanel: '#1E181C',
    dimCard: '#261F24',
    dimBorder: '#332A30',
    darkTint: 'rgba(154, 104, 128, 0.20)',
  },
  pewter: {
    primaryLight: '#456D6E',
    primaryDark: '#639394',
    deep: '#315051',
    fgLight: '#FFFFFF',
    fgDark: '#FFFFFF',
    lightBg: '#F0F3F3',
    lightPanel: '#F7FAFA',
    lightBorder: '#DCE3E3',
    lightTint: 'rgba(69, 109, 110, 0.13)',
    dimBg: '#111516',
    dimPanel: '#171C1D',
    dimCard: '#1E2425',
    dimBorder: '#293233',
    darkTint: 'rgba(99, 147, 148, 0.20)',
  },
  ochre: {
    primaryLight: '#966D3B',
    primaryDark: '#BA8B52',
    deep: '#73522A',
    fgLight: '#FFFFFF',
    fgDark: '#FFFFFF',
    lightBg: '#F5F2EC',
    lightPanel: '#FBF9F5',
    lightBorder: '#E6E0D4',
    lightTint: 'rgba(150, 109, 59, 0.13)',
    dimBg: '#161411',
    dimPanel: '#1E1B16',
    dimCard: '#25211B',
    dimBorder: '#332D25',
    darkTint: 'rgba(186, 139, 82, 0.20)',
  },
  rosewood: {
    primaryLight: '#8F5658',
    primaryDark: '#B37274',
    deep: '#6B3E40',
    fgLight: '#FFFFFF',
    fgDark: '#FFFFFF',
    lightBg: '#F5F1F1',
    lightPanel: '#FBF8F8',
    lightBorder: '#E6DEDE',
    lightTint: 'rgba(143, 86, 88, 0.13)',
    dimBg: '#161213',
    dimPanel: '#1E1819',
    dimCard: '#251E1F',
    dimBorder: '#33292B',
    darkTint: 'rgba(179, 114, 116, 0.20)',
  },
  charcoal: {
    primaryLight: '#4B525A',
    primaryDark: '#8C95A0',
    deep: '#343A40',
    fgLight: '#FFFFFF',
    fgDark: '#121315',
    lightBg: '#F2F3F4',
    lightPanel: '#F9F9FA',
    lightBorder: '#DFE1E4',
    lightTint: 'rgba(75, 82, 90, 0.13)',
    dimBg: '#121315',
    dimPanel: '#181A1C',
    dimCard: '#1F2225',
    dimBorder: '#2B2F33',
    darkTint: 'rgba(148, 156, 166, 0.22)',
  },
};

function buildTheme(id: ThemeId): { light: ColorPalette; dim: ColorPalette; oled: ColorPalette } {
  const a = ACCENT_TOKENS[id];
  return {
    light: {
      text: '#27292C',
      tint: a.primaryLight,
      background: a.lightBg,
      panel: a.lightPanel,
      foreground: '#27292C',
      card: '#FFFFFF',
      cardForeground: '#27292C',
      primary: a.primaryLight,
      primaryDeep: a.deep,
      primaryForeground: a.fgLight,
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
    dim: {
      text: '#E6E7E9',
      tint: a.primaryDark,
      background: a.dimBg,
      panel: a.dimPanel,
      foreground: '#E6E7E9',
      card: a.dimCard,
      cardForeground: '#E6E7E9',
      primary: a.primaryDark,
      primaryDeep: a.deep,
      primaryForeground: a.fgDark,
      secondary: '#26292E',
      secondaryForeground: '#E6E7E9',
      muted: a.dimPanel,
      mutedForeground: '#969CA4',
      accent: a.darkTint,
      accentForeground: id === 'lime' ? '#BEF264' : '#E6E7E9',
      destructive: '#D46A66',
      destructiveForeground: '#1F0909',
      border: a.dimBorder,
      input: a.dimPanel,
    },
    oled: {
      text: '#ECEEEF',
      tint: a.primaryDark,
      background: '#050608',
      panel: '#0B0C0F',
      foreground: '#ECEEEF',
      card: '#111317',
      cardForeground: '#ECEEEF',
      primary: a.primaryDark,
      primaryDeep: a.deep,
      primaryForeground: a.fgDark,
      secondary: '#191C22',
      secondaryForeground: '#ECEEEF',
      muted: '#0B0C0F',
      mutedForeground: '#8B929B',
      accent: a.darkTint,
      accentForeground: id === 'lime' ? '#BEF264' : '#ECEEEF',
      destructive: '#E06C68',
      destructiveForeground: '#1F0909',
      border: '#1F232A',
      input: '#0B0C0F',
    },
  };
}

export const THEMES: Record<ThemeId, { light: ColorPalette; dim: ColorPalette; oled: ColorPalette }> = {
  lime: buildTheme('lime'),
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
  dark: THEMES.terracotta.dim,
  radius: 16,
};

export default colors;
