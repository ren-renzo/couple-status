import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Image } from 'expo-image';
import { Link, Redirect } from 'expo-router';
import { AppState, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuthIcon } from '@/features/authentication/auth-icon';
import { useAuth } from '@/features/authentication/session-provider';
import type { CharacterConfig } from '@/features/character/customization/character-config';
import { AtomicStandingCharacter } from '@/features/character/customization/standing-character';
import { CozyMeadow } from '@/shared/theme';

import { copyPairingCode } from './copy-pairing-code';
import { getPairingCode, getPairingStatus, isPairingCode, submitPairingCode, type PairingStatus } from './pairing.service';

const meadow = require('@/assets/pairing/pairing-meadow.png');
const successMeadow = require('@/assets/pairing/pairing-success-meadow.png');
const { colors, controls, layout, typography } = CozyMeadow;
const pollEvery = 5000;
const ignoreFailure = () => {};

function Action({ title, onPress, secondary = false, disabled = false }: {
  title: string; onPress: () => void; secondary?: boolean; disabled?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={[controls.button, secondary ? controls.secondary : controls.primary, disabled && controls.disabled]}>
    <Text style={[styles.button, !secondary && !disabled && styles.onPrimary]}>{title}</Text>
  </Pressable>;
}

function Digits({ value, onChange, onSubmit }: { value: string; onChange?: (value: string) => void; onSubmit?: () => void }) {
  const [cursor, setCursor] = useState<number>();
  return (
    <View style={styles.digitRow}>
      <View pointerEvents="none" style={styles.digits} aria-hidden={!!onChange}
        accessible={!onChange} accessibilityLabel={onChange ? undefined : `Pairing code ${value.split('').join(' ')}`}>
        {Array.from({ length: 6 }, (_, index) => (
          <View key={index} style={[styles.cell, cursor === index && controls.focusRing]}><Text style={styles.digit}>{value[index] ?? ' '}</Text></View>
        ))}
      </View>
      {onChange && <TextInput accessibilityLabel="Partner’s six-digit code" value={value} onChangeText={text => onChange(text.replace(/[^0-9]/g, '').slice(0, 6))}
        inputMode="numeric" keyboardType="number-pad" maxLength={32} autoCorrect={false}
        onFocus={() => setCursor(Math.min(5, value.length))} onBlur={() => setCursor(undefined)}
        onSelectionChange={({ nativeEvent }) => setCursor(Math.min(5, nativeEvent.selection.start))}
        onSubmitEditing={onSubmit} style={[StyleSheet.absoluteFill, styles.codeInput]} />}
    </View>
  );
}

function Chibi({ character, centerX, groundY, size, label }: {
  character: CharacterConfig; centerX: number; groundY: number; size: number; label: string;
}) {
  return <View accessible accessibilityRole="image" accessibilityLabel={label} pointerEvents="none"
    style={{ position: 'absolute', left: centerX - size / 2, top: groundY - size * 448 / 512 }}>
    <AtomicStandingCharacter character={character} size={size} retry={0} onFailure={ignoreFailure} />
  </View>;
}

export function PairingScreen() {
  const { authenticatedFetch } = useAuth();
  const [status, setStatus] = useState<PairingStatus>();
  const [resume, setResume] = useState(false);
  const [mode, setMode] = useState<'enter' | 'generate'>('enter');
  const [input, setInput] = useState('');
  const [code, setCode] = useState<{ value: string; deadline: number }>();
  const [clock, setClock] = useState(Date.now);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [syncError, setSyncError] = useState('');
  const [copied, setCopied] = useState(false);
  const [manualCopy, setManualCopy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [active, setActive] = useState(AppState.currentState == null || AppState.currentState === 'active');
  const sawUnpaired = useRef(false);
  const action = useRef<AbortController | null>(null);
  const readStatus = useEffectEvent((signal: AbortSignal) => getPairingStatus(authenticatedFetch, signal));
  const complete = status?.status === 'paired' || status?.status === 'needs-character';
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const frameWidth = Math.min(width, layout.maxWidth);
  const scale = frameWidth / 852;

  useEffect(() => () => action.current?.abort(), []);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', next => setActive(next === 'active'));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!active || complete) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const next = await readStatus(controller.signal);
        if (controller.signal.aborted) return;
        if (next.status === 'paired' && !sawUnpaired.current) setResume(true);
        if (next.status === 'unpaired') sawUnpaired.current = true;
        setSyncError('');
        setStatus(previous => previous?.status === 'paired' ? previous : next);
        if (next.status === 'unpaired') timer = setTimeout(poll, pollEvery);
      } catch (error) {
        if (controller.signal.aborted) return;
        setSyncError(error instanceof Error ? error.message : 'Could not check pairing status.');
        if (sawUnpaired.current) timer = setTimeout(poll, pollEvery * 2);
      }
    }
    void poll();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [active, complete, refresh]);

  useEffect(() => {
    if (!code || !active || complete) return;
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [code, active, complete]);

  async function perform(work: (signal: AbortSignal) => Promise<void>) {
    if (action.current) return;
    const controller = new AbortController();
    action.current = controller;
    setBusy(true);
    setActionError('');
    setCopied(false);
    setManualCopy(false);
    try {
      await work(controller.signal);
    } catch (error) {
      if (!controller.signal.aborted) setActionError(error instanceof Error ? error.message : 'Pairing failed. Try again.');
    } finally {
      if (action.current === controller) {
        action.current = null;
        if (!controller.signal.aborted) setBusy(false);
      }
    }
  }

  function generate(replace: boolean) {
    void perform(async signal => {
      const result = (replace ? null : await getPairingCode(authenticatedFetch, signal)) ??
        await getPairingCode(authenticatedFetch, signal, true);
      if (!signal.aborted && result) {
        const now = Date.now();
        setClock(now);
        setCode({ value: result.code, deadline: now + Date.parse(result.expiresAt) - Date.parse(result.serverTime) });
      }
    });
  }

  function connect() {
    if (!isPairingCode(input)) { setActionError('Enter all six digits.'); return; }
    Keyboard.dismiss();
    void perform(async signal => {
      const next = await submitPairingCode(authenticatedFetch, signal, input);
      if (!signal.aborted) setStatus(next);
    });
  }

  const remaining = code ? Math.max(0, Math.ceil((code.deadline - clock) / 1000)) : 0;
  async function copy() {
    if (!code || Date.now() >= code.deadline) return;
    try { await copyPairingCode(code.value); setCopied(true); setManualCopy(false); setActionError(''); }
    catch { setManualCopy(true); setActionError('Select the displayed code to copy it manually.'); }
  }

  if (status?.status === 'needs-character') return <Redirect href="/character-customization" />;
  if (resume && status?.status === 'paired') return <Redirect href="/session" />;
  const paired = status?.status === 'paired';
  const artwork = paired ? successMeadow : meadow;
  const caption = paired ? "You're paired!" : 'Pair with your partner';
  const subtitle = paired ? 'Your little world is now shared.' : 'Stay close, even from afar.';
  const heroHeight = Math.max((paired ? 1020 : 812) * scale, insets.top + 195);

  return <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.root}>
    <View style={[styles.frame, { width: frameWidth }]}>
      <Image source={artwork} accessible={false} pointerEvents="none" contentFit="contain"
        style={[styles.background, { width: frameWidth, height: 1846 * scale }]} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}>
        <View style={{ height: heroHeight }}>
          {!paired && <>
            <Link href="/session" replace asChild><Pressable accessibilityLabel="Back" style={StyleSheet.flatten([styles.back, { top: insets.top + 8 }])}>
              <AuthIcon name="back" size={20} color={colors.text} />
            </Pressable></Link>
            <View style={[styles.heroTitle, { top: Math.max(insets.top + 62, 140 * scale) }]}>
              <Text accessibilityRole="header" style={styles.title}>{caption}</Text>
              <Text style={styles.subtitle}>{subtitle}</Text>
            </View>
          </>}
          {status && <Chibi character={status.character} centerX={(paired ? 313 : 231) * scale}
            groundY={(paired ? 915 : 675) * scale} size={(paired ? 351 : 306) * scale} label="Your chibi" />}
          {paired && <Chibi character={status.partner.character} centerX={534 * scale} groundY={915 * scale}
            size={351 * scale} label={`${status.partner.displayName}’s chibi`} />}
        </View>
        <View style={[controls.panel, styles.panel]}>
          {paired ? <>
            <Text accessibilityRole="header" style={[styles.title, styles.successTitle]}>{caption}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
            <Link href="/session" replace style={StyleSheet.flatten([styles.home, styles.onPrimary])}>Go to Home</Link>
          </> : status?.status === 'unpaired' ? <>
            <View style={styles.segments} accessibilityRole="tablist">
              {(['enter', 'generate'] as const).map(item => <Pressable key={item} accessibilityRole="tab"
                accessibilityState={{ selected: mode === item }} onPress={() => {
                  if (mode === item || busy) return;
                  setMode(item); setActionError('');
                  if (item === 'generate') generate(false);
                }} style={[styles.segment, mode === item && controls.primary]}>
                <Text style={[styles.button, mode === item && styles.onPrimary]}>{item === 'enter' ? 'Enter code' : 'Generate code'}</Text>
              </Pressable>)}
            </View>
            {mode === 'enter' ? <>
              <Text style={styles.panelHeading}>Enter partner’s code</Text>
              <Digits value={input} onChange={value => { setInput(value); setActionError(''); }} onSubmit={connect} />
              <Text style={styles.subtitle}>Ask your partner for their code.</Text>
              <Action title={busy ? 'Pairing…' : 'Pair account'} onPress={connect} disabled={busy} />
            </> : <>
              <Text style={styles.panelHeading}>Your pairing code</Text>
              {remaining > 0 && code ? <>
                <Digits value={code.value} />
                <Text style={styles.subtitle}>Expires in {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}</Text>
                <Action title={copied ? 'Copied' : 'Copy code'} onPress={() => void copy()} secondary disabled={busy} />
                {manualCopy && <Text selectable style={styles.selectable}>{code.value}</Text>}
              </> : <Text style={styles.subtitle}>{busy ? 'Getting a code…' : code ? 'This code has expired.' : 'Generate a code to share with your partner.'}</Text>}
              <Action title="Generate new code" onPress={() => generate(true)} secondary disabled={busy} />
              <Text style={styles.subtitle}>Waiting for your partner…</Text>
            </>}
          </> : !syncError && <Text role="status" style={styles.subtitle}>Checking your pairing status…</Text>}
          {!!actionError && <Text role="alert" style={styles.error}>{actionError}</Text>}
          {!!syncError && !paired && <>
            <Text role="alert" style={styles.error}>{syncError}</Text>
            <Action title="Retry status check" onPress={() => { setSyncError(''); setRefresh(value => value + 1); }} secondary />
          </>}
        </View>
      </ScrollView>
    </View>
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.meadow, alignItems: 'center' },
  frame: { flex: 1, backgroundColor: colors.meadow },
  background: { position: 'absolute', left: 0, top: 0 },
  heroTitle: { position: 'absolute', left: 14, right: 14, alignItems: 'center', gap: 4 },
  back: { position: 'absolute', left: 14, width: layout.actionHeight, height: layout.actionHeight, borderRadius: 24,
    backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  title: { ...typography.heading, color: colors.text, fontSize: 26, lineHeight: 34, textAlign: 'center' },
  successTitle: { fontSize: 32, lineHeight: 42 },
  subtitle: { ...typography.note, color: colors.secondaryText, textAlign: 'center', fontSize: 15, lineHeight: 21 },
  panel: { gap: 13, marginHorizontal: 12 },
  panelHeading: { ...typography.button, color: colors.text, fontSize: 19, lineHeight: 26 },
  segments: { flexDirection: 'row', borderWidth: 1, borderColor: colors.fieldBorder, borderRadius: layout.controlRadius,
    backgroundColor: colors.field, overflow: 'hidden' },
  segment: { flex: 1, minHeight: layout.actionHeight, borderRadius: layout.controlRadius, alignItems: 'center', justifyContent: 'center' },
  button: { ...typography.button, color: colors.text, textAlign: 'center' },
  onPrimary: { color: colors.onPrimary },
  digitRow: { position: 'relative' },
  digits: { flexDirection: 'row', gap: 5 },
  cell: { flex: 1, minHeight: 47, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.field, borderWidth: 1, borderColor: colors.fieldBorder, borderRadius: layout.controlRadius },
  digit: { ...typography.button, fontSize: 22, lineHeight: 30, color: colors.text },
  codeInput: { color: 'transparent', backgroundColor: 'transparent', fontSize: 22, opacity: 0.02 },
  selectable: { ...typography.note, textAlign: 'center', color: colors.secondaryText, marginTop: 3 },
  error: { ...typography.note, color: colors.error, textAlign: 'center' },
  home: { ...typography.button, backgroundColor: colors.primary, borderRadius: layout.controlRadius, paddingVertical: 12, textAlign: 'center' },
});
