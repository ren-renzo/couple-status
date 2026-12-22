import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AuthProvider, useAuth } from '@/features/authentication/session-provider';
import { CharacterDraftProvider } from '@/features/character/customization/character-draft';
import { useTheme } from '@/shared/theme';

function AuthStack() {
  const { session } = useAuth();
  const signedIn = session.status === 'signed-in';
  return (
    <CharacterDraftProvider key={signedIn ? session.user.id : undefined} userId={signedIn ? session.user.id : undefined}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={!signedIn} redirectTo="partner-pairing">
          <Stack.Screen name="index" />
        </Stack.Protected>
        <Stack.Protected guard={session.status === 'signed-out'} redirectTo={signedIn ? 'partner-pairing' : 'index'}>
          <Stack.Screen name="create-account" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn} redirectTo="index">
          <Stack.Screen name="partner-pairing" />
          <Stack.Screen name="character-customization" />
          <Stack.Screen name="session" />
        </Stack.Protected>
        <Stack.Screen name="dev/chibi" />
        <Stack.Screen name="dev/chibi-artwork" />
      </Stack>
    </CharacterDraftProvider>
  );
}

export default function RootLayout() {
  const { mode, colors } = useTheme();
  const baseTheme = mode === 'dark' ? DarkTheme : DefaultTheme;

  return (
    <ThemeProvider
      value={{
        ...baseTheme,
        colors: {
          ...baseTheme.colors,
          primary: colors.accent,
          background: colors.background,
          card: colors.surface,
          text: colors.text,
          border: colors.border,
        },
      }}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <AuthProvider>
        <AuthStack />
      </AuthProvider>
    </ThemeProvider>
  );
}
