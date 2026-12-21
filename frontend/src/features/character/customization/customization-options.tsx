import { useState, type ReactNode } from 'react';
import { Image } from 'expo-image';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { CozyMeadow } from '@/shared/theme';

import { accessoryCatalog, resolveAccessory, type AccessorySlot } from '../artwork/accessory-catalog';
import { getCompatibleHairstyles } from '../artwork/catalog';
import { getChannelColor, isGarmentColor, parseHexColor, setChannelColor, type ColorChannel } from '../artwork/color-config';
import { palettes } from '../artwork/color-controls';
import { ColorPicker } from '../artwork/color-picker';
import { outfitPresets, wardrobeCatalog, type OutfitSelection, type WardrobeSlot } from '../artwork/wardrobe-catalog';
import { inspectWardrobeItem, matchesOutfit, resolveWardrobeArtwork } from '../artwork/wardrobe-resolver';
import { assemblies, defaultBody, defaultCharacter } from './character-config';
import { useCharacterDraft } from './character-draft';
import { StandingCharacter } from './standing-character';

const { colors, controls, typography } = CozyMeadow;
const categories = ['Body', 'Hair', 'Outfit', 'Accessories'] as const;
export type Category = typeof categories[number];
const icons: Record<Category, string> = {
  Body: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2Z',
  Hair: 'M8 20H4c-2-3 1-4 1-9a7 7 0 0 1 14 0c0 5 3 6 1 9h-4m-8 0c2-4 0-6 1-9 2 0 4-1 5-4 0 2 2 4 3 4 1 3-1 5-1 9',
  Outfit: 'm8 4-6 4 3 5 3-2v10h8V11l3 2 3-5-6-4c-1 4-7 4-8 0Z',
  Accessories: 'M10 10 4 6Q2 5 2 8v6q0 3 3 1l5-3m4-2 6-4q2-1 2 2v6q0 3-3 1l-5-3m-4-2h4v3h-4zm0 3-5 7m9-7 5 7',
};
const outfitGroups = [
  ['outfits', 'Outfits'], ['top', 'Tops'], ['bottom', 'Bottoms'], ['outerwear', 'Outerwear'], ['footwear', 'Footwear'],
] as const;
const colorLabels: Record<ColorChannel, string> = {
  skin: 'Skin', hair: 'Hair', eyes: 'Eyes', top: 'Top', bottom: 'Bottom', footwear: 'Footwear',
};
const hidden = new Set<string>();

