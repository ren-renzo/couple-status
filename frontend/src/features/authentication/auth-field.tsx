import { useState, type ComponentRef, type Ref } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { Tokens } from '@/shared/theme';

import { AuthColors } from './auth.colors';
import { AuthIcon } from './auth-icon';
import type { AuthFieldName } from './auth.validation';

interface AuthFieldProps extends TextInputProps {
  name: AuthFieldName;
  label: string;
  error?: string;
  hint?: string;
  password?: boolean;
  ref?: Ref<ComponentRef<typeof TextInput>>;
}

export function AuthField({ name, label, error, hint, password, ref, ...input }: AuthFieldProps) {
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  const [toggleFocused, setToggleFocused] = useState(false);
  const message = error ?? hint;
  const messageId = `auth-${name}-message`;
  const toggleAction = visible ? 'Hide' : 'Show';
  const leadingIcon = password ? 'lock' : name === 'email' ? 'mail' : 'person';

  return (
    <View style={styles.field}>
      <View style={[styles.control, error && styles.invalid, (focused || toggleFocused) && styles.focused]}>
        <AuthIcon name={leadingIcon} color={AuthColors.text} size={16} />
        <TextInput
          {...input}
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={message}
          placeholder={label}
          aria-describedby={message ? messageId : undefined}
          aria-invalid={Boolean(error)}
          autoCapitalize={input.autoCapitalize ?? 'none'}
          autoCorrect={false}
          underlineColorAndroid="transparent"
          secureTextEntry={Boolean(password && !visible)}
          placeholderTextColor={AuthColors.muted}
          selectionColor={AuthColors.outline}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={styles.input}
        />
        {password && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${toggleAction} ${label.toLowerCase()}`}
            onFocus={() => setToggleFocused(true)}
            onBlur={() => setToggleFocused(false)}
            onPress={() => setVisible(!visible)}
            style={({ pressed }) => [styles.toggle, (pressed || toggleFocused) && styles.toggleActive]}>
            <AuthIcon name={visible ? 'eye' : 'eyeOff'} color={AuthColors.text} size={17} />
          </Pressable>
        )}
      </View>
      {message && (
        <Text
          nativeID={messageId}
          accessibilityLiveRegion={error ? 'polite' : undefined}
          style={[styles.message, error && styles.error]}>
          {message}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 5 },
  control: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 13,
    borderWidth: 1,
    borderColor: AuthColors.fieldBorder,
    borderRadius: 24,
    backgroundColor: AuthColors.field,
  },
  invalid: { borderColor: AuthColors.error, backgroundColor: AuthColors.errorSurface },
  focused: { borderColor: AuthColors.focus, boxShadow: `0 0 0 1px ${AuthColors.focus}` },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 42,
    color: AuthColors.text,
    ...Tokens.typography.body,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  toggle: {
    minHeight: 44,
    minWidth: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
  },
  toggleActive: { backgroundColor: AuthColors.disabled },
  message: { color: AuthColors.secondary, fontSize: 13, lineHeight: 17, paddingHorizontal: 13 },
  error: { color: AuthColors.error, fontWeight: '600' },
});
