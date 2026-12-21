import { Link } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View, type TextInput } from 'react-native';

import { CozyMeadow, Tokens } from '@/shared/theme';

import { AuthField } from './auth-field';
import { login, register } from './auth.service';
import { validateLogin, validateRegistration, type AuthFieldName, type RegistrationForm } from './auth.validation';
import { useAuth } from './session-provider';

const { colors, controls, layout, typography } = CozyMeadow;
const emptyForm: RegistrationForm = { displayName: '', email: '', password: '', confirmPassword: '' };

export function AuthForm({ registration }: { registration: boolean }) {
  const { establishSession } = useAuth();
  const [form, setForm] = useState(emptyForm);
  const [attempted, setAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [accountCreated, setAccountCreated] = useState(false);
  const [focusedButton, setFocusedButton] = useState<'submit' | 'alternate' | null>(null);
  const submitLocked = useRef(false);
  const nameInput = useRef<ComponentRef<typeof TextInput>>(null);
  const emailInput = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);
  const confirmInput = useRef<ComponentRef<typeof TextInput>>(null);
  const errors = registration ? validateRegistration(form) : validateLogin(form);
  const submitDisabled = submitting;
  const fieldsDisabled = submitting || accountCreated;

  function updateField(field: AuthFieldName, value: string) {
    setForm((previous) => ({ ...previous, [field]: value }));
    setErrorMessage('');
  }

  async function submit() {
    if (submitLocked.current) return;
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
      submitLocked.current = true;
      Keyboard.dismiss();
      setSubmitting(true);
      setErrorMessage('');
      let created = accountCreated;
      let registrationAuthenticated = false;

      try {
        const email = form.email.trim();

        if (registration && !created) {
          await register({ displayName: form.displayName.trim(), email, password: form.password });
          created = true;
          setAccountCreated(true);
        }
        const { token } = await login({ email, password: form.password });
        setAttempted(false);
        if (!registration) setForm((previous) => ({ ...previous, password: '' }));
        await establishSession(token);
        if (registration) {
          registrationAuthenticated = true;
          setForm(emptyForm);
        }
      } catch (error) {
        if (created) {
          setErrorMessage('Account created. Could not sign in automatically. Retry or go to Log in.');
        } else if (error instanceof TypeError) {
          setErrorMessage('Cannot connect to the server.');
        } else {
          setErrorMessage(error instanceof Error ? error.message : 'Something went wrong.');
        }
      } finally {
        if (!registrationAuthenticated) submitLocked.current = false;
        setSubmitting(false);
      }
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
            hint="Visible to your partner"
            error={attempted ? errors.displayName : undefined}
            value={form.displayName}
            editable={!fieldsDisabled}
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
          editable={!fieldsDisabled}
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
          editable={!fieldsDisabled}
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
            editable={!fieldsDisabled}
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
        <View style={styles.optionRow}>
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: false, disabled: true }} disabled style={styles.option}>
            <View style={styles.checkbox} />
            <Text style={styles.optionText}>Remember me</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityState={{ disabled: true }} disabled style={styles.option}>
            <Text style={styles.optionText}>Forgot password?</Text>
          </Pressable>
        </View>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: submitDisabled, busy: submitting }}
        disabled={submitDisabled}
        onFocus={() => setFocusedButton('submit')}
        onBlur={() => setFocusedButton(null)}
        onPress={submit}
        style={({ pressed }) => [
          controls.button,
          submitDisabled ? controls.disabled : controls.primary,
          focusedButton === 'submit' && controls.focusRing,
          pressed && styles.pressed,
        ]}>
        <Text style={[styles.buttonText, submitDisabled ? styles.muted : styles.onPrimary]}>
          {registration
            ? (accountCreated ? (submitting ? 'Logging in…' : 'Retry sign-in') : (submitting ? 'Creating account…' : 'Sign up'))
            : (submitting ? 'Logging in…' : 'Log in')}
        </Text>
      </Pressable>
      {!!errorMessage && (
        <Text role="alert" accessibilityLiveRegion="polite" style={[styles.notice, styles.errorNotice]}>
          {errorMessage}
        </Text>
      )}

      <View style={styles.alternate}>
        <Text style={styles.alternatePrompt}>{registration ? 'Already have an account?' : 'New here?'}</Text>
        <Link href={registration ? '/' : '/create-account'} replace={registration} asChild>
          <Pressable
            onFocus={() => setFocusedButton('alternate')}
            onBlur={() => setFocusedButton(null)}
            style={StyleSheet.flatten([
              styles.inlineLink,
              focusedButton === 'alternate' && controls.focusRing,
            ])}>
            <Text style={styles.inlineLinkText}>{registration ? 'Log in' : 'Create account'}</Text>
          </Pressable>
        </Link>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: Tokens.spacing.small },
  fields: { gap: Tokens.spacing.small },
  optionRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 5 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  checkbox: { width: 14, height: 14, borderRadius: 4, borderWidth: 1, borderColor: colors.fieldBorder },
  optionText: { ...typography.note, color: '#776C57' },
  buttonText: { ...typography.button, fontWeight: '600', flexShrink: 1, textAlign: 'center' },
  onPrimary: { color: colors.onPrimary },
  muted: { color: colors.secondaryText },
  pressed: { opacity: 0.8 },
  notice: {
    textAlign: 'center',
    color: colors.text,
    backgroundColor: colors.disabled,
    borderRadius: layout.controlRadius,
    padding: Tokens.spacing.small,
    ...typography.note,
  },
  errorNotice: { color: colors.error, backgroundColor: colors.errorSurface },
  alternate: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center' },
  alternatePrompt: { ...typography.note, color: colors.secondaryText, textAlign: 'center' },
  inlineLink: { minHeight: 44, paddingHorizontal: layout.smallGap, justifyContent: 'center', borderRadius: 4 },
  inlineLinkText: { ...typography.note, color: colors.primary, fontWeight: '700', textDecorationLine: 'underline' },
});
