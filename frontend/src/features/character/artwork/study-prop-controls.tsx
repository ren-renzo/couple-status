import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';

import { useTheme } from '@/shared/theme';

import { studyPropOptions, type StudyPropId, type StudyPropSelection, type studyAttachments } from './study-prop-catalog';

export function StudyPropControls({ selection, showGuides, onToggle, onToggleGuides }: {
  selection: StudyPropSelection;
  showGuides: boolean;
  onToggle: (id: StudyPropId) => void;
  onToggleGuides: () => void;
}) {
  const { colors } = useTheme();
  const options = [
    ...studyPropOptions.map(({ id, label }) => ({
      id, label, selected: selection[id], onPress: () => onToggle(id),
    })),
    { id: 'guides', label: 'Study attachment guides', selected: showGuides, onPress: onToggleGuides },
  ];

  return (
    <View style={styles.section} testID="artwork-study-props">
      <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Study props</Text>
      <View style={styles.options}>
        {options.map(({ id, label, selected, onPress }) => (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            aria-pressed={selected}
            testID={`artwork-prop-${id}`}
            onPress={onPress}
            style={({ pressed }) => [styles.option, {
              borderColor: selected ? colors.accent : colors.border,
              backgroundColor: selected ? colors.background : colors.surface,
              opacity: pressed ? 0.7 : 1,
            }]}>
            <Text style={{ color: colors.text }}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function StudyAttachmentGuides({ size, attachments }: {
  size: 128 | 256;
  attachments: (typeof studyAttachments)[keyof typeof studyAttachments];
}) {
  const { deskPlacement, deskNearEdge, deskFarEdge, writingSurface, notebook, textbook,
    pencilRest, pencilTip, pencilGrip, leftHand, rightHand } = attachments;
  const groups = [
    { color: '#006c70', points: [deskPlacement, deskNearEdge, deskFarEdge, writingSurface] },
    { color: '#8d2569', points: [notebook, textbook, pencilRest, pencilTip] },
    { color: '#3157b5', points: [leftHand, rightHand] },
  ];

  return (
    <View style={StyleSheet.absoluteFill} testID="artwork-prop-guide-overlay">
      <Svg width={size} height={size} viewBox="0 0 512 512">
        <Line x1={deskFarEdge[0]} y1={deskFarEdge[1]} x2={deskNearEdge[0]} y2={deskNearEdge[1]}
          stroke="#006c70" strokeWidth={2} strokeDasharray="5 4" />
        <Line x1={pencilRest[0]} y1={pencilRest[1]} x2={pencilTip[0]} y2={pencilTip[1]}
          stroke="#8d2569" strokeWidth={2} />
        <Line x1={rightHand[0]} y1={rightHand[1]} x2={pencilGrip[0]} y2={pencilGrip[1]}
          stroke="#3157b5" strokeWidth={2} strokeDasharray="3 3" />
        <Circle cx={pencilGrip[0]} cy={pencilGrip[1]} r={4} fill="none" stroke="#3157b5" strokeWidth={2} />
        {groups.map(({ color, points }) => points.map(([x, y], index) => (
          <Circle key={`${color}-${index}`} cx={x} cy={y} r={4} fill={color} stroke="#fcf8ee" strokeWidth={1.5} />
        )))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 7 },
  heading: { fontSize: 18, fontWeight: '600', lineHeight: 24 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  option: { minHeight: 44, justifyContent: 'center', borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
});
