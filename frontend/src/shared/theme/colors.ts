type ThemeColors = {
  background: string;
  surface: string;
  text: string;
  textSecondary: string;
  border: string;
  accent: string;
};

export const Colors = {
  light: {
    background: '#F4F4F5',
    surface: '#FFFFFF',
    text: '#18181B',
    textSecondary: '#52525B',
    border: '#D4D4D8',
    accent: '#3F3F46',
  },
  dark: {
    background: '#18181B',
    surface: '#27272A',
    text: '#FAFAFA',
    textSecondary: '#D4D4D8',
    border: '#52525B',
    accent: '#E4E4E7',
  },
} as const satisfies Record<'light' | 'dark', ThemeColors>;
