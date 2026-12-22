import { resolveArtworkLayers, type ArtworkAssembly, type HairstyleId } from './catalog';
import {
  approvedOutfits, wardrobeCatalog, wardrobeSlots,
  type ComposedRasterLayer, type GarmentId, type OutfitSelection, type ReadyRasterEntry, type WardrobeSlot,
} from './wardrobe-catalog';

const anatomy = {
  male: {
    neck: require('@/assets/characters/artwork/wardrobe/male-neck-body.png'),
    upper: require('@/assets/characters/artwork/wardrobe/male-uncovered-upper.png'),
    underwear: require('@/assets/characters/artwork/wardrobe/male-underwear.png'),
    bare: require('@/assets/characters/artwork/wardrobe/male-bare-legs.png'),
    feet: require('@/assets/characters/artwork/wardrobe/male-bare-feet.png'),
    sneaker: require('@/assets/characters/artwork/wardrobe/footwear-refinement/male-sneaker-legs.png'),
    boot: require('@/assets/characters/artwork/wardrobe/footwear-refinement/male-boot-legs.png'),
  },
  female: {
    neck: require('@/assets/characters/artwork/wardrobe/female-neck-body.png'),
    upper: require('@/assets/characters/artwork/wardrobe/female-uncovered-upper.png'),
    underwear: require('@/assets/characters/artwork/wardrobe/female-underwear.png'),
    bare: require('@/assets/characters/artwork/wardrobe/female-bare-legs.png'),
    feet: require('@/assets/characters/artwork/wardrobe/female-bare-feet.png'),
    sneaker: require('@/assets/characters/artwork/wardrobe/footwear-refinement/female-sneaker-legs.png'),
    boot: require('@/assets/characters/artwork/wardrobe/female-boot-legs.png'),
  },
} as const;

const stagePlacement = { scale: 1, origin: [0, 0] } as const;
type ItemInspection = ReturnType<typeof inspectWardrobeItem>;

export function matchesOutfit(left: OutfitSelection, right: OutfitSelection) {
  return wardrobeSlots.every((slot) => left[slot] === right[slot]);
}

export function inspectWardrobeItem(assembly: ArtworkAssembly, id: GarmentId, slot?: WardrobeSlot) {
  const item = wardrobeCatalog[id];
  const fit = item?.variants[assembly.id];
  if (!item) return { fit: undefined, item: undefined, issue: `Unknown wardrobe item ${id}.` };
  if ((slot && item.slot !== slot) || !item.compatiblePoses.includes('standing') || !item.compatibleBodies.includes(assembly.id)) {
    return { fit: undefined, item, issue: `${item.label} is incompatible with this slot or standing body.` };
  }
  const missing = item.requiredAssets.filter((role) => fit?.layers[role] === undefined);
  return {
    item, fit: missing.length ? undefined : fit,
    issue: missing.length ? `${item.label} is missing required artwork (${missing.join(', ')}).` : undefined,
  };
}

