/**
 * theme.ts — shadcn/ui-inspired design tokens for React Native.
 *
 * Usage:
 *   const { colors, radius, isDark } = useTheme();
 *   // Use colors.primary in style props (e.g. Icon color=)
 *   // Use radius.md in StyleSheet border radius
 *   // Use NativeWind classes for layout; use this for imperative color values
 */

import { useColorScheme } from 'nativewind';

// ─── Raw token maps ──────────────────────────────────────────────────────────

export const lightColors = {
  // Surfaces
  background: '#ffffff',
  foreground: '#09090b',
  card: '#ffffff',
  cardForeground: '#09090b',
  popover: '#ffffff',
  popoverForeground: '#09090b',

  // Interactive
  primary: '#18181b',
  primaryForeground: '#fafafa',
  secondary: '#f4f4f5',
  secondaryForeground: '#18181b',

  // Passive
  muted: '#f4f4f5',
  mutedForeground: '#71717a',
  accent: '#f4f4f5',
  accentForeground: '#18181b',

  // Semantic
  destructive: '#ef4444',
  destructiveForeground: '#fafafa',
  success: '#22c55e',
  successForeground: '#ffffff',
  warning: '#f59e0b',
  warningForeground: '#ffffff',

  // Chrome
  border: '#e4e4e7',
  input: '#e4e4e7',
  ring: '#18181b',

  // Zinc scale (full)
  zinc: {
    50: '#fafafa',
    100: '#f4f4f5',
    200: '#e4e4e7',
    300: '#d4d4d8',
    400: '#a1a1aa',
    500: '#71717a',
    600: '#52525b',
    700: '#3f3f46',
    800: '#27272a',
    900: '#18181b',
    950: '#09090b',
  },

  // Accent palette
  gold: {
    400: '#facc15',
    500: '#eab308',
    600: '#ca8a04',
  },
} as const;

// darkColors shares the same shape but different literal values — no typeof alias
export const darkColors = {
  background: '#09090b',
  foreground: '#fafafa',
  card: '#09090b',
  cardForeground: '#fafafa',
  popover: '#18181b',
  popoverForeground: '#fafafa',

  primary: '#fafafa',
  primaryForeground: '#18181b',
  secondary: '#27272a',
  secondaryForeground: '#fafafa',

  muted: '#27272a',
  mutedForeground: '#a1a1aa',
  accent: '#27272a',
  accentForeground: '#fafafa',

  destructive: '#7f1d1d',
  destructiveForeground: '#fafafa',
  success: '#16a34a',
  successForeground: '#ffffff',
  warning: '#d97706',
  warningForeground: '#ffffff',

  border: '#27272a',
  input: '#27272a',
  ring: '#fafafa',

  zinc: {
    50: '#fafafa',
    100: '#f4f4f5',
    200: '#e4e4e7',
    300: '#d4d4d8',
    400: '#a1a1aa',
    500: '#71717a',
    600: '#52525b',
    700: '#3f3f46',
    800: '#27272a',
    900: '#18181b',
    950: '#09090b',
  },

  gold: {
    400: '#facc15',
    500: '#eab308',
    600: '#ca8a04',
  },
} as const;

// ─── Border radius ────────────────────────────────────────────────────────────

export const radius = {
  none: 0,
  sm: 2,
  md: 6,    // shadcn default (--radius: 0.375rem)
  lg: 8,
  xl: 12,
  '2xl': 16,
  full: 9999,
} as const;

// ─── Typography ───────────────────────────────────────────────────────────────

export const typography = {
  fontSizes: {
    xs: 11,
    sm: 13,
    base: 15,
    lg: 17,
    xl: 20,
    '2xl': 24,
    '3xl': 30,
    '4xl': 36,
  },
  fontWeights: {
    normal: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
  },
  lineHeights: {
    tight: 1.2,
    snug: 1.35,
    normal: 1.5,
    relaxed: 1.65,
  },
  letterSpacings: {
    tighter: -0.5,
    tight: -0.25,
    normal: 0,
    wide: 0.5,
    wider: 1,
    widest: 2,
  },
} as const;

// ─── Shadows ─────────────────────────────────────────────────────────────────

export const shadows = {
  none: {},
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 6,
  },
} as const;

// ─── Spacing ─────────────────────────────────────────────────────────────────

export const spacing = {
  0: 0,
  0.5: 2,
  1: 4,
  1.5: 6,
  2: 8,
  2.5: 10,
  3: 12,
  3.5: 14,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
} as const;

// ─── Hook ────────────────────────────────────────────────────────────────────

export type ColorTokens = typeof lightColors | typeof darkColors;

export interface Theme {
  colors: typeof lightColors | typeof darkColors;
  radius: typeof radius;
  typography: typeof typography;
  shadows: typeof shadows;
  spacing: typeof spacing;
  isDark: boolean;
}

/**
 * useTheme() — returns the full resolved theme for the current color scheme.
 *
 * Prefer NativeWind className props for layout and static styling.
 * Use this hook only when you need an imperative color value (e.g. Icon color=,
 * Animated.View backgroundColor, or a StyleSheet).
 */
export function useTheme(): Theme {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  return {
    colors: isDark ? darkColors : lightColors,
    radius,
    typography,
    shadows,
    spacing,
    isDark,
  };
}
