/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./App.{js,jsx,ts,tsx}', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        // shadcn/ui-inspired design tokens
        // Background / surface
        background: '#ffffff',
        foreground: '#09090b',
        card: '#ffffff',
        'card-foreground': '#09090b',
        popover: '#ffffff',
        'popover-foreground': '#09090b',
        // Primary – zinc 900
        primary: '#18181b',
        'primary-foreground': '#fafafa',
        // Secondary – zinc 100
        secondary: '#f4f4f5',
        'secondary-foreground': '#18181b',
        // Muted – zinc 100
        muted: '#f4f4f5',
        'muted-foreground': '#71717a',
        // Accent – zinc 100
        accent: '#f4f4f5',
        'accent-foreground': '#18181b',
        // Destructive
        destructive: '#ef4444',
        'destructive-foreground': '#fafafa',
        // Border / input / ring
        border: '#e4e4e7',
        input: '#e4e4e7',
        ring: '#18181b',
        // Dark-mode equivalents (used via dark: prefix)
        dark: {
          background: '#09090b',
          foreground: '#fafafa',
          card: '#09090b',
          'card-foreground': '#fafafa',
          primary: '#fafafa',
          'primary-foreground': '#18181b',
          secondary: '#27272a',
          'secondary-foreground': '#fafafa',
          muted: '#27272a',
          'muted-foreground': '#a1a1aa',
          accent: '#27272a',
          'accent-foreground': '#fafafa',
          destructive: '#7f1d1d',
          'destructive-foreground': '#fafafa',
          border: '#27272a',
          input: '#27272a',
        },
        // Keep brand aliases so existing code doesn't break
        brand: {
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
        canvas: '#fafafa',
        ink: '#09090b',
        // zinc-950 is used by App.tsx + HomeScreen but not in Tailwind's default scale
        'zinc-950': '#09090b',
        gold: {
          400: '#FACC15',
          500: '#EAB308',
          600: '#CA8A04',
        },
      },
      borderRadius: {
        // shadcn default radius
        sm: '0.125rem',
        DEFAULT: '0.375rem',
        md: '0.375rem',
        lg: '0.5rem',
        xl: '0.75rem',
        '2xl': '1rem',
      },
    },
  },
  plugins: [],
};
