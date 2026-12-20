import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/shared/theme';

import type { ArtworkAssembly } from './catalog';
import { expressionCatalog, resolveExpression, type ExpressionId } from './expression-catalog';

export function ExpressionControls({
  assembly, selection, onSelect,
}: {
  assembly: ArtworkAssembly;
  selection: ExpressionId;
  onSelect: (id: ExpressionId) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.section} testID="artwork-expressions">
      <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Expressions</Text>
      <View style={styles.options}>
        {expressionCatalog.map(({ id, label }) => {
          const selected = selection === id;
          const { layer, issue } = resolveExpression(id, assembly.id);
          return (
            <Pressable
              key={id}
              testID={`expression-${id}`}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityHint={issue}
              accessibilityState={{ selected, disabled: !!issue }}
              aria-pressed={selected}
              disabled={!!issue}
              onPress={() => onSelect(id)}
              style={({ pressed }) => [
                styles.option,
                { borderColor: selected ? colors.accent : colors.border, backgroundColor: colors.background },
                pressed && styles.pressed,
              ]}>
              <View accessible={false} style={styles.crop}>
                <Image source={assembly.registeredBody} style={styles.thumbnail} />
                {layer && <Image source={layer.asset} style={styles.thumbnail} />}
              </View>
              <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
              {issue && <Text style={[styles.label, { color: colors.textSecondary }]}>Art unavailable</Text>}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 7 },
  heading: { fontSize: 18, fontWeight: '600', lineHeight: 24 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  option: { width: 94, minHeight: 74, borderWidth: 1, borderRadius: 8, padding: 5, alignItems: 'center' },
  crop: { width: 76, height: 48, overflow: 'hidden' },
  thumbnail: { position: 'absolute', width: 193, height: 193, left: -58.5, top: -34 },
  label: { fontSize: 13, textAlign: 'center' },
  pressed: { opacity: 0.7 },
});
