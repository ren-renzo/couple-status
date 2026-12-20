import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View, type TextInput } from 'react-native';

import { Tokens } from '@/shared/theme';

import { AuthColors } from './auth.colors';
import { AuthField } from './auth-field';
import { AuthIcon } from './auth-icon';
import { AUTHENTICATION_UNAVAILABLE } from './auth.service';
import { validateLogin, validateRegistration, type AuthFieldName, type RegistrationForm } from './auth.validation';

const roseButton = require('@/assets/authentication/rose-button.png');
const emptyForm: RegistrationForm = { displayName: '', email: '', password: '', confirmPassword: '' };

export function AuthForm({ registration }: { registration: boolean }) {
  const [form, setForm] = useState(emptyForm);
  const [attempted, setAttempted] = useState(false);
  const [showNotice, setShowNotice] = useState(false);
  const [focusedButton, setFocusedButton] = useState<'submit' | 'alternate' | null>(null);
  const nameInput = useRef<ComponentRef<typeof TextInput>>(null);
  const emailInput = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);
  const confirmInput = useRef<ComponentRef<typeof TextInput>>(null);
  const errors = registration ? validateRegistration(form) : validateLogin(form);

  function updateField(field: AuthFieldName, value: string) {
    setForm((previous) => ({ ...previous, [field]: value }));
    setShowNotice(false);
  }

  function submit() {
    if (showNotice) return;
    setAttempted(true);

    if (errors.displayName) {
      nameInput.current?.focus();
    } else if (errors.email) {
      emailInput.current?.focus();
    } else if (errors.password) {
      passwordInput.current?.focus();
    } else if (errors.confirmPassword) {
      confirmInput.current?.focus();
    } else {
      Keyboard.dismiss();
      // Manual integration starts here. Pass email.trim(), password, and (for
      // registration) displayName.trim() to the service. Confirmation stays local.
      setShowNotice(true);
    }
  }

  return (
    <View style={styles.form}>
      <View style={styles.fields}>
        {registration && (
          <AuthField
            ref={nameInput}
            name="displayName"
            label="Display name"
            hint="How you'll appear to your partner."
            error={attempted ? errors.displayName : undefined}
            value={form.displayName}
            onChangeText={(value) => updateField('displayName', value)}
            autoCapitalize="words"
            autoComplete="nickname"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => emailInput.current?.focus()}
          />
        )}
        <AuthField
          ref={emailInput}
          name="email"
          label="Email"
          error={attempted ? errors.email : undefined}
          value={form.email}
          onChangeText={(value) => updateField('email', value)}
          inputMode="email"
          autoComplete="email"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordInput.current?.focus()}
        />
        <AuthField
          ref={passwordInput}
          name="password"
          label="Password"
          error={attempted ? errors.password : undefined}
          value={form.password}
          onChangeText={(value) => updateField('password', value)}
          autoComplete={registration ? 'new-password' : 'current-password'}
          returnKeyType={registration ? 'next' : 'done'}
          submitBehavior="submit"
          onSubmitEditing={registration ? () => confirmInput.current?.focus() : submit}
          password
        />
        {registration && (
          <AuthField
            ref={confirmInput}
            name="confirmPassword"
            label="Confirm password"
            error={attempted ? errors.confirmPassword : undefined}
            value={form.confirmPassword}
            onChangeText={(value) => updateField('confirmPassword', value)}
            autoComplete="new-password"
            returnKeyType="done"
            submitBehavior="submit"
            onSubmitEditing={submit}
            password
          />
        )}
      </View>

      {!registration && (
        <View style={styles.loginOptions}>
          <View style={styles.optionRow}>
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: false, disabled: true }} disabled style={styles.option}>
              <View style={styles.checkbox} />
              <Text style={styles.optionText}>Remember me</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityState={{ disabled: true }} disabled style={styles.option}>
              <Text style={styles.optionText}>Forgot password?</Text>
            </Pressable>
          </View>
          <Text style={styles.optionNote}>Both options are unavailable in this preview.</Text>
        </View>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: showNotice }}
        disabled={showNotice}
        onFocus={() => setFocusedButton('submit')}
        onBlur={() => setFocusedButton(null)}
        onPress={submit}
        style={({ pressed }) => [
          styles.button,
          styles.primary,
          showNotice && styles.disabled,
          focusedButton === 'submit' && styles.focused,
          pressed && styles.pressed,
        ]}>
        {!showNotice && (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Image source={roseButton} contentFit="fill" style={StyleSheet.absoluteFill} />
            <View style={styles.buttonSheen} />
            <View style={styles.leadingSparkle}><AuthIcon name="sparkle" color="#FFDCE7" size={10} /></View>
            <View style={styles.trailingSparkle}><AuthIcon name="sparkle" color="#FFDCE7" size={12} /></View>
          </View>
        )}
        <View style={styles.buttonLabel}>
          <AuthIcon name="heart" color={showNotice ? AuthColors.secondary : AuthColors.white} />
          <Text style={[styles.primaryText, showNotice && styles.disabledText]}>
            {registration ? 'Create Account' : 'Log In'}
          </Text>
        </View>
      </Pressable>
      {showNotice && (
        <Text role="status" accessibilityLiveRegion="polite" style={styles.notice}>
          {AUTHENTICATION_UNAVAILABLE}
        </Text>
      )}

      <View style={styles.alternate}>
        <Text style={styles.alternatePrompt}>
          {registration ? 'Already have an account?' : 'New to Couple Widget?'}
        </Text>
        <Link href={registration ? '/' : '/create-account'} replace={registration} asChild>
          <Pressable
            onFocus={() => setFocusedButton('alternate')}
            onBlur={() => setFocusedButton(null)}
            style={StyleSheet.flatten([styles.button, styles.secondary, focusedButton === 'alternate' && styles.focused])}>
            <View style={styles.buttonLabel}>
              <AuthIcon name={registration ? 'signIn' : 'addPerson'} color={AuthColors.text} />
              <Text style={styles.secondaryText}>{registration ? 'Log In' : 'Create Account'}</Text>
            </View>
          </Pressable>
        </Link>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 10 },
  fields: { gap: 8 },
  loginOptions: { gap: 3 },
  optionRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 5 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  checkbox: { width: 14, height: 14, borderRadius: 4, borderWidth: 1, borderColor: AuthColors.fieldBorder },
  optionText: { color: AuthColors.muted, fontSize: 13, lineHeight: 19, fontWeight: '600' },
  optionNote: { color: AuthColors.secondary, fontSize: 12, lineHeight: 16 },
  button: {
    minHeight: 44,
    paddingHorizontal: Tokens.spacing.medium,
    paddingVertical: 8,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    borderColor: AuthColors.outline,
    backgroundColor: AuthColors.outline,
    boxShadow: '0 3px 5px rgba(104, 39, 69, 0.2)',
    overflow: 'hidden',
  },
  buttonSheen: {
    ...StyleSheet.absoluteFill,
    margin: 1,
    borderRadius: 24,
    borderTopWidth: 2,
    borderTopColor: '#FFD2DE',
    borderBottomWidth: 1,
    borderBottomColor: '#E986A0',
  },
  leadingSparkle: { position: 'absolute', left: 13, top: 13 },
  trailingSparkle: { position: 'absolute', right: 12, bottom: 12 },
  buttonLabel: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  primaryText: { flexShrink: 1, color: AuthColors.white, fontSize: 16, lineHeight: 22, fontWeight: '700', textAlign: 'center' },
  disabled: { backgroundColor: AuthColors.disabled, borderColor: AuthColors.fieldBorder, boxShadow: 'none' },
  disabledText: { color: AuthColors.secondary },
  secondary: { borderColor: AuthColors.outline, backgroundColor: AuthColors.field },
  secondaryText: { flexShrink: 1, color: AuthColors.text, fontSize: 15, lineHeight: 20, fontWeight: '700', textAlign: 'center' },
  focused: { boxShadow: `0 0 0 2px ${AuthColors.card}, 0 0 0 4px ${AuthColors.focus}` },
  pressed: { opacity: 0.8 },
  notice: {
    textAlign: 'center',
    color: AuthColors.text,
    backgroundColor: AuthColors.field,
    borderRadius: Tokens.radius.medium,
    padding: Tokens.spacing.small,
    fontSize: 14,
    lineHeight: 20,
  },
  alternate: { gap: Tokens.spacing.small },
  alternatePrompt: { color: AuthColors.secondary, textAlign: 'center', fontSize: 13, lineHeight: 18 },
});
