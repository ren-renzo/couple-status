import { useEffect, useState } from 'react';
import { Image } from 'expo-image';
import { Link, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuthIcon } from '@/features/authentication/auth-icon';
import { CozyMeadow, Tokens } from '@/shared/theme';

import { groundY } from '../artwork/catalog';
import { stageSize } from '../model';
import { useCharacterDraft } from './character-draft';
import { CustomizationOptions, CustomizationTabs, type Category } from './customization-options';
import { AtomicStandingCharacter } from './standing-character';

const room = require('@/assets/characters/customization/customization-room.png');
const { colors, controls, layout, typography } = CozyMeadow;

export function CharacterCustomizationScreen() {
  const { character, loadStatus, retryLoad, saveStatus, savedSelection, saveMessage, save } = useCharacterDraft();
  const router = useRouter();
  const [continueAfterSave, setContinueAfterSave] = useState(false);
  const [category, setCategory] = useState<Category>('Body');
  const [previewFailed, setPreviewFailed] = useState(false);
  const [previewRetry, setPreviewRetry] = useState(0);
  const [measuredWidth, setMeasuredWidth] = useState<number>();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (continueAfterSave && savedSelection) router.replace('/partner-pairing');
  }, [continueAfterSave, savedSelection, router]);
  const frameWidth = measuredWidth ?? Math.min(width, layout.maxWidth);
  // Coordinates measured in the 852 × 1846 room illustration.
  const scale = frameWidth / 852;
  const roomHeight = 953 * scale;
  const stage = Math.round(frameWidth * 0.82);
  const characterTop = 878 * scale - stage * groundY / stageSize;
  const panelHeight = Math.max(172, height - roomHeight - 157 - insets.bottom);
  const ready = loadStatus === 'ready';
  const busy = loadStatus === 'loading' || saveStatus === 'saving';
  const disabled = busy || loadStatus === 'unauthorized';
  const status = loadStatus === 'error' ? 'Could not load your character. Try loading again.'
    : loadStatus === 'unauthorized' ? 'Sign in again to load your character.' : saveMessage;

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar style="dark" />
      <View style={styles.frame} onLayout={({ nativeEvent }) => setMeasuredWidth(nativeEvent.layout.width)}>
        <ScrollView style={styles.content} keyboardShouldPersistTaps="always" contentContainerStyle={styles.page}>
          <View style={[styles.room, { height: roomHeight }]}>
            <Image source={room} accessible={false} pointerEvents="none" contentFit="contain"
              style={[styles.roomArtwork, { height: 1846 * scale }]} />
            <View style={[styles.character, { top: characterTop }]}>
              {ready && <AtomicStandingCharacter size={stage} character={character} retry={previewRetry} onFailure={setPreviewFailed} />}
            </View>
            <View style={[styles.header, { paddingTop: insets.top + Tokens.spacing.medium }]}>
              <Link href="/session" replace asChild>
                <Pressable accessibilityLabel="Back" style={StyleSheet.flatten([
                  styles.back, { top: insets.top + Tokens.spacing.small, left: insets.left + 12 },
                ])}>
                  <AuthIcon name="back" size={20} color={colors.text} />
                </Pressable>
              </Link>
              <Text accessibilityRole="header" style={styles.title}>Create your chibi</Text>
              <Text style={styles.subtitle}>Make it look like you.</Text>
            </View>
          </View>
          <View style={[styles.panel, {
            paddingLeft: insets.left + Tokens.spacing.medium,
            paddingRight: insets.right + Tokens.spacing.medium,
          }]}>
            {ready && <CustomizationTabs selected={category} onSelect={setCategory} />}
            <ScrollView key={category} nestedScrollEnabled keyboardShouldPersistTaps="always"
              style={{ height: panelHeight }} contentContainerStyle={styles.options}>
              {ready && <CustomizationOptions category={category} />}
            </ScrollView>
          </View>
        </ScrollView>
        <View style={[styles.footer, {
          paddingLeft: insets.left + Tokens.spacing.medium,
          paddingRight: insets.right + Tokens.spacing.medium,
          paddingBottom: insets.bottom + Tokens.spacing.medium,
        }]}>
          {previewFailed && (
            <View style={styles.failure}>
              <Text accessibilityLiveRegion="polite" style={[styles.subtitle, styles.failureText]}>Could not update your chibi.</Text>
              <Pressable accessibilityRole="button" onPress={() => setPreviewRetry((count) => count + 1)}
                style={[controls.button, controls.secondary]}>
                <Text style={styles.subtitle}>Retry preview</Text>
              </Pressable>
            </View>
          )}
          <Pressable accessibilityRole="button" accessibilityState={{ disabled, busy }} disabled={disabled}
            onPress={loadStatus === 'error' ? retryLoad : async () => { setContinueAfterSave(await save()); }}
            style={({ pressed }) => [controls.button, controls.primary, (pressed || disabled) && styles.pressed]}>
            <Text style={styles.continue}>{loadStatus === 'loading' ? 'Loading character…' : loadStatus === 'error' ? 'Retry loading'
              : saveStatus === 'saving' ? 'Saving…' : 'Continue →'}</Text>
          </Pressable>
          {status && (
            <Text role="status" accessibilityLiveRegion="polite" style={styles.subtitle}>
              {status}
            </Text>
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.card },
  page: { flexGrow: 1 },
  frame: { flex: 1, alignSelf: 'center', width: '100%', maxWidth: layout.maxWidth, backgroundColor: '#E9B77B' },
  content: { flex: 1 },
  room: { overflow: 'hidden' },
  roomArtwork: { position: 'absolute', top: 0, left: 0, right: 0 },
  character: { position: 'absolute', alignSelf: 'center' },
  header: { alignItems: 'center', gap: 3, paddingHorizontal: 50 },
  back: {
    position: 'absolute', width: layout.actionHeight, height: layout.actionHeight, borderRadius: layout.actionHeight / 2,
    borderWidth: 1, borderColor: colors.cardBorder, backgroundColor: colors.card,
    alignItems: 'center', justifyContent: 'center', zIndex: 1,
  },
  title: { ...typography.heading, fontSize: 25, lineHeight: 31, color: colors.text, textAlign: 'center' },
  subtitle: { ...typography.note, color: colors.secondaryText, textAlign: 'center' },
  panel: {
    flexGrow: 1, marginTop: -3, borderTopLeftRadius: 32, borderTopRightRadius: 32,
    backgroundColor: colors.card, paddingTop: Tokens.spacing.medium, gap: Tokens.spacing.small,
  },
  options: { paddingTop: 2, paddingBottom: Tokens.spacing.medium },
  footer: { backgroundColor: colors.card, paddingTop: Tokens.spacing.small, gap: Tokens.spacing.small },
  failure: { flexDirection: 'row', gap: Tokens.spacing.small, alignItems: 'center' },
  failureText: { flex: 1 },
  continue: { ...typography.button, color: colors.onPrimary, fontWeight: '600' },
  pressed: { opacity: 0.8 },
});
