import { ActivityIndicator, Button, StyleSheet, Text } from 'react-native';
import { Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '@/shared/theme';

import { useAuth } from './session-provider';

export function SessionScreen() {
  const { session, restoreSession, signOut } = useAuth();
  const { colors } = useTheme();

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.surface }]}>
      {session.status === 'checking' && (
        <>
          <ActivityIndicator color={colors.accent} />
          <Text role="status" style={{ color: colors.text }}>Checking your session…</Text>
        </>
      )}
      {session.status === 'restore-error' && (
        <>
          <Text role="alert" style={{ color: colors.text }}>Could not restore your session.</Text>
          <Button title="Retry" onPress={() => void restoreSession()} />
          <Button title="Sign out" onPress={() => void signOut()} />
        </>
      )}
      {session.status === 'logout-error' && (
        <>
          <Text role="alert" style={{ color: colors.text }}>Could not clear the saved session.</Text>
          <Button title="Retry sign out" onPress={() => void signOut()} />
        </>
      )}
      {session.status === 'signed-in' && (
        <>
          <Text role="status" style={{ color: colors.text }}>Signed in as {session.user.displayName}</Text>
          <Link href="/character-customization" replace style={{ color: colors.text }}>Resume character customization</Link>
          <Button title="Sign out" onPress={() => void signOut()} />
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 12 },
});
