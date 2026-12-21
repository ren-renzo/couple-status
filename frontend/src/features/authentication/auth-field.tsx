import { useState, type ComponentRef, type Ref } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { CozyMeadow } from '@/shared/theme';

import { AuthIcon } from './auth-icon';
import type { AuthFieldName } from './auth.validation';

const { colors, controls, layout, typography } = CozyMeadow;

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
      <View style={[controls.field, error && styles.invalid, (focused || toggleFocused) && controls.focusRing]}>
        <AuthIcon name={leadingIcon} color={colors.text} size={16} />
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
          placeholderTextColor={colors.secondaryText}
          selectionColor={colors.primary}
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
            <AuthIcon name={visible ? 'eye' : 'eyeOff'} color={colors.text} size={17} />
          </Pressable>
        )}
      </View>
      {message && (
        <Text
          nativeID={messageId}
          accessibilityLiveRegion={error ? 'polite' : undefined}
          style={[styles.message, error ? styles.error : styles.hint]}>
          {message}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: layout.smallGap },
  invalid: { borderColor: colors.error, backgroundColor: colors.errorSurface },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: layout.actionHeight - 2,
    color: colors.text,
    ...typography.body,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  toggle: {
    minHeight: layout.actionHeight - 2,
    minWidth: layout.actionHeight,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: layout.controlRadius,
  },
  toggleActive: { backgroundColor: colors.disabled },
  message: { ...typography.note, color: colors.secondaryText, paddingHorizontal: layout.fieldInset },
  hint: { fontSize: 12, lineHeight: 16 },
  error: { color: colors.error, fontWeight: '600' },
});
