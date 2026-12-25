/**
 * Design tokens for programmatic use outside of className / NativeWind.
 *
 * Campus Editorial palette: Midnight + Marigold (light) / Ink Dark (dark) + Verified Jade.
 * These values mirror the CSS custom properties in `global.css` and
 * the Tailwind config in `tailwind.config.js`. Use these via `useThemeColors()`
 * whenever JavaScript color strings are required (e.g. Lucide icon `color` props,
 * placeholderTextColor, RefreshControl tintColor).
 */

// ─── Colors (Light theme — Warm Paper) ──────────────────────────────

export const colors = {
  midnight: '#101B35',
  sun: '#FFCA52',
  primary: '#214684', // Ballpoint
  primaryForeground: '#FFFFFF',

  secondary: '#EEF0EB',
  secondaryForeground: '#101B35',

  background: '#FAF9F6', // Warm Paper
  foreground: '#101B35',

  card: '#FFFFFF',
  cardForeground: '#101B35',

  popover: '#FFFFFF',
  popoverForeground: '#101B35',

  muted: '#EEF0EB',
  mutedForeground: '#4B5563', // >= 4.5:1 on #FAF9F6 and #FFFFFF

  accent: '#EEF0EB',
  accentForeground: '#101B35',

  destructive: '#DC2626',
  destructiveForeground: '#FFFFFF',

  success: '#059669', // Verified Jade
  successForeground: '#FFFFFF',

  warning: '#D97706', // Sunburst Amber
  warningForeground: '#FFFFFF',

  info: '#1D4ED8',
  infoForeground: '#FFFFFF',

  border: '#E2E5DD',
  input: '#E2E5DD',
  ring: '#214684',

  status: {
    pending: '#D97706',
    approved: '#059669',
    rejected: '#DC2626',
    published: '#059669',
    draft: '#4B5563',
    submitted: '#1D4ED8',
    confirmed: '#059669',
    cancelled: '#DC2626',
  },
} as const;

// ─── Dark Colors (Ink Dark) ─────────────────────────────────────────

export const darkColors = {
  midnight: '#101B35',
  sun: '#FFCA52',
  primary: '#60A5FA', // Cobalt Sky
  primaryForeground: '#0E1117', // >= 7.4:1 contrast on #60A5FA

  secondary: '#1F2630',
  secondaryForeground: '#F8FAFC',

  background: '#0E1117', // Ink Dark
  foreground: '#F8FAFC',

  card: '#161B22',
  cardForeground: '#F8FAFC',

  popover: '#161B22',
  popoverForeground: '#F8FAFC',

  muted: '#1F2630',
  mutedForeground: '#94A3B8', // >= 6.7:1 on #161B22

  accent: '#1F2630',
  accentForeground: '#F8FAFC',

  destructive: '#F87171',
  destructiveForeground: '#0E1117',

  success: '#34D399', // Verified Jade (dark)
  successForeground: '#0E1117',

  warning: '#FBBF24', // Sunburst Amber (dark)
  warningForeground: '#0E1117',

  info: '#38BDF8',
  infoForeground: '#0E1117',

  border: '#2D3542',
  input: '#2D3542',
  ring: '#60A5FA',

  status: {
    pending: '#FBBF24',
    approved: '#34D399',
    rejected: '#F87171',
    published: '#34D399',
    draft: '#94A3B8',
    submitted: '#60A5FA',
    confirmed: '#34D399',
    cancelled: '#F87171',
  },
} as const;

// ─── Tab Bar Colors (Dark Charcoal Glass Surface #18181B) ───────────

export const tabBarColors = {
  surface: '#18181B',
  active: '#60A5FA', // >= 6.7:1 contrast on #18181B
  inactive: '#94A3B8', // >= 6.9:1 contrast on #18181B
  accentGlow: '#60A5FA',
} as const;

// ─── Typography ─────────────────────────────────────────────────────

export const typography = {
  fonts: {
    heading: 'PlusJakartaSans_700Bold',
    headingSemibold: 'PlusJakartaSans_600SemiBold',
    body: 'Inter_400Regular',
    bodyMedium: 'Inter_500Medium',
    bodySemibold: 'Inter_600SemiBold',
  },
  sizes: {
    display: { fontSize: 32, lineHeight: 40, letterSpacing: -0.64 },
    h1: { fontSize: 26, lineHeight: 32, letterSpacing: -0.26 },
    h2: { fontSize: 22, lineHeight: 28, letterSpacing: 0 },
    h3: { fontSize: 18, lineHeight: 24, letterSpacing: 0 },
    body: { fontSize: 16, lineHeight: 24, letterSpacing: 0 },
    sm: { fontSize: 14, lineHeight: 20, letterSpacing: 0 },
    xs: { fontSize: 12, lineHeight: 16, letterSpacing: 0 },
  },
  /** Maximum font size multiplier for a11y scaling */
  maxFontSizeMultiplier: 1.3,
} as const;

// ─── Spacing ────────────────────────────────────────────────────────

export const spacing = {
  /** 4px grid base */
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
  7: 28,
  8: 32,
  9: 36,
  10: 40,
  11: 44,
  12: 48,
  13: 52,
  14: 56,
  15: 60,
  16: 64,
  18: 72,
  20: 80,
} as const;

// ─── Border Radius ──────────────────────────────────────────────────

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
} as const;

// ─── Shadows (iOS) ──────────────────────────────────────────────────

export const shadows = {
  elevation1: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 1,
  },
  elevation2: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 2,
  },
  elevation3: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 3,
  },
} as const;

// ─── Animation ──────────────────────────────────────────────────────

export const motion = {
  /** Standard ease-out for most transitions */
  duration: {
    fast: 150,
    normal: 200,
    slow: 250,
  },
  /** Spring config for bottom sheets and modals */
  spring: {
    damping: 20,
    stiffness: 300,
    mass: 0.5,
  },
} as const;
