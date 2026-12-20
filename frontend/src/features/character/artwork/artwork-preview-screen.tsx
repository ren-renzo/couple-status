import { useLayoutEffect, useRef, useState } from 'react';
import { Image } from 'expo-image';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Tokens, useTheme } from '@/shared/theme';

import { accessoryCatalog, accessorySlots, approvedAccessories, equipAccessory, resolveAccessory, type AccessoryOverrides, type AccessorySelection, type AccessorySlot } from './accessory-catalog';
import { AccessoryControls } from './accessory-controls';
import { bodyPoseOptions, resolveBodyPose, type BodyPoseId } from './body-pose-catalog';
import { getCompatibleHairstyles, maleAssembly, resolveHairstyle, type ArtworkAssembly, type HairstyleId } from './catalog';
import { originalColors, setChannelColor, type ColorChannel, type ColorConfiguration } from './color-config';
import { ColorControls } from './color-controls';
import { resolveExpression, type ExpressionId } from './expression-catalog';
import { ExpressionControls } from './expression-controls';
import { femaleAssembly } from './female-assembly';
import { RasterStage, type StageBackground, type StageLayer } from './raster-stage';
import { getSeatedHairAsset } from './seated-artwork';
import { initialStudyProps, resolveStudyProps, studyAttachments, type StudyPropId, type StudyPropSelection } from './study-prop-catalog';
import { StudyAttachmentGuides, StudyPropControls } from './study-prop-controls';
import { useAccessoryArtwork } from './use-accessory-artwork';
import { useExpressionArtwork } from './use-expression-artwork';
import { useSeatedPreview } from './use-seated-preview';
import { useStudyProps } from './use-study-props';
import { approvedOutfits, wardrobeCatalog, type ComposedRasterLayer, type OutfitSelection } from './wardrobe-catalog';
import { WardrobeControls } from './wardrobe-controls';
import { matchesOutfit, resolveWardrobeArtwork } from './wardrobe-resolver';

const backgrounds = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'checkerboard', label: 'Checkerboard' },
] as const satisfies readonly { id: StageBackground; label: string }[];

type LoadStatus = 'loaded' | 'failed';

type OutfitLayers = Readonly<{
  attempt: number;
  layers: readonly ComposedRasterLayer[];
}>;

type OutfitAppearance = Readonly<{
  selection: OutfitSelection;
  hidden: ReadonlySet<string>;
  showFullBody: boolean;
}>;

type OutfitLoad = OutfitLayers & Readonly<{
  appearance: OutfitAppearance;
  loads: Readonly<Record<string, LoadStatus>>;
  committed?: OutfitLayers;
}>;

function isWardrobeLayer({ slot }: ComposedRasterLayer) {
  return slot !== 'hair-back' && slot !== 'hair-front';
}

function resolveOutfitLayers(assembly: ArtworkAssembly, appearance: OutfitAppearance) {
  const { selection, hidden, showFullBody } = appearance;
  // Hair, expressions, and accessories are resolved separately from the outfit's required assets.
  return resolveWardrobeArtwork(assembly, selection, hidden, showFullBody, assembly.defaultHairstyleId)
    .layers.filter(isWardrobeLayer);
}

function Option({
  label, selected, onPress, disabled = false, testID,
}: { label: string; selected: boolean; onPress: () => void; disabled?: boolean; testID?: string }) {
  const { colors } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      aria-pressed={selected}
      disabled={disabled}
      testID={testID}
      onPress={onPress}
      style={({ pressed }) => [
        styles.option,
        { borderColor: selected ? colors.accent : colors.border, backgroundColor: selected ? colors.background : colors.surface },
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}>
      <Text style={{ color: colors.text }}>{label}</Text>
    </Pressable>
  );
}

