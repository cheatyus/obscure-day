import type { ThemePalette } from '@/constants/theme';

/** High-contrast emerald fill meeting WCAG AA (>= 5.4:1) with #FFFFFF foreground text. */
export const FAMILY_GREEN_FILL = '#167A16';

export function getFamilyGreenInk(palette: ThemePalette): string {
  return palette.mode === 'dark' ? palette.brandGreenText : '#167A16';
}
