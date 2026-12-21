import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type LayoutChangeEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CozyMeadow, Tokens } from '@/shared/theme';

import { AuthForm } from './auth-form';
import { AuthIcon } from './auth-icon';

const loginMeadow = require('@/assets/authentication/login-meadow.png');
const partnersDayMeadow = require('@/assets/authentication/create-account-partners-day.png');
const paperTexture = require('@/assets/authentication/scrapbook-paper.png');
const leftDaisies = require('@/assets/authentication/layered-paper-left.png');
const rightDaisies = require('@/assets/authentication/layered-paper-right.png');

const { colors, controls, layout, typography } = CozyMeadow;
const meadowHeightRatio = 1846 / 852;
// The picnic blanket ends around 710px from the top of the Login artwork.
const picnicBottomRatio = 710 / 1846;
// The lower edge of the activity cards is at about 624px in the source image.
const partnersDayCardsHeightRatio = 624 / 852;
const floralHeight = 32;
const keyboardBehavior = Platform.select<'padding' | 'height'>({ ios: 'padding', android: 'height' });
const keyboardDismissMode = Platform.OS === 'ios' ? 'interactive' : 'none';

type SceneViewport = { width: number; height: number; keyboardReduced: boolean };

export function AuthScreen({ registration = false }: { registration?: boolean }) {
  const [backFocused, setBackFocused] = useState(false);
  const [viewport, setViewport] = useState<SceneViewport | null>(null);
  const [loginViewportHeight, setLoginViewportHeight] = useState<number | null>(null);
  const insets = useSafeAreaInsets();
  const sceneWidth = Math.min(viewport?.width ?? 0, layout.maxWidth);
  const sceneHeight = Math.max(viewport?.height ?? 0, sceneWidth * meadowHeightRatio);
  const picnicBottom = Math.max(insets.top, sceneHeight * picnicBottomRatio);
  const heading = (
    <View style={styles.heading}>
      <Text accessibilityRole="header" style={styles.title}>{registration ? 'Create account' : 'Welcome back'}</Text>
      <Text style={styles.subtitle}>
        {registration ? 'A little space for the two of you.' : 'Stay close, even from afar.'}
      </Text>
    </View>
  );

  function measureViewport({ nativeEvent: { layout: { width, height } } }: LayoutChangeEvent) {
    if (width <= 0 || height <= 0) return;
    const editing = Platform.OS === 'web'
      ? document.activeElement?.tagName === 'INPUT'
      : Keyboard.isVisible() || Boolean(TextInput.State.currentlyFocusedInput());

    setViewport((previous) => {
      if (previous?.width === width) {
        // Focus can end before the keyboard finishes restoring the viewport.
        if (height < previous.height && (editing || previous.keyboardReduced)) {
          return previous.keyboardReduced ? previous : { ...previous, keyboardReduced: true };
        }
        if (height === previous.height && !previous.keyboardReduced) return previous;
      }
      return { width, height, keyboardReduced: false };
    });
  }

  return (
    <View style={styles.screen} onLayout={measureViewport}>
      <StatusBar style="dark" />
      <View style={styles.frame}>
        {viewport && (
          <Image
            source={registration ? partnersDayMeadow : loginMeadow}
            contentFit="cover"
            contentPosition="top"
            accessible={false}
            pointerEvents="none"
            style={[styles.artwork, { height: registration ? sceneWidth * meadowHeightRatio : sceneHeight }]}
          />
        )}
        <KeyboardAvoidingView style={styles.foreground} behavior={keyboardBehavior}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={keyboardDismissMode}
            onLayout={registration ? undefined : ({ nativeEvent }) => setLoginViewportHeight(nativeEvent.layout.height)}
            showsVerticalScrollIndicator={false}>
            {viewport && (registration ? (
              <View style={[styles.scene, { minHeight: viewport.height }]}>
                <View style={[
                  styles.registrationArtworkSpace,
                  { minHeight: sceneWidth * partnersDayCardsHeightRatio + Tokens.spacing.medium },
                ]}>
                  <Link href="/" replace asChild>
                    <Pressable
                      accessibilityLabel="Back to Login"
                      onFocus={() => setBackFocused(true)}
                      onBlur={() => setBackFocused(false)}
                      style={StyleSheet.flatten([
                        styles.back, { top: insets.top + Tokens.spacing.small, left: insets.left + layout.contentInset },
                        backFocused && controls.focusRing,
                      ])}>
                      <AuthIcon name="back" color={colors.text} />
                    </Pressable>
                  </Link>
                </View>
                <View style={[
                  styles.registrationSheet,
                  {
                    minHeight: viewport.height * 0.56,
                    paddingBottom: insets.bottom + Tokens.spacing.medium,
                    paddingLeft: insets.left + Tokens.spacing.large,
                    paddingRight: insets.right + Tokens.spacing.large,
                  },
                ]}>
                  {heading}
                  <AuthForm registration />
                </View>
              </View>
            ) : (
              <View style={[
                styles.scene,
                styles.loginScene,
                {
                  minHeight: loginViewportHeight ?? viewport.height,
                  paddingTop: picnicBottom + Tokens.spacing.medium,
                  paddingBottom: insets.bottom + Tokens.spacing.medium,
                  paddingLeft: insets.left,
                  paddingRight: insets.right,
                },
              ]}>
                <View style={[controls.panel, styles.card]}>
                  <View accessible={false} pointerEvents="none" style={[StyleSheet.absoluteFill, styles.paperArtwork]}>
                    <Image source={paperTexture} contentFit="fill" accessible={false} style={styles.paperTexture} />
                    <Image source={leftDaisies} accessible={false} style={[styles.daisies, styles.leftDaisies]} />
                    <Image source={rightDaisies} accessible={false} style={[styles.daisies, styles.rightDaisies]} />
                  </View>
                  {heading}
                  <AuthForm registration={false} />
                </View>
              </View>
            ))}
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.sky },
  frame: {
    flex: 1,
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
    backgroundColor: colors.meadow,
    overflow: 'hidden',
  },
  artwork: { position: 'absolute', top: 0, left: 0, right: 0 },
  foreground: { flex: 1 },
  scene: { alignItems: 'stretch' },
  loginScene: { justifyContent: 'center' },
  back: {
    position: 'absolute',
    zIndex: 1,
    width: layout.actionHeight,
    height: layout.actionHeight,
    borderRadius: layout.actionHeight / 2,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    gap: Tokens.spacing.medium,
    paddingTop: Tokens.spacing.large,
    paddingBottom: floralHeight,
    backgroundColor: '#FFF2DC',
    boxShadow: '0 4px 14px rgba(74, 65, 44, 0.17)',
  },
  paperArtwork: {
    borderRadius: layout.panelRadius - 1,
    overflow: 'hidden',
  },
  // Oversize the texture so only the interior of the existing paper asset is visible.
  paperTexture: {
    position: 'absolute',
    left: '-12%',
    top: '-12%',
    width: '124%',
    height: '124%',
    opacity: 0.4,
  },
  daisies: { position: 'absolute', bottom: 0, height: floralHeight, aspectRatio: 182 / 127 },
  leftDaisies: { left: 0 },
  rightDaisies: { right: 0 },
  registrationArtworkSpace: { flexGrow: 1 },
  registrationSheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingTop: Tokens.spacing.large,
    justifyContent: 'center',
    gap: Tokens.spacing.medium,
  },
  heading: { gap: layout.smallGap },
  title: {
    ...typography.heading,
    fontSize: 26,
    fontWeight: '700',
    lineHeight: 32,
    color: colors.text,
    textAlign: 'center',
  },
  subtitle: { ...typography.note, color: colors.secondaryText, textAlign: 'center' },
});
