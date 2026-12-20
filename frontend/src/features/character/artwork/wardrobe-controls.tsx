import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/shared/theme';
import type { ArtworkAssembly } from './catalog';
import { outfitPresets, wardrobeCatalog, wardrobeSlots, type GarmentId, type OutfitSelection, type WardrobeSlot } from './wardrobe-catalog';
import { inspectWardrobeItem, matchesOutfit } from './wardrobe-resolver';

const slotLabels: Record<WardrobeSlot, string> = {
  top: 'Tops', bottom: 'Bottoms', outerwear: 'Outerwear', footwear: 'Footwear',
};
const thumbnailFrames: Record<WardrobeSlot, readonly [number, number]> = {
  top: [170, 269], outerwear: [204, 300], bottom: [176, 351], footwear: [90, 409],
};

export function WardrobeControls({
  assembly, selection, onChange, onEquip, onRestore, coveredTop,
}: {
  assembly: ArtworkAssembly;
  selection: OutfitSelection;
  onChange: (value: OutfitSelection) => void;
  onEquip: (slot: WardrobeSlot, id: GarmentId | null) => void;
  onRestore: () => void;
  coveredTop?: string;
}) {
  const { colors } = useTheme();
  const ink = { color: colors.text };
  const muted = { color: colors.textSecondary };

  function card(
    label: string, selected: boolean, action: () => void, options?: {
      source?: number; slot?: WardrobeSlot; issue?: string;
    },
  ) {
    const slot = options?.slot;
    const frame = slot ? thumbnailFrames[slot] : undefined;
    const scale = frame ? 46 / frame[0] : 1;
    return (
      <Pressable
        key={label}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected }}
        aria-pressed={selected}
        onPress={action}
        style={({ pressed }) => [
          styles.card,
          slot && styles.garment,
          { borderColor: selected ? colors.accent : colors.border, backgroundColor: colors.background },
          pressed && styles.pressed,
        ]}>
        {frame && options?.source !== undefined && (
          <View style={styles.thumbnail}>
            <Image
              source={options.source}
              style={[
                styles.layer,
                { width: 512 * scale, height: 512 * scale, left: 35 - 256 * scale, top: 30 - frame[1] * scale },
              ]}
            />
          </View>
        )}
        <Text style={[styles.label, ink]}>{label}</Text>
        {options?.issue && <Text style={[styles.status, muted]}>Artwork unavailable</Text>}
      </Pressable>
    );
  }

  return (
    <View style={styles.section} testID="artwork-wardrobe">
      <Text accessibilityRole="header" style={[styles.heading, ink]}>Wardrobe</Text>
      <Text style={[styles.groupLabel, ink]}>Preset outfits</Text>
      <View style={styles.options}>
        {outfitPresets.map(({ label, outfits }) => {
          const outfit = outfits[assembly.id];
          return card(label, matchesOutfit(selection, outfit), () => onChange(outfit));
        })}
        {card('Restore approved default outfit', false, onRestore)}
      </View>
      {wardrobeSlots.map((slot) => (
        <View key={slot} style={styles.section} testID={`wardrobe-slot-${slot}`}>
          <Text style={[styles.groupLabel, ink]}>{slotLabels[slot]}</Text>
          {slot === 'top' && coveredTop && <Text style={muted}>{coveredTop} is selected under outerwear.</Text>}
          <View style={styles.options}>
            {slot === 'outerwear' && card('No outerwear', selection.outerwear === null, () => onEquip(slot, null))}
            {Object.values(wardrobeCatalog).filter((item) => item.slot === slot).map((item) => {
              const { fit, issue } = inspectWardrobeItem(assembly, item.id, slot);
              return card(item.label, selection[slot] === item.id, () => onEquip(slot, item.id), {
                source: fit?.layers.garment, slot, issue,
              });
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 7 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  heading: { fontSize: 18, fontWeight: '600', lineHeight: 24 },
  groupLabel: { fontSize: 14, fontWeight: '600' },
  card: { minHeight: 44, borderWidth: 1, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6, justifyContent: 'center' },
  garment: { width: 94, minHeight: 92, alignItems: 'center' },
  label: { fontSize: 13, textAlign: 'center' },
  status: { fontSize: 11, textAlign: 'center' },
  pressed: { opacity: 0.7 },
  thumbnail: { width: 70, height: 57, overflow: 'hidden' },
  layer: { position: 'absolute' },
});
