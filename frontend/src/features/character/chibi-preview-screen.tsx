import { useState } from 'react';
import {
  Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Tokens, useTheme } from '@/shared/theme';

import { removeActivity, setPrimary, type ActivityState } from './activity';
import { AvatarPreview } from './avatar-preview';
import { activityFixtures } from './fixtures';
import { defaultAppearance, type Appearance, type ColorRegion } from './model';
import { resolveScene } from './scene';
import { usePreviewReducedMotion } from './use-preview-reduced-motion';

const colorFields: readonly { region: ColorRegion; label: string }[] = [
  { region: 'skin', label: 'Skin' },
  { region: 'hair', label: 'Hair' },
  { region: 'eyes', label: 'Eyes' },
  { region: 'top', label: 'Top' },
  { region: 'bottom', label: 'Bottom' },
  { region: 'eyewear', label: 'Eyewear' },
];

function Choice({
  label, selected = false, onPress,
}: { label: string; selected?: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        { borderColor: selected ? colors.accent : colors.border, backgroundColor: selected ? colors.background : colors.surface },
        pressed && styles.pressed,
      ]}>
      <Text style={{ color: colors.text }}>{label}</Text>
    </Pressable>
  );
}

function ColorField({
  region, label, value, onChange,
}: { region: ColorRegion; label: string; value: string; onChange: (value: string) => void }) {
  const { colors } = useTheme();
  const [draft, setDraft] = useState(value);
  return (
    <View style={styles.colorField}>
      <Text style={[styles.fieldLabel, { color: colors.text }]}>{label}</Text>
      <View style={[styles.colorInput, { borderColor: colors.border }]}>
        <View style={[styles.swatch, { backgroundColor: value, borderColor: colors.border }]} />
        <TextInput
          testID={`chibi-color-${region}`}
          accessibilityLabel={`${label} hex color`}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={7}
          onBlur={() => setDraft(value)}
          onChangeText={(text) => {
            setDraft(text);
            if (/^#[0-9a-f]{6}$/i.test(text)) onChange(text.toLowerCase());
          }}
          style={[styles.hexInput, { color: colors.text }]}
          value={draft}
        />
      </View>
    </View>
  );
}

export function ChibiPreviewScreen() {
  const { colors, mode } = useTheme();
  const { width } = useWindowDimensions();
  const systemReduced = usePreviewReducedMotion();
  const [appearance, setAppearance] = useState<Appearance>(defaultAppearance);
  const [activities, setActivities] = useState<ActivityState>(activityFixtures.studying);
  const [size, setSize] = useState<128 | 256>(256);
  const [pause, setPause] = useState(false);
  const [missingTop, setMissingTop] = useState(false);
  const [missingEyewear, setMissingEyewear] = useState(false);
  const still = systemReduced || pause;
  const scene = resolveScene(appearance, activities, [
    ...(missingTop ? ['study-top'] as const : []),
    ...(missingEyewear ? ['study-eyewear'] as const : []),
  ]);
  const heading = { color: colors.text };
  const secondary = { color: colors.textSecondary };
  const panel = { borderColor: colors.border, backgroundColor: colors.surface };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.page}>
          <View style={styles.header}>
            <Text accessibilityRole="header" style={[Tokens.typography.title, heading]}>Chibi development preview</Text>
            <Text style={[Tokens.typography.body, secondary]}>Temporary artwork for testing pose, fit, and color.</Text>
          </View>
          <View style={[styles.columns, width >= 800 && styles.wideColumns]}>
            <View style={[styles.panel, panel]}>
              <View style={[styles.stage, { backgroundColor: mode === 'dark' ? '#433733' : '#f5ebdb' }]}>
                <AvatarPreview scene={scene} size={size} still={still} />
              </View>
              <View style={styles.row}>
                <Choice label="128 units" selected={size === 128} onPress={() => setSize(128)} />
                <Choice label="256 units" selected={size === 256} onPress={() => setSize(256)} />
                <Choice label={pause ? 'Resume motion' : 'Pause motion'} selected={pause} onPress={() => setPause(!pause)} />
              </View>
              <Text testID="chibi-scene-state" style={secondary}>
                {scene.clip.pose === 'idle' ? 'Idle' : 'Studying'} · {systemReduced ? 'Reduced motion' : pause ? 'Still frame' : 'Motion enabled'}
              </Text>
            </View>

            <View style={[styles.panel, panel]}>
              <Text accessibilityRole="header" style={[styles.section, heading]}>Appearance</Text>
              <Text style={[styles.fieldLabel, heading]}>Body base</Text>
              <View style={styles.row}>
                <Choice label="Male" selected={appearance.body === 'male'} onPress={() => setAppearance((current) => ({ ...current, body: 'male' }))} />
                <Choice label="Female" selected={appearance.body === 'female'} onPress={() => setAppearance((current) => ({ ...current, body: 'female' }))} />
              </View>
              <Text style={[styles.fieldLabel, heading]}>Hair</Text>
              <View style={styles.row}>
                <Choice label="Story bob" selected={appearance.hair === 'story-bob'} onPress={() => setAppearance((current) => ({ ...current, hair: 'story-bob' }))} />
                <Choice label="Soft crop" selected={appearance.hair === 'soft-crop'} onPress={() => setAppearance((current) => ({ ...current, hair: 'soft-crop' }))} />
              </View>
              <Text style={[styles.fieldLabel, heading]}>Clothing and eyewear</Text>
              <View style={styles.row}>
                <Choice label="Cardigan" selected={appearance.top === 'cardigan'} onPress={() => setAppearance((current) => ({ ...current, top: 'cardigan' }))} />
                <Choice label="Pullover" selected={appearance.top === 'pullover'} onPress={() => setAppearance((current) => ({ ...current, top: 'pullover' }))} />
                <Choice label="Round glasses" selected={appearance.eyewear !== null} onPress={() => setAppearance((current) => ({ ...current, eyewear: current.eyewear ? null : 'round-glasses' }))} />
              </View>
              <Text style={[styles.fieldLabel, heading]}>Colors</Text>
              <View style={styles.row}>
                {colorFields.map(({ label, region }) => (
                  <ColorField
                    key={region}
                    region={region}
                    label={label}
                    value={appearance.colors[region]}
                    onChange={(value) => setAppearance((current) => ({ ...current, colors: { ...current.colors, [region]: value } }))}
                  />
                ))}
              </View>
            </View>
          </View>

          <View style={[styles.panel, panel]}>
            <Text accessibilityRole="header" style={[styles.section, heading]}>Activity fixtures</Text>
            <View style={styles.row}>
              <Choice label="Idle" onPress={() => setActivities(activityFixtures.idle)} />
              <Choice label="Studying" onPress={() => setActivities(activityFixtures.studying)} />
              <Choice label="Study + laundry" onPress={() => setActivities(activityFixtures.studyLaundry)} />
              <Choice label="Study + laundry + music" onPress={() => setActivities(activityFixtures.multitask)} />
              <Choice label="Custom reading" onPress={() => setActivities(activityFixtures.custom)} />
            </View>
            {activities.active.map((activity) => (
              <View key={activity.id} style={styles.row}>
                <Choice
                  label={activity.id === activities.primaryId ? `${activity.label} (primary)` : `Make ${activity.label} primary`}
                  selected={activity.id === activities.primaryId}
                  onPress={() => setActivities((current) => setPrimary(current, activity.id))}
                />
                <Choice label={`Remove ${activity.label}`} onPress={() => setActivities((current) => removeActivity(current, activity.id))} />
              </View>
            ))}
            <View style={styles.row}>
              <Choice label="Simulate missing study top" selected={missingTop} onPress={() => setMissingTop(!missingTop)} />
              <Choice label="Simulate missing study eyewear" selected={missingEyewear} onPress={() => setMissingEyewear(!missingEyewear)} />
            </View>
            <View accessibilityLiveRegion="polite" testID="chibi-diagnostics" style={styles.diagnostics}>
              {scene.diagnostics.map((message) => <Text key={message} style={secondary}>{message}</Text>)}
              {scene.visuals.claims.length > 0 && (
                <Text style={secondary}>Slot claims: {scene.visuals.claims.map(({ asset }) => asset).join(', ')}</Text>
              )}
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { paddingHorizontal: 12, paddingVertical: 24, alignItems: 'center' },
  page: { width: '100%', maxWidth: 1040, gap: 16 },
  header: { gap: 4 },
  columns: { gap: 16 },
  wideColumns: { flexDirection: 'row' },
  panel: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 16, padding: 14, gap: 10 },
  stage: { width: '100%', minHeight: 286, alignItems: 'center', justifyContent: 'center', borderRadius: 12, overflow: 'hidden' },
  section: { fontWeight: '600', fontSize: 18, lineHeight: 24 },
  fieldLabel: { fontWeight: '600', fontSize: 13 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, alignItems: 'center' },
  choice: { borderWidth: 1, borderRadius: 8, minHeight: 40, paddingHorizontal: 10, paddingVertical: 8, justifyContent: 'center' },
  pressed: { opacity: 0.68 },
  colorField: { flexBasis: 118, flexGrow: 1, maxWidth: 152, gap: 3 },
  colorInput: { flexDirection: 'row', alignItems: 'center', minHeight: 40, borderWidth: 1, borderRadius: 8, gap: 6, paddingHorizontal: 7 },
  swatch: { height: 17, width: 17, borderRadius: 4, borderWidth: 1 },
  hexInput: { flex: 1, minWidth: 0, paddingVertical: 6, fontVariant: ['tabular-nums'] },
  diagnostics: { gap: 3 },
});