export function ArtworkPreviewScreen() {
  const [assembly, setAssembly] = useState(maleAssembly);
  const [requestedPose, setRequestedPose] = useState<BodyPoseId>('standing');
  const [studyProps, setStudyProps] = useState(initialStudyProps);
  const [showStudyGuides, setShowStudyGuides] = useState(false);
  const [accessoryOverrides, setAccessoryOverrides] = useState<AccessoryOverrides>({});
  const [expression, setExpression] = useState<ExpressionId>('neutral');
  const [colorConfiguration, setColorConfiguration] = useState(originalColors);
  const [size, setSize] = useState<128 | 256>(256);
  const [background, setBackground] = useState<StageBackground>('light');

  return (
    <AssemblyPreview
      key={assembly.id}
      assembly={assembly}
      onAssemblyChange={setAssembly}
      requestedPose={requestedPose}
      onSelectPose={setRequestedPose}
      studyProps={studyProps}
      onToggleStudyProp={(id) => setStudyProps((current) => ({ ...current, [id]: !current[id] }))}
      showStudyGuides={showStudyGuides}
      onToggleStudyGuides={() => setShowStudyGuides((shown) => !shown)}
      size={size}
      setSize={setSize}
      background={background}
      setBackground={setBackground}
      accessories={{ ...approvedAccessories[assembly.id], ...accessoryOverrides }}
      onEquipAccessory={(slot, id) => setAccessoryOverrides((current) => equipAccessory(current, slot, id))}
      onRestoreAccessories={() => setAccessoryOverrides({})}
      expression={expression}
      onSelectExpression={setExpression}
      colorConfiguration={colorConfiguration}
      onChangeColor={(channel, outfit, value) => setColorConfiguration((current) => setChannelColor(current, channel, outfit, value))}
      onRestoreColors={() => setColorConfiguration(originalColors)}
    />
  );
}

