import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/shared/theme';

import { accessoryCatalog, accessorySlots, resolveAccessory, type AccessorySelection, type AccessorySlot } from './accessory-catalog';

const slotLabels: Record<AccessorySlot, string> = {
  eyewear: 'Eyewear',
  'hair-accessory': 'Hair accessory',
};

export function AccessoryControls({
  selection, context, onEquip, onRestore,
}: {
  selection: AccessorySelection;
  context: Parameters<typeof resolveAccessory>[1];
  onEquip: (slot: AccessorySlot, id: AccessorySelection[AccessorySlot]) => void;
  onRestore: () => void;
}) {
  const { colors } = useTheme();
  const ink = { color: colors.text };
  const muted = { color: colors.textSecondary };

  function button(label: string, testID: string, action: () => void, selected?: boolean) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={selected === undefined ? undefined : { selected }}
        aria-pressed={selected}
        testID={testID}
        onPress={action}
        style={({ pressed }) => [
          styles.button,
          { borderColor: selected ? colors.accent : colors.border, backgroundColor: colors.background },
          pressed && styles.pressed,
        ]}>
        <Text style={ink}>{label}</Text>
      </Pressable>
    );
  }

  return (
    <View style={styles.section} testID="artwork-accessories">
      <Text accessibilityRole="header" style={[styles.heading, ink]}>Accessories</Text>
      {accessorySlots.map((slot) => (
        <View key={slot} style={styles.section}>
          <Text accessibilityRole="header" style={[styles.label, ink]}>{slotLabels[slot]}</Text>
          <View style={styles.options}>
            {button(`No ${slotLabels[slot].toLowerCase()}`, `accessory-clear-${slot}`, () => onEquip(slot, null), selection[slot] === null)}
            {Object.values(accessoryCatalog).filter((item) => item.slot === slot).map((item) => {
              const { issue } = resolveAccessory(item, context);
              const selected = selection[slot] === item.id;
              const { asset, center: [x, y], span } = item.thumbnail;
              const scale = 64 / span;
              return (
                <Pressable
                  key={item.id}
                  testID={`accessory-equip-${item.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                  accessibilityHint={issue ?? 'Compatible with this appearance'}
                  accessibilityState={{ selected }}
                  aria-pressed={selected}
                  onPress={() => onEquip(slot, item.id)}
                  style={({ pressed }) => [
                    styles.button, styles.item,
                    { borderColor: selected ? colors.accent : colors.border, backgroundColor: colors.background },
                    pressed && styles.pressed,
                  ]}>
                  <View accessible={false} style={styles.thumbnail}>
                    <Image source={asset} style={{
                      position: 'absolute', width: 512 * scale, height: 512 * scale,
                      left: 36 - x * scale, top: 24 - y * scale,
                    }} />
                  </View>
                  <Text style={[styles.center, ink]}>{item.label}</Text>
                  <Text style={[styles.status, muted]}>{issue ?? 'Compatible'}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
      {button('Restore approved default accessories', 'accessory-restore-defaults', onRestore)}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 7 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, alignItems: 'flex-start' },
  heading: { fontSize: 18, fontWeight: '600', lineHeight: 24 },
  label: { fontSize: 14, fontWeight: '600' },
  button: { alignSelf: 'flex-start', minHeight: 44, borderWidth: 1, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6, justifyContent: 'center' },
  item: { width: 120, alignItems: 'center', gap: 3 },
  thumbnail: { width: 72, height: 48, overflow: 'hidden' },
  center: { textAlign: 'center' },
  status: { fontSize: 11, textAlign: 'center' },
  pressed: { opacity: 0.7 },
});
