import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import colors, {
  ColorPalette,
  FONT_OPTIONS,
  FontStyleId,
  THEMES,
  ThemeId,
  ThemeMode,
} from '@/constants/colors';

const STORAGE_THEME_KEY = 'p2p_messenger_theme_id_v3';
const STORAGE_MODE_KEY = 'p2p_messenger_theme_mode_v3';
const STORAGE_FONT_KEY = 'p2p_messenger_font_id_v3';

interface ThemeContextValue {
  themeId: ThemeId;
  themeMode: ThemeMode;
  fontId: FontStyleId;
  fontFamily: string | undefined;
  palette: ColorPalette;
  setThemeId: (id: ThemeId) => void;
  setThemeMode: (mode: ThemeMode) => void;
  setFontId: (id: FontStyleId) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  themeId: 'terracotta',
  themeMode: 'light',
  fontId: 'system',
  fontFamily: undefined,
  palette: THEMES.terracotta.light,
  setThemeId: () => {},
  setThemeMode: () => {},
  setFontId: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeId, setThemeIdState] = useState<ThemeId>('terracotta');
  const [themeMode, setThemeModeState] = useState<ThemeMode>('light');
  const [fontId, setFontIdState] = useState<FontStyleId>('system');

  useEffect(() => {
    let mounted = true;
    Promise.all([
      AsyncStorage.getItem(STORAGE_THEME_KEY),
      AsyncStorage.getItem(STORAGE_MODE_KEY),
      AsyncStorage.getItem(STORAGE_FONT_KEY),
    ])
      .then(([savedTheme, savedMode, savedFont]) => {
        if (!mounted) return;
        const legacyMap: Record<string, ThemeId> = {
          sage: 'olive',
          rose: 'rosewood',
          blue: 'indigo',
          brick: 'terracotta',
        };
        if (savedTheme && savedTheme in THEMES) {
          setThemeIdState(savedTheme as ThemeId);
        } else if (savedTheme && savedTheme in legacyMap) {
          setThemeIdState(legacyMap[savedTheme]);
        }
        if (savedMode === 'light' || savedMode === 'dim' || savedMode === 'oled') {
          setThemeModeState(savedMode);
        } else if (savedMode === 'dark') {
          setThemeModeState('dim');
        }
        if (
          savedFont === 'system' ||
          savedFont === 'mono' ||
          savedFont === 'geist' ||
          savedFont === 'archivo'
        ) {
          setFontIdState(savedFont);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  // Load Google Fonts & apply active font family on Web / Android WebView
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    if (!document.getElementById('p2p-google-fonts')) {
      const link = document.createElement('link');
      link.id = 'p2p-google-fonts';
      link.rel = 'stylesheet';
      link.href =
        'https://fonts.googleapis.com/css2?family=Archivo+Narrow:wght@400;500;600;700&family=Geist:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap';
      document.head.appendChild(link);
    }
    const fontMeta = FONT_OPTIONS.find((f) => f.id === fontId) ?? FONT_OPTIONS[0];
    document.body.style.fontFamily = fontMeta.webFamily;
  }, [fontId]);

  const setThemeId = useCallback((id: ThemeId) => {
    setThemeIdState(id);
    void AsyncStorage.setItem(STORAGE_THEME_KEY, id).catch(() => {});
  }, []);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    void AsyncStorage.setItem(STORAGE_MODE_KEY, mode).catch(() => {});
  }, []);

  const setFontId = useCallback((id: FontStyleId) => {
    setFontIdState(id);
    void AsyncStorage.setItem(STORAGE_FONT_KEY, id).catch(() => {});
  }, []);

  const palette = THEMES[themeId]?.[themeMode] ?? THEMES.terracotta.light;
  const fontFamily = useMemo(() => {
    const opt = FONT_OPTIONS.find((f) => f.id === fontId);
    if (!opt) return undefined;
    return Platform.OS === 'web' ? opt.webFamily : opt.nativeFamily;
  }, [fontId]);

  const value = useMemo(
    () => ({
      themeId,
      themeMode,
      fontId,
      fontFamily,
      palette,
      setThemeId,
      setThemeMode,
      setFontId,
    }),
    [themeId, themeMode, fontId, fontFamily, palette, setThemeId, setThemeMode, setFontId],
  );

  return React.createElement(ThemeContext.Provider, { value }, children);
}

export function useThemeSettings() {
  const ctx = useContext(ThemeContext);
  return {
    themeId: ctx.themeId,
    themeMode: ctx.themeMode,
    fontId: ctx.fontId,
    fontFamily: ctx.fontFamily,
    setThemeId: ctx.setThemeId,
    setThemeMode: ctx.setThemeMode,
    setFontId: ctx.setFontId,
  };
}

export function useColors() {
  const ctx = useContext(ThemeContext);
  const palette = ctx.palette ?? THEMES.terracotta.light;
  return {
    ...palette,
    radius: colors.radius,
    themeId: ctx.themeId ?? 'terracotta',
    themeMode: ctx.themeMode ?? 'light',
    fontId: ctx.fontId ?? 'system',
    fontFamily: ctx.fontFamily,
  };
}

export function useSafeInsets() {
  const insets = useSafeAreaInsets();
  const isAndroidWeb =
    Platform.OS === 'web' &&
    typeof navigator !== 'undefined' &&
    /Android/i.test(navigator.userAgent);
  return {
    top: Math.max(insets.top, isAndroidWeb ? 34 : 16),
    bottom: Math.max(insets.bottom, isAndroidWeb ? 22 : 12),
    left: insets.left,
    right: insets.right,
  };
}