export function CustomizationTabs({ selected, onSelect }: { selected: Category; onSelect: (id: Category) => void }) {
  return (
    <View accessibilityRole="tablist" style={styles.row}>
      {categories.map((id) => {
        const active = selected === id;
        return (
          <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: active }} aria-selected={active}
            testID={`category-${id.toLowerCase()}`} onPress={() => onSelect(id)}
            style={[styles.tab, active && controls.primary]}>
            <Svg width={22} height={22} viewBox="0 0 24 24" aria-hidden>
              <Path d={icons[id]} stroke={active ? colors.onPrimary : colors.text} strokeWidth={1.6}
                strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </Svg>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}
              style={[styles.categoryText, active && styles.activeText]}>{id}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Choice({ label, selected, onPress, children, issue }: {
  label: string; selected: boolean; onPress: () => void; children?: ReactNode; issue?: string;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={issue}
      accessibilityState={{ selected, disabled: !!issue }} aria-pressed={selected} disabled={!!issue}
      onPress={onPress} style={[styles.tile, selected && styles.selectedTile, issue && styles.unavailable]}>
      {children}
      <Text style={styles.tileText}>{label}</Text>
      {!!issue && <Text style={styles.muted}>Unavailable</Text>}
      {selected && <Text aria-hidden style={styles.check}>✓</Text>}
    </Pressable>
  );
}

function Filters<T extends string>({ items, selected, onSelect }: {
  items: readonly (readonly [T, string])[]; selected: T; onSelect: (id: T) => void;
}) {
  return (
    <View style={styles.filters}>
      {items.map(([id, label]) => (
        <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: selected === id }}
          aria-pressed={selected === id} onPress={() => onSelect(id)}
          style={[styles.filter, selected === id && controls.primary]}>
          <Text style={[styles.tabText, selected === id && styles.activeText]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function AccessoryArt({ asset, center: [x, y], span }: { asset: number; center: readonly [number, number]; span: number }) {
  const scale = 54 / span;
  return (
    <View style={styles.accessoryArt}>
      <Image source={asset} accessible={false}
        style={{ position: 'absolute', width: 512 * scale, height: 512 * scale, left: 35 - x * scale, top: 23 - y * scale }} />
    </View>
  );
}

export function CustomizationOptions({ category }: { category: Category }) {
  const { character, selectBody, updateCharacter } = useCharacterDraft();
  const { body, hairstyle, outfit, accessories } = character;
  const defaults = defaultCharacter(body);
  const assembly = assemblies[body];
  const [group, setGroup] = useState<(typeof outfitGroups)[number][0]>('outfits');
  const [slot, setSlot] = useState<AccessorySlot>('eyewear');
  const [issue, setIssue] = useState('');
  const context = { body, hairstyle, outfit, pose: 'standing' } as const;
  const heading = category === 'Hair' ? 'Hairstyle' : category;

  function pickOutfit(selection: OutfitSelection) {
    const result = resolveWardrobeArtwork(assembly, selection, hidden, false, hairstyle);
    const problem = result.diagnostics[0];
    setIssue(problem ?? (group === 'top' && result.coveredTop ? 'Outerwear covers the selected top.' : ''));
    if (!problem) updateCharacter((current) => ({ ...current, outfit: selection }));
  }

  function reset() {
    setIssue('');
    switch (category) {
      case 'Body': selectBody(defaultBody); break;
      case 'Hair': updateCharacter((current) => ({ ...current, hairstyle: defaults.hairstyle })); break;
      case 'Outfit': updateCharacter((current) => ({ ...current, outfit: defaults.outfit })); break;
      case 'Accessories': updateCharacter((current) => ({ ...current, accessories: defaults.accessories })); break;
    }
  }

  function accessory(id: typeof accessories[AccessorySlot]) {
    updateCharacter((current) => ({ ...current, accessories: { ...current.accessories, [slot]: id } }));
  }

  return (
    <View style={styles.options}>
      <View style={styles.sectionHeader}>
        <Text accessibilityRole="header" style={styles.title}>{heading}</Text>
        <Pressable style={[controls.button, controls.secondary, styles.reset]} accessibilityRole="button"
          accessibilityLabel={`Reset ${category.toLowerCase()}`} onPress={reset}>
          <Text style={styles.tileText}>↺ Reset</Text>
        </Pressable>
      </View>
      {category === 'Body' && (
        <View style={styles.row}>
          {(['male', 'female'] as const).map((id) => (
            <Choice key={id} label={assemblies[id].label} selected={body === id} onPress={() => selectBody(id)}>
              <View style={styles.bodyArt}><StandingCharacter character={defaultCharacter(id)} size={112} /></View>
            </Choice>
          ))}
        </View>
      )}
      {category === 'Hair' && (
        <View style={styles.row}>
          {getCompatibleHairstyles(assembly).map(({ id, label }) => (
            <Choice key={id} label={label} selected={id === hairstyle}
              onPress={() => updateCharacter((current) => ({ ...current, hairstyle: id }))}>
              <View style={styles.hairArt}><StandingCharacter character={{ ...defaults, hairstyle: id }} size={132} /></View>
            </Choice>
          ))}
        </View>
      )}
      {category === 'Outfit' && (
        <>
          <Filters items={outfitGroups} selected={group} onSelect={(id) => { setGroup(id); setIssue(''); }} />
          <ScrollView key={group} horizontal keyboardShouldPersistTaps="always" showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {group === 'outfits' ? [{ label: 'Starter', outfit: defaults.outfit }, ...outfitPresets.map(({ label, outfits }) => ({
              label, outfit: outfits[body],
            }))].map(({ label, outfit: selection }) => (
              <View key={label} style={styles.wardrobeTile}>
                <Choice label={label} selected={matchesOutfit(outfit, selection)} onPress={() => pickOutfit(selection)}>
                  <View style={styles.bodyArt}><StandingCharacter character={{ ...defaults, outfit: selection }} size={104} /></View>
                </Choice>
              </View>
            )) : (
              <>
                {group === 'outerwear' && (
                  <View style={styles.wardrobeTile}>
                    <Choice label="No outerwear" selected={outfit.outerwear === null} onPress={() => pickOutfit({ ...outfit, outerwear: null })} />
                  </View>
                )}
                {Object.values(wardrobeCatalog).filter((item) => item.slot === group && item.compatibleBodies.includes(body)).map((item) => {
                  const fit = inspectWardrobeItem(assembly, item.id, group);
                  const selection = { ...outfit, [group]: item.id } as OutfitSelection;
                  const center: Record<WardrobeSlot, number> = { top: 269, bottom: 351, outerwear: 300, footwear: 409 };
                  return (
                    <View key={item.id} style={styles.wardrobeTile}>
                      <Choice label={item.label} selected={outfit[group] === item.id} issue={fit.issue} onPress={() => pickOutfit(selection)}>
                        {fit.fit?.layers.garment !== undefined && (
                          <AccessoryArt asset={fit.fit.layers.garment} center={[256, center[group]]} span={group === 'footwear' ? 128 : 230} />
                        )}
                      </Choice>
                    </View>
                  );
                })}
              </>
            )}
          </ScrollView>
          {!!issue && <Text accessibilityLiveRegion="polite" style={styles.muted}>{issue}</Text>}
        </>
      )}
      {category === 'Accessories' && (
        <>
          <Filters items={ [['eyewear', 'Eyewear'], ['hair-accessory', 'Hair accessory']] as const}
            selected={slot} onSelect={setSlot} />
          <View style={styles.row}>
            <Choice label="None" selected={accessories[slot] === null} onPress={() => accessory(null)}>
              <Text style={styles.none}>⊘</Text>
            </Choice>
            {Object.values(accessoryCatalog).filter((item) => item.slot === slot).map((item) => {
              const { issue: incompatible } = resolveAccessory(item, context);
              return (
                <Choice key={item.id} label={item.label} selected={accessories[slot] === item.id}
                  issue={incompatible} onPress={() => accessory(item.id)}>
                  <AccessoryArt {...item.thumbnail} />
                </Choice>
              );
            })}
          </View>
        </>
      )}
      {category === 'Body' && <MaterialColors channels={['skin', 'eyes']} />}
      {category === 'Hair' && <MaterialColors channels={['hair']} />}
      {category === 'Outfit' && group !== 'outerwear' && (
        <MaterialColors key={group} channels={group === 'outfits' ? ['top', 'bottom', 'footwear'] : [group]} />
      )}
    </View>
  );
}

function MaterialColors({ channels }: { channels: readonly [ColorChannel, ...ColorChannel[]] }) {
  const { character, updateCharacter } = useCharacterDraft();
  const [channel, setChannel] = useState(channels[0]);
  const item = isGarmentColor(channel) ? character.outfit[channel] : undefined;
  const title = channel === 'skin' ? 'Skin tone' : channel === 'eyes' ? 'Eye color' : `${colorLabels[channel]} color`;
  return (
    <View style={styles.material}>
      {channels.length > 1 && (
        <Filters items={channels.map((id) => [id, colorLabels[id]] as const)} selected={channel} onSelect={setChannel} />
      )}
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      <ColorOptions key={`${character.body}-${channel}-${item ?? ''}`} channel={channel}
        value={getChannelColor(character.colors, channel, character.outfit)}
        onChange={(value) => updateCharacter((current) => {
          const colors = setChannelColor(current.colors, channel, current.outfit, value);
          return colors === current.colors ? current : { ...current, colors };
        })} />
    </View>
  );
}

function ColorOptions({ channel, value, onChange }: {
  channel: ColorChannel; value: string | undefined; onChange: (value: string | undefined) => void;
}) {
  const [input, setInput] = useState(value ?? '');
  const [previous, setPrevious] = useState(value);
  if (value !== previous) {
    setPrevious(value);
    setInput(value ?? '');
  }
  const label = colorLabels[channel];
  const invalid = input.trim().length > 0 && parseHexColor(input) === undefined;
  function update(text: string) {
    const hex = parseHexColor(text);
    setInput(hex ?? text);
    if (hex) onChange(hex);
  }

  return (
    <>
      <View style={styles.swatches}>
        {palettes[channel].map(([id, name, hex]) => (
          <Pressable key={id} accessibilityRole="button" accessibilityLabel={`${label} color ${name}`}
            accessibilityState={{ selected: hex === value }} aria-pressed={hex === value}
            onPress={() => { setInput(hex); onChange(hex); }}
            style={[styles.swatch, hex === value && styles.selectedTile]}>
            <View style={[styles.dot, { backgroundColor: hex }]} />
          </Pressable>
        ))}
      </View>
      <View style={styles.row}>
        <TextInput accessibilityLabel={`${label} hex color`} maxLength={16} autoCapitalize="characters" autoCorrect={false}
          placeholder="Original" placeholderTextColor={colors.secondaryText} value={input} onChangeText={update}
          style={[controls.field, styles.hex]} />
        <ColorPicker label={`Pick ${label.toLowerCase()} color`} testID={`pick-${channel}`}
          value={value ?? palettes[channel][0][2]} onChange={update} />
      </View>
      {invalid && <Text accessibilityLiveRegion="polite" style={styles.muted}>Enter a six-digit hex color.</Text>}
      <Pressable style={[controls.button, controls.secondary, styles.reset]} accessibilityRole="button"
        accessibilityLabel={`Reset ${label.toLowerCase()} color`} onPress={() => { setInput(''); onChange(undefined); }}>
        <Text style={styles.tileText}>↺ Reset color</Text>
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  tab: { flex: 1, minWidth: 0, height: 56, alignItems: 'center', justifyContent: 'center', gap: 3, borderRadius: 13, paddingHorizontal: 2,
    borderWidth: 1, borderColor: colors.fieldBorder, backgroundColor: colors.field },
  tabText: { ...typography.note, color: colors.text, fontSize: 11, textAlign: 'center' },
  categoryText: { ...typography.note, color: colors.text, fontSize: 11, fontWeight: '600', textAlign: 'center', width: '100%' },
  activeText: { color: colors.onPrimary },
  options: { gap: 8 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { ...typography.button, color: colors.text },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  filter: { minHeight: 44, borderRadius: 10, borderWidth: 1, borderColor: colors.fieldBorder,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 7, backgroundColor: colors.field },
  tile: { minWidth: 0, flex: 1, minHeight: 62, backgroundColor: colors.field, borderColor: colors.cardBorder,
    borderWidth: 2, borderRadius: 14, alignItems: 'center', justifyContent: 'center', padding: 4 },
  selectedTile: { borderColor: colors.primary },
  unavailable: { opacity: 0.6 },
  tileText: { ...typography.note, color: colors.text, textAlign: 'center', fontWeight: '600' },
  muted: { ...typography.note, color: colors.secondaryText },
  check: { position: 'absolute', top: 4, right: 4, width: 18, height: 18, lineHeight: 18, borderRadius: 9,
    overflow: 'hidden', textAlign: 'center', backgroundColor: colors.primary, color: colors.onPrimary },
  bodyArt: { alignItems: 'center', justifyContent: 'center', height: 98 },
  hairArt: { width: '100%', height: 78, alignItems: 'center', overflow: 'hidden' },
  wardrobeTile: { width: 93 },
  accessoryArt: { width: 70, height: 46, overflow: 'hidden' },
  none: { color: colors.text, fontSize: 32, lineHeight: 46 },
  reset: { alignSelf: 'flex-start', paddingVertical: 4 },
  material: { gap: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.cardBorder },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  swatch: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: 'transparent',
    alignItems: 'center', justifyContent: 'center' },
  dot: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: colors.cardBorder },
  hex: { ...typography.body, color: colors.text, flex: 1, paddingRight: 12 },
});
