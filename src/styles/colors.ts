// shadcn/ui-inspired design tokens for React Native
export const Colors = {
  // Surfaces
  background: '#ffffff',
  foreground: '#09090b',
  card: '#ffffff',
  cardForeground: '#09090b',
  popover: '#ffffff',
  popoverForeground: '#09090b',

  // Primary (zinc-900)
  primary: '#18181b',
  primaryForeground: '#fafafa',

  // Secondary (zinc-100)
  secondary: '#f4f4f5',
  secondaryForeground: '#18181b',

  // Muted (zinc-100)
  muted: '#f4f4f5',
  mutedForeground: '#71717a',

  // Accent (zinc-100)
  accent: '#f4f4f5',
  accentForeground: '#18181b',

  // Destructive
  destructive: '#ef4444',
  destructiveForeground: '#fafafa',

  // Border / input / ring
  border: '#e4e4e7',
  input: '#e4e4e7',
  ring: '#18181b',

  // Legacy aliases kept for backward compatibility
  primary_legacy: '#18181b',
  accent_legacy: '#18181b',
  success: '#22c55e',
  warning: '#f59e0b',
  danger: '#ef4444',
  canvas: '#fafafa',
  surface: '#ffffff',
  ink: '#09090b',
  muted_legacy: '#71717a',

  // Zinc scale (shadcn uses zinc for neutrals)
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

  // Gray kept for components that reference it
  gray: {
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
  },

  gold: {
    400: '#FACC15',
    500: '#EAB308',
    600: '#CA8A04',
  },

  // Dark mode tokens
  dark: {
    background: '#09090b',
    foreground: '#fafafa',
    card: '#09090b',
    cardForeground: '#fafafa',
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
    border: '#27272a',
    input: '#27272a',
  },
} as const;
