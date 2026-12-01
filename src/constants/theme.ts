import '@/global.css';

import { Platform, StyleProp, StyleSheet, TextStyle } from 'react-native';

export const Colors = {
  light: {
    text: '#121212',
    textSecondary: '#5A5D54',
    textMuted: '#5A5D54',
    background: '#F4F6F0',
    backgroundElement: '#FFFFFF',
    backgroundSelected: '#B8F23E',
    primary: '#B8F23E',
    primaryForeground: '#121212',
    darkAnchor: '#121212',
    border: '#E2E6DC',
    borderStrong: '#8E9487',
    card: '#FFFFFF',
    cardMuted: '#EDF1E7',
    tagBackground: '#EAEFE2',
    tagText: '#121212',
  },
  dark: {
    text: '#FFFFFF',
    textSecondary: '#A0A49B',
    textMuted: '#94998F',
    background: '#0F100E',
    backgroundElement: '#181A16',
    backgroundSelected: '#B8F23E',
    primary: '#B8F23E',
    primaryForeground: '#121212',
    darkAnchor: '#000000',
    border: '#242821',
    borderStrong: '#5C6257',
    card: '#181A16',
    cardMuted: '#20241D',
    tagBackground: '#242A1D',
    tagText: '#B8F23E',
  },
} as const;

export const Shadows = {
  none: 'none',
  card: '0 2px 6px rgba(18, 18, 18, 0.04)',
  raised: '0 4px 12px rgba(18, 18, 18, 0.12)',
  overlay: '0 6px 14px rgba(18, 18, 18, 0.16)',
  sheet: '0 -4px 16px rgba(18, 18, 18, 0.08)',
} as const;

export const Layout = {
  gutterMobile: 20,
  gutterTablet: 24,
  gutterDesktop: 32,
  maxWidthContent: 720,
  maxWidthWide: 1040,
  maxWidthCard: 560,
  dockHeight: 68,
  dockExtraBuffer: 24,
} as const;

export const Radius = {
  xs: 6,
  sm: 8,
  md: 14,
  lg: 20,
  xl: 28,
  pill: 9999,
  full: 9999,
} as const;

