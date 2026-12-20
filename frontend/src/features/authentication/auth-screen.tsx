import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type LayoutChangeEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Tokens } from '@/shared/theme';

import { AuthColors } from './auth.colors';
import { AuthForm } from './auth-form';
import { AuthIcon } from './auth-icon';

const bedroom = require('@/assets/authentication/login-bedroom.png');
const twilight = require('@/assets/authentication/create-account-twilight.png');
const paper = require('@/assets/authentication/scrapbook-paper.png');
const binder = require('@/assets/authentication/binder-rings.png');
const paw = require('@/assets/authentication/paw-print.png');
const polaroid = require('@/assets/authentication/heart-polaroid.png');
const tape = require('@/assets/authentication/pink-tape.png');
const heart = require('@/assets/authentication/heart-accent.png');

const maxSceneWidth = 480;
const twilightHeightRatio = 1846 / 852;
const keyboardBehavior = Platform.select<'padding' | 'height'>({ ios: 'padding', android: 'height' });
const keyboardDismissMode = Platform.OS === 'ios' ? 'interactive' : 'none';

type SceneViewport = { width: number; height: number; keyboardReduced: boolean };

export function AuthScreen({ registration = false }: { registration?: boolean }) {
  const [backFocused, setBackFocused] = useState(false);
  const [viewport, setViewport] = useState<SceneViewport | null>(null);
  const insets = useSafeAreaInsets();
  const sceneWidth = Math.min(viewport?.width ?? 0, maxSceneWidth);
  const sceneHeight = Math.max(viewport?.height ?? 0, sceneWidth * (registration ? twilightHeightRatio : 1.9));
  const sceneTop = Math.max(insets.top + Tokens.spacing.small, sceneHeight * (registration ? 0.165 : 0.365));
  const paperHeight = sceneHeight * (registration ? 0.535 : 0.56);
  const bottomSpace = registration ? sceneHeight * 0.17 : Tokens.spacing.large;
  const heading = registration ? 'Create Account' : 'Welcome Back';
  const caption = registration ? 'Start your shared space together.' : 'Continue your journey together.';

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

  const introduction = (
    <View style={styles.introduction}>
      <View style={styles.headingRow}>
        <Text accessibilityRole="header" style={[styles.title, registration && styles.onDark]}>{heading}</Text>
        <AuthIcon name="heart" color={registration ? AuthColors.roseLight : AuthColors.outline} size={19} />
      </View>
      <Text style={[styles.caption, registration && styles.onDark]}>{caption}</Text>
    </View>
  );

  return (
    <View style={styles.screen} onLayout={measureViewport}>
      <StatusBar style="light" />
      <View style={styles.frame}>
        {viewport && (
          <Image
            source={registration ? twilight : bedroom}
            contentFit="cover"
            contentPosition={registration ? 'center' : 'top'}
            accessible={false}
            pointerEvents="none"
            style={[styles.artwork, { height: sceneHeight }]}
          />
        )}
        <KeyboardAvoidingView style={styles.foreground} behavior={keyboardBehavior}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={keyboardDismissMode}
            showsVerticalScrollIndicator={false}>
            {viewport && <View style={[
              styles.scene,
              {
                minHeight: sceneHeight,
                paddingTop: sceneTop,
                paddingBottom: Math.max(insets.bottom + Tokens.spacing.small, bottomSpace),
                paddingLeft: insets.left,
                paddingRight: insets.right,
              },
            ]}>
              {registration && (
                <>
                  <Link href="/" replace asChild>
                    <Pressable
                      accessibilityLabel="Back to Login"
                      onFocus={() => setBackFocused(true)}
                      onBlur={() => setBackFocused(false)}
                      style={StyleSheet.flatten([
                        styles.back, { top: insets.top + Tokens.spacing.small, left: insets.left + Tokens.spacing.medium },
                        backFocused && styles.backFocused,
                      ])}>
                      <AuthIcon name="back" color={AuthColors.text} />
                    </Pressable>
                  </Link>
                  <View style={styles.registrationIntroduction}>{introduction}</View>
                </>
              )}
              <View style={[styles.card, { minHeight: paperHeight }]}>
                <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
                  <Image source={paper} contentFit="fill" style={StyleSheet.absoluteFill} />
                  {registration ? (
                    <>
                      <Image source={tape} contentFit="contain" style={styles.tape} />
                      <Image source={heart} contentFit="contain" style={styles.heartAccent} />
                    </>
                  ) : (
                    <>
                      <Image source={binder} contentFit="contain" style={styles.binder} />
                      <Image source={paw} contentFit="contain" style={[styles.paw, styles.leftPaw]} />
                      <Image source={paw} contentFit="contain" style={[styles.paw, styles.rightPaw]} />
                      <Image source={polaroid} contentFit="contain" style={styles.polaroid} />
                    </>
                  )}
                </View>
                {!registration && introduction}
                <AuthForm registration={registration} />
              </View>
            </View>}
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: AuthColors.desktop },
  frame: {
    flex: 1,
    width: '100%',
    maxWidth: maxSceneWidth,
    alignSelf: 'center',
    backgroundColor: AuthColors.backdrop,
    overflow: 'hidden',
  },
  artwork: { position: 'absolute', top: 0, left: 0, right: 0 },
  foreground: { flex: 1 },
  scene: { alignItems: 'stretch' },
  back: {
    position: 'absolute',
    zIndex: 1,
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: AuthColors.fieldBorder,
    backgroundColor: AuthColors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backFocused: { boxShadow: `0 0 0 2px ${AuthColors.white}` },
  card: {
    marginHorizontal: Tokens.spacing.medium,
    paddingHorizontal: Tokens.spacing.large + 4,
    paddingVertical: Tokens.spacing.large + 4,
    gap: Tokens.spacing.medium,
    justifyContent: 'center',
  },
  binder: { position: 'absolute', top: -10, width: 70, height: 27, alignSelf: 'center' },
  paw: { position: 'absolute', top: -1, width: 27, height: 26 },
  leftPaw: { left: '18%', transform: [{ rotate: '-18deg' }] },
  rightPaw: { right: '18%', transform: [{ rotate: '15deg' }] },
  polaroid: { position: 'absolute', right: -8, bottom: 4, width: 64, height: 64 },
  tape: { position: 'absolute', top: -5, width: 105, height: 30, alignSelf: 'center' },
  heartAccent: { position: 'absolute', top: -11, right: 9, width: 41, height: 41 },
  introduction: { alignItems: 'center', gap: 3, paddingHorizontal: 4 },
  registrationIntroduction: { marginHorizontal: Tokens.spacing.medium, marginBottom: Tokens.spacing.large },
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  title: {
    flexShrink: 1,
    fontFamily: Platform.select({ ios: 'ui-rounded', web: 'ui-rounded, system-ui, sans-serif' }),
    fontSize: 25,
    lineHeight: 31,
    fontWeight: '800',
    color: AuthColors.text,
    textAlign: 'center',
  },
  caption: { color: AuthColors.secondary, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  onDark: {
    color: AuthColors.white,
    textShadowColor: AuthColors.backdrop,
    textShadowRadius: 3,
    textShadowOffset: { width: 0, height: 1 },
  },
});
