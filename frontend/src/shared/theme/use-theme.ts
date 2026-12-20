import { Tokens } from './tokens';
import { useColorScheme } from './use-color-scheme';

export function useTheme() {
  const mode = useColorScheme() === 'dark' ? 'dark' : 'light';
  return { mode, colors: Tokens.colors[mode] } as const;
}
