import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useTheme } from '@/shared/theme';

import { colorChannels, getChannelColor, isGarmentColor, parseHexColor, type ColorChannel, type ColorConfiguration } from './color-config';
import { ColorPicker } from './color-picker';
import { wardrobeCatalog, type OutfitSelection } from './wardrobe-catalog';

const labels: Record<ColorChannel, string> = {
  skin: 'Skin tone', hair: 'Hair color', eyes: 'Eye color',
  top: 'Top color', bottom: 'Bottom color', footwear: 'Footwear color',
};

const fabric = [
  ['oat', 'Oat', '#DCC29A'],
  ['sage', 'Sage', '#839071'],
  ['berry', 'Berry', '#8D4E58'],
  ['ink', 'Ink', '#35384E'],
] as const;

export const palettes: Record<ColorChannel, readonly (readonly [string, string, string])[]> = {
  skin: [
    ['light', 'Light', '#F8D6BD'],
    ['light-medium', 'Light Medium', '#EDBE9C'],
    ['medium', 'Medium', '#D6A17D'],
    ['medium-brown', 'Medium Brown', '#BC8764'],
    ['brown', 'Brown', '#A67552'],
  ],
  hair: [
    ['black', 'Black', '#211D1B'],
    ['soft-black', 'Soft Black', '#39312D'],
    ['dark-brown', 'Dark Brown', '#493025'],
    ['brown', 'Brown', '#795038'],
    ['light-brown', 'Light Brown', '#A77B53'],
    ['dark-blonde', 'Dark Blonde', '#B99A60'],
    ['blonde', 'Blonde', '#E5CC93'],
    ['auburn', 'Auburn', '#994E32'],
    ['ginger', 'Ginger', '#C67942'],
    ['gray', 'Gray', '#92908D'],
    ['silver', 'Silver', '#C7C6C2'],
    ['white', 'White', '#EEEAE4'],
  ],
  eyes: [
    ['amber', 'Amber', '#A96531'],
    ['moss', 'Moss', '#657741'],
    ['slate', 'Slate blue', '#537586'],
    ['walnut', 'Walnut', '#664538'],
  ],
  top: fabric,
  bottom: fabric,
  footwear: fabric,
};

function ColorField({
  channel, item, value, onChange,
}: {
  channel: ColorChannel;
  item?: string;
  value: string | undefined;
  onChange: (next: string | undefined) => void;
}) {
  const { colors } = useTheme();
  const [savedValue, setSavedValue] = useState(value);
  const [draft, setDraft] = useState(value ?? '');
  if (savedValue !== value) {
    setSavedValue(value);
    setDraft(value ?? '');
  }

  function update(input: string) {
    const next = parseHexColor(input);
    setDraft(next ?? input);
    if (next !== undefined) onChange(next);
  }

  const label = labels[channel];
  const invalid = draft.trim().length > 0 && parseHexColor(draft) === undefined;
  return (
    <View style={[styles.field, { borderColor: colors.border }]}>
      <Text accessibilityRole="header" style={[styles.label, { color: colors.text }]}>{label}</Text>
      {item && <Text style={{ color: colors.textSecondary }}>{item}</Text>}
      <View style={styles.row}>
        {palettes[channel].map(([id, name, hex]) => (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={`${label} ${name}`}
            accessibilityState={{ selected: value === hex }}
            aria-pressed={value === hex}
            testID={`color-${channel}-preset-${id}`}
            onPress={() => update(hex)}
            style={[styles.swatch, { backgroundColor: colors.background, borderColor: value === hex ? colors.accent : colors.border }]}>
            <View style={[styles.dot, { backgroundColor: hex }]} />
            <Text style={{ color: colors.text }}>{name}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.row}>
        <TextInput
          accessibilityLabel={`${label} hex`}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={16}
          placeholder={value ?? 'Original'}
          placeholderTextColor={colors.textSecondary}
          testID={`color-${channel}-hex`}
          value={draft}
          onChangeText={update}
          style={[styles.input, { borderColor: colors.border, color: colors.text }]}
        />
        <ColorPicker
          label={`Pick ${label.toLowerCase()}`}
          testID={`color-${channel}-picker`}
          value={value ?? palettes[channel][0][2]}
          onChange={update}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Reset ${label.toLowerCase()}`}
          testID={`color-${channel}-reset`}
          onPress={() => { setDraft(''); onChange(undefined); }}
          style={[styles.button, { borderColor: colors.border }]}>
          <Text style={{ color: colors.text }}>Reset</Text>
        </Pressable>
      </View>
      {invalid && (
        <Text accessibilityLiveRegion="polite" testID={`color-${channel}-error`} style={{ color: colors.textSecondary }}>
          Enter a six-digit hex color, such as #839071.
        </Text>
      )}
    </View>
  );
}

export function ColorControls({
  configuration, outfit, coveredTop, onChange, onRestore,
}: {
  configuration: ColorConfiguration;
  outfit: OutfitSelection;
  coveredTop?: string;
  onChange: (channel: ColorChannel, value: string | undefined) => void;
  onRestore: () => void;
}) {
  const { colors } = useTheme();
  const [restoreCount, setRestoreCount] = useState(0);
  return (
    <View style={styles.section} testID="artwork-colors">
      <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Colors</Text>
      {colorChannels.map((channel) => {
        const id = isGarmentColor(channel) ? outfit[channel] : undefined;
        const item = id === undefined ? undefined : wardrobeCatalog[id].label;
        return (
          <ColorField
            key={`${channel}-${id ?? ''}-${restoreCount}`}
            channel={channel}
            item={channel === 'top' && coveredTop ? `${item} under outerwear` : item}
            value={getChannelColor(configuration, channel, outfit)}
            onChange={(next) => onChange(channel, next)}
          />
        );
      })}
      <Pressable
        accessibilityRole="button"
        testID="colors-restore-all"
        onPress={() => { setRestoreCount((count) => count + 1); onRestore(); }}
        style={[styles.button, { borderColor: colors.border }]}>
        <Text style={{ color: colors.text }}>Restore all original colors</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  heading: { fontSize: 18, fontWeight: '600', lineHeight: 24 },
  field: { borderWidth: 1, borderRadius: 8, padding: 8, gap: 6 },
  label: { fontSize: 14, fontWeight: '600' },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  button: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center', borderWidth: 1, borderRadius: 8, paddingHorizontal: 9 },
  input: { minHeight: 44, width: 102, paddingHorizontal: 8, borderWidth: 1, borderRadius: 8 },
  swatch: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 44, paddingHorizontal: 6, borderWidth: 1, borderRadius: 8 },
  dot: { width: 14, height: 14, borderRadius: 7 },
});
