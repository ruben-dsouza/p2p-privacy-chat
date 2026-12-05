import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import colors, { ColorPalette, THEMES, ThemeId, ThemeMode } from '@/constants/colors';

const STORAGE_THEME_KEY = 'p2p_messenger_theme_id_v3';
const STORAGE_MODE_KEY = 'p2p_messenger_theme_mode_v3';

interface ThemeContextValue {
  themeId: ThemeId;
  themeMode: ThemeMode;
  palette: ColorPalette;
  setThemeId: (id: ThemeId) => void;
  setThemeMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  themeId: 'terracotta',
  themeMode: 'light',
  palette: THEMES.terracotta.light,
  setThemeId: () => {},
  setThemeMode: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeId, setThemeIdState] = useState<ThemeId>('terracotta');
  const [themeMode, setThemeModeState] = useState<ThemeMode>('light');

  useEffect(() => {
    let mounted = true;
    Promise.all([
      AsyncStorage.getItem(STORAGE_THEME_KEY),
      AsyncStorage.getItem(STORAGE_MODE_KEY),
    ])
      .then(([savedTheme, savedMode]) => {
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
        if (savedMode === 'light' || savedMode === 'dark') {
          setThemeModeState(savedMode as ThemeMode);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const setThemeId = useCallback((id: ThemeId) => {
    setThemeIdState(id);
    void AsyncStorage.setItem(STORAGE_THEME_KEY, id).catch(() => {});
  }, []);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    void AsyncStorage.setItem(STORAGE_MODE_KEY, mode).catch(() => {});
  }, []);

  const palette = THEMES[themeId]?.[themeMode] ?? THEMES.terracotta.light;

  const value = useMemo(
    () => ({
      themeId,
      themeMode,
      palette,
      setThemeId,
      setThemeMode,
    }),
    [themeId, themeMode, palette, setThemeId, setThemeMode],
  );

  return React.createElement(ThemeContext.Provider, { value }, children);
}

export function useThemeSettings() {
  const ctx = useContext(ThemeContext);
  return {
    themeId: ctx.themeId,
    themeMode: ctx.themeMode,
    setThemeId: ctx.setThemeId,
    setThemeMode: ctx.setThemeMode,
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
