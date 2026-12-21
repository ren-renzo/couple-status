import { Platform, StyleSheet } from 'react-native';

import { Radius } from './radius';
import { Spacing } from './spacing';
import { Typography } from './typography';

const colors = {
  sky: '#AECFE2',
  meadow: '#BCD49B',
  sage: '#819F76',
  card: '#FFF5E4',
  heart: '#D99B9E',
  text: '#4A5140',
  primary: '#506746',
  onPrimary: '#FFF5E4',
  field: '#FCF1DF',
  fieldBorder: '#A59980',
  cardBorder: '#E6D8BA',
  secondaryText: '#5B5E4C',
  focus: '#4F7046',
  disabled: '#E4E7D7',
  error: '#913D40',
  errorSurface: '#F9E4DE',
} as const;

const rounded = Platform.select({
  ios: 'ui-rounded',
  android: 'sans-serif',
  web: 'ui-rounded, system-ui, sans-serif',
});

const layout = {
  maxWidth: 480,
  actionHeight: 46,
  contentInset: Spacing.medium,
  fieldInset: 12,
  panelInset: Spacing.medium + 2,
  panelRadius: 24,
  controlRadius: Radius.medium,
  smallGap: 6,
  formGap: 12,
} as const;

const typography = {
  heading: { ...Typography.title, fontFamily: rounded, fontWeight: '800' },
  body: { ...Typography.body, fontFamily: rounded },
  note: { fontFamily: rounded, fontSize: 13, lineHeight: 18 },
  button: { fontFamily: rounded, fontSize: 16, lineHeight: 22, fontWeight: '700' },
} as const;

const controls = StyleSheet.create({
  panel: {
    marginHorizontal: layout.contentInset,
    paddingHorizontal: layout.panelInset,
    paddingVertical: layout.panelInset,
    borderRadius: layout.panelRadius,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    boxShadow: '0 3px 12px rgba(74, 81, 64, 0.14)',
  },
  field: {
    minHeight: layout.actionHeight,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: layout.fieldInset,
    borderWidth: 1,
    borderColor: colors.fieldBorder,
    borderRadius: layout.controlRadius,
    backgroundColor: colors.field,
  },
  button: {
    minHeight: layout.actionHeight,
    paddingHorizontal: Spacing.medium,
    paddingVertical: Spacing.small,
    borderRadius: layout.controlRadius,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { backgroundColor: colors.primary, borderColor: colors.primary },
  secondary: { backgroundColor: colors.card, borderColor: colors.fieldBorder },
  disabled: { backgroundColor: colors.disabled, borderColor: colors.fieldBorder },
  focusRing: { boxShadow: `0 0 0 2px ${colors.focus}` },
});

export const CozyMeadow = { colors, controls, layout, typography } as const;