export function resolveWardrobeArtwork(
  assembly: ArtworkAssembly, outfit: OutfitSelection, hidden: ReadonlySet<string>,
  showFullBody: boolean, hairstyleId: HairstyleId,
) {
  const base = resolveArtworkLayers(assembly, hidden, showFullBody, hairstyleId);
  const approved = approvedOutfits[assembly.id];
  const diagnostics: string[] = [];
  if (matchesOutfit(outfit, approved) && wardrobeSlots.every((slot) => {
    const id = outfit[slot];
    return id === null || !inspectWardrobeItem(assembly, id, slot).issue;
  })) {
    return { ...base, diagnostics, coveredTop: undefined };
  }

  function selected(slot: WardrobeSlot): ItemInspection | undefined {
    const id = outfit[slot];
    if (!id) return undefined;
    const result = inspectWardrobeItem(assembly, id, slot);
    const conflicts = result.fit?.incompatibleWith?.filter((other) => wardrobeSlots.some((key) => outfit[key] === other));
    const issue = conflicts?.length
      ? `${result.item?.label} is incompatible with ${conflicts.map((other) => wardrobeCatalog[other].label).join(', ')}.`
      : result.issue;
    if (!issue) return result;
    diagnostics.push(issue);
    const fallback = approved[slot];
    if (fallback && fallback !== id) {
      const replacement = inspectWardrobeItem(assembly, fallback, slot);
      if (!replacement.issue) {
        diagnostics.push(`Preview uses ${replacement.item?.label}. The selected item is retained.`);
        return replacement;
      }
    }
  }

  const selectedTop = selected('top');
  const selectedBottom = selected('bottom');
  const selectedCoat = selected('outerwear');
  const selectedFootwear = selected('footwear');

  function isVisible(entry?: ItemInspection) {
    return entry?.item && entry.fit && !hidden.has(entry.item.id);
  }
  const coatVisible = isVisible(selectedCoat);
  const topCovered = coatVisible && selectedCoat?.item?.coversTop;
  const sleeveOwner = coatVisible ? selectedCoat : isVisible(selectedTop) ? selectedTop : undefined;
  const bodyVisible = !hidden.has('body');
  const footFit = isVisible(selectedFootwear) ? selectedFootwear?.item?.ankleFit : undefined;
  const longBottom = isVisible(selectedBottom) && selectedBottom?.item?.coversLegs;
  const source = anatomy[assembly.id];
  const fitting = bodyVisible && !showFullBody;
  const bottomVisible = isVisible(selectedBottom);
  const sandalFit = fitting && isVisible(selectedFootwear) ? selectedFootwear?.fit?.sandalFit : undefined;
  const sandalTrousers = longBottom && selectedBottom?.item ? sandalFit?.trousers[selectedBottom.item.id] : undefined;

  const clothing: ReadyRasterEntry[] = [];

  function addGarment(entry?: ItemInspection) {
    const item = entry?.item;
    const fit = entry?.fit;
    if (!item || !fit || fit.layers.garment === undefined) return;
    const fittedFootwear = fitting && item.slot === 'footwear' && isVisible(entry);
    const shoePass = longBottom ? 'underTrousers' : 'frontCuffs';
    const fittedAsset = fittedFootwear ? sandalTrousers?.front ?? fit.layers[shoePass] : fit.wornGarment;
    clothing.push({
      id: item.id, label: item.label, slot: item.slot, order: item.order, state: 'ready',
      asset: fitting ? fittedAsset ?? fit.layers.garment : fit.layers.garment,
      sourcePath: item.source, registration: fit.placement, anchors: Object.keys(fit.attachments),
    });
    const rear = sandalTrousers?.rear ?? (!longBottom ? fit.layers.rearRims : undefined);
    if (fittedFootwear && rear !== undefined) clothing.push({
      id: `${item.id}-rear-rims`, label: `${item.label} rear rims`, slot: 'footwear', order: 19, state: 'ready',
      asset: rear, sourcePath: item.source, registration: stagePlacement,
      anchors: Object.keys(fit.attachments),
    });
    const shadow = fittedFootwear && fit.sandalFit ? sandalTrousers?.shadow ?? fit.sandalFit.exposedShadow : undefined;
    if (shadow !== undefined) clothing.push({
      id: `${item.id}-contact-shadow`, label: `${item.label} contact shadow`, slot: 'footwear', order: 23,
      state: 'ready', asset: shadow, sourcePath: item.source, registration: stagePlacement,
      anchors: Object.keys(fit.attachments),
    });
  }
  addGarment(selectedTop);
  addGarment(selectedBottom);
  addGarment(selectedCoat);
  addGarment(selectedFootwear);

  if (sleeveOwner?.item && sleeveOwner.fit) {
    for (const [direction, key, order] of [
      ['right', 'rightHand', 45], ['left', 'leftHand', 46],
    ] as const) {
      const asset = sleeveOwner.fit.layers[key];
      if (asset === undefined) continue;
      clothing.push({
        id: `${direction}-hand`, label: `${direction === 'right' ? 'Right' : 'Left'} hand`, slot: 'hand', order,
        state: 'ready', asset, sourcePath: 'body', registration: stagePlacement,
        anchors: [`${direction}Cuff`],
      });
    }
  }

  const body = base.drawableLayers.find(({ id }) => id === 'body');
  if (body && bodyVisible) {
    const useRegistered = !fitting;
    const neckInsert = fitting ? sleeveOwner?.fit?.neckInsert : undefined;
    if (neckInsert !== undefined) clothing.push({
      ...body, id: 'pajama-neck-insert', label: 'Pajama neck and chest fit', order: body.order + 1,
      asset: neckInsert, registration: stagePlacement,
    });
    clothing.push({
      ...body, asset: useRegistered ? assembly.registeredBody
        : sleeveOwner ? source.neck : source.upper,
    });
    if (fitting && sleeveOwner && !bottomVisible) clothing.push({
      ...body, id: 'body-underwear', label: 'Underlying innerwear', order: 21, asset: source.underwear,
      registration: stagePlacement,
    });
    if (fitting && (!longBottom || !footFit)) {
      const asset = sandalTrousers?.anatomy ?? (longBottom ? source.feet : footFit ? source[footFit] : source.bare);
      clothing.push({
        ...body, id: 'body-lower', label: 'Fitted legs', order: 22, asset,
        registration: stagePlacement,
      });
    }
  }

  const getLoadId = (layer: ReadyRasterEntry) => `${layer.id}-${layer.asset}`;
  const visible: ComposedRasterLayer[] = clothing
    .filter(({ id, slot }) => !hidden.has(id) && (slot !== 'hand' || fitting) && (slot !== 'top' || !topCovered))
    .map((layer) => ({ ...layer, loadId: getLoadId(layer) }));
  const order = (left: ReadyRasterEntry, right: ReadyRasterEntry) =>
    left.order - right.order || left.id.localeCompare(right.id);
  const keep = ({ slot }: ReadyRasterEntry) => slot === 'hair-back' || slot === 'hair-front';
  return {
    ...base,
    layers: [...base.layers.filter(keep), ...visible].sort(order),
    drawableLayers: [...base.drawableLayers.filter((layer) => keep(layer) || layer.id === 'body'), ...clothing]
      .filter((layer, index, all) => all.findIndex(({ id }) => id === layer.id) === index)
      .sort(order),
    fittedHands: fitting && sleeveOwner !== undefined,
    diagnostics,
    coveredTop: topCovered ? selectedTop?.item?.label : undefined,
  };
}
