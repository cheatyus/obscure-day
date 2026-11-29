export interface ThemePalette {
  mode: 'light' | 'dark';
  bgCanvas: string;
  bgSurface: string;
  bgSubtle: string;
  bgElevated: string;
  borderSubtle: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  brandGreen: string;
  brandGreenSoft: string;
  brandGreenText: string;
  brandCoral: string;
  brandCoralSoft: string;
  brandCoralText: string;
  brandForest: string;
  userBubbleBg: string;
  userBubbleText: string;
  overlayBackdrop: string;
  tabBarBg: string;
}

export const Palettes: Record<'light' | 'dark', ThemePalette> = {
  light: {
    mode: 'light',
    bgCanvas: '#F7F8FA',
    bgSurface: '#FFFFFF',
    bgSubtle: '#ECEFF3',
    bgElevated: '#FFFFFF',
    borderSubtle: '#E5E8ED',
    borderStrong: '#D0D7DE',
    textPrimary: '#11181C',
    textSecondary: '#59636E',
    textMuted: '#687076',
    brandGreen: '#2CA622',
    brandGreenSoft: '#EAF9E5',
    brandGreenText: '#1E8A1C',
    brandCoral: '#E5484D',
    brandCoralSoft: '#FDECEC',
    brandCoralText: '#B91C1C',
    brandForest: '#142617',
    userBubbleBg: '#142617',
    userBubbleText: '#FFFFFF',
    overlayBackdrop: 'rgba(11, 15, 13, 0.45)',
    tabBarBg: '#FFFFFF',
  },
  dark: {
    mode: 'dark',
    bgCanvas: '#09090B',
    bgSurface: '#121215',
    bgSubtle: '#1C1C21',
    bgElevated: '#232329',
    borderSubtle: '#26262C',
    borderStrong: '#383842',
    textPrimary: '#F4F4F5',
    textSecondary: '#A1A1AA',
    textMuted: '#8E8E98',
    brandGreen: '#2CA622',
    brandGreenSoft: 'rgba(44, 166, 34, 0.14)',
    brandGreenText: '#4ADE80',
    brandCoral: '#E5484D',
    brandCoralSoft: 'rgba(229, 72, 77, 0.15)',
    brandCoralText: '#FB7185',
    brandForest: '#E5484D',
    userBubbleBg: '#27272A',
    userBubbleText: '#FAFAFA',
    overlayBackdrop: 'rgba(0, 0, 0, 0.72)',
    tabBarBg: '#0E0E11',
  },
};

export const FontFamily = {
  regular: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semiBold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  extraBold: 'Manrope_800ExtraBold',
} as const;

export const Radii = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  pill: 999,
} as const;

export const Spacing = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
} as const;

export function getTabBarBottomPadding(bottomInset: number, isWeb: boolean): number {
  return Math.max(bottomInset, isWeb ? 10 : 8);
}

export function getTabBarHeight(bottomInset: number, isWeb: boolean): number {
  return 62 + getTabBarBottomPadding(bottomInset, isWeb);
}