/** Canonical card and surface elevation presets (single source of truth). */
export const SurfacePresets = {
  cardStatic: {
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  cardInteractive: {
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.border,
    boxShadow: Shadows.card,
  },
  inset: {
    backgroundColor: Colors.light.background,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  heroDark: {
    backgroundColor: Colors.light.darkAnchor,
    borderWidth: 1,
    borderColor: '#2A2D26',
  },
} as const;

/** Canonical button and pill border presets (solid CTAs borderless; secondary outlines 1px). */
export const ControlPresets = {
  primaryObsidian: {
    backgroundColor: Colors.light.darkAnchor,
    borderWidth: 0,
    borderRadius: Radius.full,
  },
  primaryLime: {
    backgroundColor: Colors.light.primary,
    borderWidth: 0,
    borderRadius: Radius.full,
  },
  secondaryOutline: {
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    borderRadius: Radius.full,
  },
  iconCircle: {
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: Radius.full,
  },
  tabDefault: {
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: Radius.full,
  },
  selectableDefault: {
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    borderRadius: Radius.full,
  },
  selectableActiveLime: {
    backgroundColor: Colors.light.primary,
    borderWidth: 1,
    borderColor: Colors.light.primary,
    borderRadius: Radius.full,
  },
  selectableActiveDark: {
    backgroundColor: Colors.light.darkAnchor,
    borderWidth: 1,
    borderColor: Colors.light.darkAnchor,
    borderRadius: Radius.full,
  },
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 12,
  four: 16,
  five: 20,
  six: 24,
  seven: 28,
  eight: 32,
  nine: 36,
  ten: 40,
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 40,
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export type FontRole = 'display' | 'sans';

export const FontFamily = {
  display: {
    regular: 'PlusJakartaSans_400Regular',
    medium: 'PlusJakartaSans_500Medium',
    semibold: 'PlusJakartaSans_600SemiBold',
    bold: 'PlusJakartaSans_700Bold',
    extrabold: 'PlusJakartaSans_800ExtraBold',
  },
  sans: {
    regular: 'Inter_400Regular',
    italic: 'Inter_400Regular_Italic',
    medium: 'Inter_500Medium',
    semibold: 'Inter_600SemiBold',
    bold: 'Inter_700Bold',
    extrabold: 'Inter_800ExtraBold',
    black: 'Inter_900Black',
  },
} as const;

export const Fonts = {
  sans: FontFamily.sans.regular,
  display: FontFamily.display.bold,
  rounded: FontFamily.display.semibold,
  serif: Platform.select({
    ios: 'Georgia',
    web: "Georgia, Cambria, 'Times New Roman', Times, serif",
    default: 'serif',
  }),
  mono: Platform.select({
    ios: 'Menlo',
    web: "ui-monospace, Menlo, Monaco, 'Cascadia Mono', 'Segoe UI Mono', monospace",
    default: 'monospace',
  }),
} as const;

/**
 * Maps a React Native fontWeight/fontStyle pair to the exact loaded static font face
 * so iOS, Android, and Web never fall back to system fonts or synthesize faux weights.
 */
export function mapWeightToFontFamily(
  role: FontRole,
  weight?: TextStyle['fontWeight'],
  isItalic?: boolean
): string {
  const numeric =
    weight === 'bold'
      ? 700
      : weight === 'normal' || weight === undefined
        ? 400
        : typeof weight === 'number'
          ? weight
          : Number(weight) || 400;

  if (role === 'display') {
    if (numeric >= 800) return FontFamily.display.extrabold;
    if (numeric >= 700) return FontFamily.display.bold;
    if (numeric >= 600) return FontFamily.display.semibold;
    if (numeric >= 500) return FontFamily.display.medium;
    return FontFamily.display.regular;
  }

  if (isItalic && numeric < 500) {
    return FontFamily.sans.italic;
  }
  if (numeric >= 900) return FontFamily.sans.black;
  if (numeric >= 800) return FontFamily.sans.extrabold;
  if (numeric >= 700) return FontFamily.sans.bold;
  if (numeric >= 600) return FontFamily.sans.semibold;
  if (numeric >= 500) return FontFamily.sans.medium;
  return FontFamily.sans.regular;
}

/**
 * Resolves a text style to use the corresponding static Plus Jakarta Sans / Inter fontFamily
 * and strips `fontWeight` (which causes Android/iOS to fall back to system fonts).
 */
export function resolveFontStyle(
  role: FontRole,
  defaultWeight: TextStyle['fontWeight'],
  style?: StyleProp<TextStyle>
): TextStyle {
  const defaultFamily = mapWeightToFontFamily(role, defaultWeight, false);
  if (!style) {
    return { fontFamily: defaultFamily };
  }

  const flattened = StyleSheet.flatten(style) as TextStyle | undefined;
  if (!flattened) {
    return { fontFamily: defaultFamily };
  }

  const explicitFamily = flattened.fontFamily;
  if (
    explicitFamily &&
    !explicitFamily.startsWith('Inter_') &&
    !explicitFamily.startsWith('PlusJakartaSans_')
  ) {
    return flattened;
  }

  const resolvedRole: FontRole = explicitFamily?.startsWith('PlusJakartaSans_')
    ? 'display'
    : explicitFamily?.startsWith('Inter_')
      ? 'sans'
      : role;

  const isItalic = flattened.fontStyle === 'italic';
  const resolvedFamily =
    flattened.fontWeight !== undefined || isItalic
      ? mapWeightToFontFamily(resolvedRole, flattened.fontWeight ?? defaultWeight, isItalic)
      : explicitFamily || defaultFamily;

  const { fontWeight: _omitWeight, fontStyle: _omitStyle, ...rest } = flattened;
  return {
    ...rest,
    fontFamily: resolvedFamily,
    ...(isItalic && resolvedFamily !== FontFamily.sans.italic
      ? { fontStyle: 'italic' as const }
      : {}),
  };
}