function AssemblyPreview({
  assembly, onAssemblyChange, requestedPose, onSelectPose, size, setSize, background, setBackground,
  studyProps, onToggleStudyProp, showStudyGuides, onToggleStudyGuides,
  accessories, onEquipAccessory, onRestoreAccessories,
  expression, onSelectExpression, colorConfiguration, onChangeColor, onRestoreColors,
}: {
  assembly: ArtworkAssembly;
  onAssemblyChange: (assembly: ArtworkAssembly) => void;
  requestedPose: BodyPoseId;
  onSelectPose: (pose: BodyPoseId) => void;
  studyProps: StudyPropSelection;
  onToggleStudyProp: (id: StudyPropId) => void;
  showStudyGuides: boolean;
  onToggleStudyGuides: () => void;
  size: 128 | 256;
  setSize: (size: 128 | 256) => void;
  background: StageBackground;
  setBackground: (background: StageBackground) => void;
  accessories: AccessorySelection;
  onEquipAccessory: (slot: AccessorySlot, id: AccessorySelection[AccessorySlot]) => void;
  onRestoreAccessories: () => void;
  expression: ExpressionId;
  onSelectExpression: (id: ExpressionId) => void;
  colorConfiguration: ColorConfiguration;
  onChangeColor: (channel: ColorChannel, outfit: OutfitSelection, value: string | undefined) => void;
  onRestoreColors: () => void;
}) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const [showGuides, setShowGuides] = useState(false);
  const [hairOverrides, setHairOverrides] = useState<ReadonlySet<string>>(() => new Set());
  const [hair, setHair] = useState<{
    id: HairstyleId; attempt: number; loads: Readonly<Record<string, LoadStatus>>;
  }>({ id: assembly.defaultHairstyleId, attempt: 0, loads: {} });
  const [outfit, setOutfit] = useState<OutfitLoad>(() => {
    const appearance = {
      selection: approvedOutfits[assembly.id],
      hidden: new Set<string>(),
      showFullBody: false,
    };
    return { appearance, attempt: 0, layers: resolveOutfitLayers(assembly, appearance), loads: {} };
  });
  const lastVisibleOutfit = useRef<OutfitLayers | undefined>(undefined);
  const { selection, hidden, showFullBody } = outfit.appearance;
  const pose = resolveBodyPose(assembly, requestedPose, selection, showFullBody || showGuides || hidden.size > 0 || hairOverrides.size > 0);
  const poseDiagnostic = pose.status === 'ready' ? undefined : pose.diagnostic;

  function changeAppearance(update: (appearance: OutfitAppearance) => OutfitAppearance, retry = false) {
    const committed = lastVisibleOutfit.current;
    setOutfit((current) => {
      const appearance = update(current.appearance);
      if (!retry && appearance === current.appearance) return current;
      const layers = retry ? current.layers : resolveOutfitLayers(assembly, appearance);
      if (!retry && layers.length === current.layers.length &&
          layers.every(({ loadId }, index) => loadId === current.layers[index].loadId)) {
        return { ...current, appearance };
      }
      return { appearance, attempt: current.attempt + 1, layers, loads: {}, committed };
    });
  }

  function changeOutfit(next: (selection: OutfitSelection) => OutfitSelection) {
    changeAppearance((current) => {
      const selection = next(current.selection);
      return matchesOutfit(current.selection, selection) ? current : { ...current, selection };
    });
  }

  function selectHairstyle(id: HairstyleId, retry = false) {
    setHair((current) => current.id === id && !retry ? current : { id, attempt: current.attempt + 1, loads: {} });
  }

  function toggleLayer(id: string, hairOverride = false) {
    function toggle(current: ReadonlySet<string>) {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    }
    if (hairOverride) setHairOverrides(toggle);
    else changeAppearance((current) => ({ ...current, hidden: toggle(current.hidden) }));
  }

  function updateLoad(id: string, status: LoadStatus, attempt?: number) {
    setHair((current) => {
      if (attempt !== current.attempt || current.loads[id] === status) return current;
      return { ...current, loads: { ...current.loads, [id]: status } };
    });
  }

  const {
    layers, fittedHands, drawableLayers, hairLayers, hairstyle, missingHair, incompatible,
    diagnostics, coveredTop,
  } = resolveWardrobeArtwork(assembly, selection, hidden, showFullBody, hair.id);
  // The seated head uses the exact standing registration. These shared passes
  // retain their standing asset fits and their original appearance selections.
  const accessoryContext = { body: assembly.id, hairstyle: hair.id, pose: 'standing', outfit: selection } as const;
  const accessoryArtwork = useAccessoryArtwork(accessories, accessoryContext, hidden);

  const seatedExpression = pose.effectivePoseId === 'seated-studying' ? resolveExpression(expression, assembly.id).layer : undefined;
  const seatedLayers = pose.effectivePoseId === 'seated-studying' ? [
    ...pose.layers,
    ...layers.filter((layer) => !isWardrobeLayer(layer)).map((layer) => ({ ...layer, asset: getSeatedHairAsset(assembly.id, layer.asset) })),
    ...accessorySlots.flatMap((slot) => {
      const selected = accessories[slot];
      return selected ? resolveAccessory(accessoryCatalog[selected], accessoryContext).layers : [];
    }),
    ...(seatedExpression ? [seatedExpression] : []),
  ].sort((left, right) => left.order - right.order) : undefined;
  const seated = useSeatedPreview(seatedLayers);
  const resolvedStudyProps = seatedLayers ? resolveStudyProps(assembly.id, studyProps) : undefined;
  const study = useStudyProps(resolvedStudyProps?.layers ?? [], seated.revision);
  const studyDiagnostics = [...(resolvedStudyProps?.diagnostics ?? [])];
  if (study.failed.length > 0) studyDiagnostics.push(`Could not load ${study.failed.map(({ label }) => label.toLowerCase()).join(', ')}.`);
  if (study.pending) studyDiagnostics.push('Loading study props…');
  const seatedStageLayers = seatedLayers && [
    ...seatedLayers.map((layer) => ({
      ...layer,
      hidden: layer.id === 'chair' && !studyProps.chair,
      onImageStatus: (success: boolean) => seated.noteImage(layer.loadId, success),
    })),
    ...study.layers,
  ].sort((left, right) => left.order - right.order);
  const failedOutfit = outfit.layers.filter(({ loadId }) => outfit.loads[loadId] === 'failed');
  const outfitReady = outfit.layers.every(({ loadId }) => outfit.loads[loadId] === 'loaded');
  const { attempt: outfitAttempt, layers: outfitLayers } = outfit;

  // A ready attempt may be superseded in the same React batch. Keep it only after it reaches the stage.
  useLayoutEffect(() => {
    if (outfitReady) lastVisibleOutfit.current = { attempt: outfitAttempt, layers: outfitLayers };
  }, [outfitAttempt, outfitLayers, outfitReady]);

  const committed = outfit.committed;
  const visibleOutfit = outfitReady ? outfitLayers : committed?.layers;
  const bodyVisible = !hidden.has('body') && !!visibleOutfit?.some(({ id }) => id === 'body');
  const expressionArtwork = useExpressionArtwork(assembly.id, expression, bodyVisible);
  const stageLayers: StageLayer[] = [
    ...layers.filter((layer) => !isWardrobeLayer(layer)),
    ...accessoryArtwork.stageLayers,
    ...(expressionArtwork.stageLayer ? [expressionArtwork.stageLayer] : []),
    ...(!outfitReady && committed ? committed.layers
      .map((layer) => ({ ...layer, outfitAttempt: committed.attempt })) : []),
    ...outfit.layers.map((layer) => ({ ...layer, outfitAttempt: outfit.attempt, pending: !outfitReady })),
  ].sort((left, right) => left.order - right.order);

  function updateOutfitLoad(id: string, attempt: number, failed: boolean) {
    const status: LoadStatus = failed ? 'failed' : 'loaded';
    setOutfit((current) => {
      if (attempt !== current.attempt || current.loads[id] !== undefined) return current;
      return { ...current, loads: { ...current.loads, [id]: status } };
    });
  }
  const failedHair = hairLayers.filter(({ id }) => hair.loads[id] === 'failed');
  const hairReady = hairstyle !== undefined && missingHair.length === 0 && hairLayers.every(({ id }) => hair.loads[id] === 'loaded');
  let hairMessage = `Loading ${hairstyle?.label ?? 'hairstyle'}…`;
  if (incompatible) hairMessage = 'This hairstyle is incompatible with the selected standing body.';
  else if (missingHair.length > 0) {
    hairMessage = `Missing ${missingHair.map(({ id }) => id).join(' and ')}. ${hairstyle?.missingArt ?? ''}`.trim();
  } else if (failedHair.length > 0) {
    hairMessage = `${failedHair.map(({ label }) => label).join(' and ')} failed to load. The hairstyle is incomplete.`;
  }
  const panel = { backgroundColor: colors.surface, borderColor: colors.border };
  const ink = { color: colors.text };
  const muted = { color: colors.textSecondary };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.page}>
          <View style={styles.header}>
            <Text accessibilityRole="header" style={[Tokens.typography.title, ink]}>Cozy Storybook artwork</Text>
            <Text style={[Tokens.typography.body, muted]}>{assembly.label} {seated.visible ? 'seated' : 'standing'} assembly</Text>
            <View style={styles.options}>
              {[maleAssembly, femaleAssembly].map((option) => (
                <Option
                  key={option.id}
                  label={option.label}
                  selected={option.id === assembly.id}
                  onPress={() => onAssemblyChange(option)}
                />
              ))}
            </View>
            <Text accessibilityRole="header" style={[styles.field, ink]}>Pose</Text>
            <View style={styles.options}>
              {bodyPoseOptions.map(({ id, label }) => (
                <Option key={id} label={label} selected={requestedPose === id}
                  testID={`artwork-pose-${id}`} onPress={() => onSelectPose(id)} />
              ))}
            </View>
          </View>

          <View style={[styles.columns, width >= 760 && styles.wideColumns]}>
            <View style={[styles.panel, panel]}>
              <View style={[styles.stageWell, { backgroundColor: colors.background, borderColor: colors.border }]}>
                <View aria-hidden={seated.visible} accessibilityElementsHidden={seated.visible} importantForAccessibility={seated.visible ? 'no-hide-descendants' : 'auto'}>
                  <RasterStage
                    stageId={seated.visible ? 'artwork-standing-standby' : 'artwork-stage'}
                    showColorStatus={!seated.visible}
                    size={size}
                    background={background}
                    assembly={assembly}
                    layers={stageLayers}
                    showGuides={showGuides}
                    hairReady={hairReady}
                    hairAttempt={hair.attempt}
                    hairOverrides={hairOverrides}
                    hairRegistration={hairstyle?.placement ?? assembly.hairRegistration}
                    colorConfiguration={colorConfiguration}
                    onImageError={(id, attempt) => updateLoad(id, 'failed', attempt)}
                    onImageLoad={(id, attempt) => updateLoad(id, 'loaded', attempt)}
                    onOutfitImageLoad={updateOutfitLoad}
                  />
                </View>
                {seatedStageLayers && !seated.failed && (
                  <View
                    aria-hidden={!seated.visible}
                    accessibilityElementsHidden={!seated.visible}
                    importantForAccessibility={seated.visible ? 'auto' : 'no-hide-descendants'}
                    style={[styles.seatedStage, !seated.visible && styles.seatedPending]}>
                    <RasterStage
                      key={seated.revision}
                      stageId={seated.visible ? 'artwork-stage' : 'artwork-seated-pending'}
                      poseLabel="seated"
                      reportImagesOnDisplay
                      showColorStatus={seated.visible}
                      onColorStatus={seated.noteColors}
                      size={size}
                      background={background}
                      assembly={assembly}
                      layers={seatedStageLayers}
                      showGuides={false}
                      attachmentGuides={seated.visible && showStudyGuides ? (
                        <StudyAttachmentGuides size={size} attachments={studyAttachments[assembly.id]} />
                      ) : undefined}
                      hairReady
                      hairAttempt={0}
                      hairOverrides={hairOverrides}
                      hairRegistration={hairstyle?.placement ?? assembly.hairRegistration}
                      colorConfiguration={colorConfiguration}
                      onImageError={(id, attempt) => updateLoad(id, 'failed', attempt)}
                      onImageLoad={(id, attempt) => updateLoad(id, 'loaded', attempt)}
                      onOutfitImageLoad={updateOutfitLoad}
                    />
                  </View>
                )}
              </View>
              {(poseDiagnostic || seated.pending || seated.failed) && (
                <Text accessibilityLiveRegion="polite" testID="artwork-pose-status" style={muted}>
                  {poseDiagnostic ?? (seated.failed ? 'Seated artwork could not load. Showing standing.' : 'Loading seated artwork…')}
                </Text>
              )}
              {seated.failed && <Option label="Retry seated artwork" testID="artwork-pose-retry" selected={false} onPress={seated.retry} />}
              {requestedPose === 'seated-studying' && (
                <StudyPropControls selection={studyProps} onToggle={onToggleStudyProp}
                  showGuides={showStudyGuides} onToggleGuides={onToggleStudyGuides} />
              )}
              {seated.visible && studyDiagnostics.length > 0 && (
                <Text accessibilityLiveRegion="polite" testID="artwork-prop-status" style={muted}>
                  {studyDiagnostics.join(' ')}
                </Text>
              )}
              {seated.visible && study.failed.length > 0 && (
                <Option label="Retry study props" testID="artwork-prop-retry" selected={false} onPress={study.retry} />
              )}
              {!seated.visible && (!hairReady || !outfitReady || diagnostics.length > 0 || accessoryArtwork.diagnostics.length > 0 || expressionArtwork.diagnostic || stageLayers.length === 0) && (
                <View accessibilityLiveRegion="polite" style={[styles.diagnostic, { borderColor: colors.border }]}>
                  {!hairReady && <Text testID="artwork-missing-hair" style={[styles.field, ink]}>{hairMessage}</Text>}
                  {failedHair.length > 0 && <Option label="Retry hairstyle" selected={false} onPress={() => selectHairstyle(hair.id, true)} />}
                  {diagnostics.map((message, index) => <Text key={message} testID={`artwork-wardrobe-diagnostic-${index}`} style={muted}>{message}</Text>)}
                  {!outfitReady && (
                    <Text testID="artwork-wardrobe-status" style={[styles.field, ink]}>
                      {failedOutfit.length ? `Outfit could not load. Failed layers: ${failedOutfit.map(({ label }) => label).join(', ')}.` : 'Loading outfit…'}
                    </Text>
                  )}
                  {failedOutfit.length > 0 && (
                    <Option label="Retry outfit" selected={false} onPress={() => changeAppearance((value) => value, true)} />
                  )}
                  {accessoryArtwork.diagnostics.map(({ slot, text, retryLabel }) => (
                    <View key={slot}>
                      <Text testID={`artwork-accessory-${retryLabel ? 'error' : 'diagnostic'}-${slot}`} style={muted}>{text}</Text>
                      {retryLabel && <Option label={retryLabel} selected={false} onPress={() => accessoryArtwork.retry(slot)} />}
                    </View>
                  ))}
                  {expressionArtwork.diagnostic && (
                    <View>
                      <Text testID="artwork-expression-status" style={muted}>{expressionArtwork.diagnostic} Showing Neutral.</Text>
                      {expressionArtwork.failed && (
                        <Option label="Retry expression" testID="expression-retry" selected={false} onPress={expressionArtwork.retry} />
                      )}
                    </View>
                  )}
                  {stageLayers.length === 0 && <Text style={muted}>All artwork layers are hidden.</Text>}
                </View>
              )}
              <ColorControls
                configuration={colorConfiguration}
                outfit={selection}
                coveredTop={coveredTop}
                onChange={(channel, value) => onChangeColor(channel, selection, value)}
                onRestore={onRestoreColors}
              />
            </View>

            <View style={[styles.panel, panel]}>
              <Text accessibilityRole="header" style={[styles.heading, ink]}>Hairstyles</Text>
              <View style={styles.options}>
                {getCompatibleHairstyles(assembly).map((style) => {
                  const { hairLayers: preview, missingHair: missing } = resolveHairstyle(assembly, style.id);
                  const selected = hair.id === style.id;
                  return (
                    <Pressable
                      key={style.id}
                      accessibilityRole="button"
                      accessibilityLabel={style.label}
                      accessibilityState={{ selected }}
                      aria-pressed={selected}
                      onPress={() => selectHairstyle(style.id)}
                      style={({ pressed }) => [
                        styles.hairstyle,
                        { borderColor: selected ? colors.accent : colors.border, backgroundColor: colors.background },
                        pressed && styles.pressed,
                      ]}>
                      {missing.length === 0 ? (
                        <View accessible={false} style={styles.thumbnail}>
                          <Image source={preview[0]?.asset} style={styles.thumbnailLayer} />
                          <Image source={assembly.registeredBody} style={styles.thumbnailLayer} />
                          <Image source={preview[1]?.asset} style={styles.thumbnailLayer} />
                        </View>
                      ) : <Text style={muted}>Art pending</Text>}
                      <Text style={[styles.hairstyleLabel, ink]}>{style.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <ExpressionControls assembly={assembly} selection={expression} onSelect={onSelectExpression} />
              <AccessoryControls
                selection={accessories}
                context={accessoryContext}
                onEquip={onEquipAccessory}
                onRestore={onRestoreAccessories}
              />
              <Text accessibilityRole="header" style={[styles.heading, ink]}>Stage</Text>
              <Text style={[styles.field, ink]}>Display size</Text>
              <View style={styles.options}>
                <Option label="128 units" selected={size === 128} onPress={() => setSize(128)} />
                <Option label="256 units" selected={size === 256} onPress={() => setSize(256)} />
              </View>
              <Text style={[styles.field, ink]}>Background</Text>
              <View style={styles.options}>
                {backgrounds.map(({ id, label }) => (
                  <Option key={id} label={label} selected={background === id} onPress={() => setBackground(id)} />
                ))}
              </View>
              <Option label="Alignment guides" selected={showGuides} onPress={() => setShowGuides(!showGuides)} />
              {showGuides && <Text style={muted}>Teal shows anatomy and ground. Magenta shows hair bounds, pins, and eye clear zones.</Text>}

              <Text accessibilityRole="header" style={[styles.heading, ink]}>Development layer overrides</Text>
              <View style={styles.options}>
                {drawableLayers.map(({ id, label, slot }) => {
                  const hairOverride = slot === 'hair-back' || slot === 'hair-front';
                  return (
                    <Option
                      key={id}
                      label={label}
                      disabled={slot === 'hand' && !fittedHands}
                      selected={hairOverride ? !hairOverrides.has(slot) : !hidden.has(id) && (slot !== 'hand' || fittedHands)}
                      onPress={() => toggleLayer(hairOverride ? slot : id, hairOverride)}
                    />
                  );
                })}
                {accessoryArtwork.stageLayers.map(({ id, label }) => (
                  <Option key={id} label={`Show ${label} layer`} selected={!hidden.has(id)} onPress={() => toggleLayer(id)} />
                ))}
              </View>
              <Option label="Use full registered body" selected={showFullBody}
                onPress={() => changeAppearance((current) => ({ ...current, showFullBody: !current.showFullBody }))} />
              {showFullBody && <Text style={muted}>The full base includes baked innerwear and feet. Hide clothing to inspect the landmarks.</Text>}
              <WardrobeControls
                assembly={assembly}
                selection={selection}
                coveredTop={coveredTop}
                onChange={(selection) => changeOutfit(() => selection)}
                onEquip={(slot, id) => {
                  if (id === null ? slot !== 'outerwear' : wardrobeCatalog[id].slot !== slot) return;
                  changeOutfit((current) => ({ ...current, [slot]: id }));
                }}
                onRestore={() => changeOutfit(() => approvedOutfits[assembly.id])}
              />
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { alignItems: 'center', paddingHorizontal: 12, paddingVertical: 24 },
  page: { width: '100%', maxWidth: 940, gap: 16 },
  header: { gap: 4 },
  columns: { gap: 16 },
  wideColumns: { flexDirection: 'row' },
  panel: { flex: 1, minWidth: 0, borderRadius: 14, borderWidth: 1, padding: 12, gap: 10 },
  stageWell: { alignItems: 'center', justifyContent: 'center', minHeight: 280, borderRadius: 10, borderWidth: 1 },
  seatedStage: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  seatedPending: { opacity: 0 },
  diagnostic: { borderTopWidth: 1, paddingTop: 10, gap: 4 },
  heading: { fontSize: 18, fontWeight: '600', lineHeight: 24 },
  field: { fontSize: 14, fontWeight: '600' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  hairstyle: { width: 108, minHeight: 110, alignItems: 'center', justifyContent: 'center', padding: 6, borderWidth: 1, borderRadius: 8 },
  thumbnail: { width: 84, height: 68, overflow: 'hidden' },
  thumbnailLayer: { position: 'absolute', width: 148, height: 148, left: -32, top: 0 },
  hairstyleLabel: { textAlign: 'center', fontSize: 13 },
  option: {
    alignSelf: 'flex-start', justifyContent: 'center', minHeight: 44,
    paddingVertical: 8, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1,
  },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.5 },
});
