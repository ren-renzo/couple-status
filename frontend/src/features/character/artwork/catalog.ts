import { stageSize, type Point } from '../model';

export const rasterSize = stageSize * 2;
export const groundY = 224;

type Registration = Readonly<{
  scale: number;
  origin: Point;
}>;

const bodyRegistration = { scale: 0.423, origin: [159, 26] } as const;

// Measured from the approved male crop. Right and left are the character's.
export const sourceLandmarks = {
  crown: [231, 5],
  chin: [232, 419],
  neck: [231, 442],
  rightPupil: [154, 290],
  leftPupil: [309, 290],
  rightEar: [52, 327],
  leftEar: [409, 327],
  rightShoulder: [154, 456],
  leftShoulder: [306, 456],
  rightWrist: [75, 629],
  leftWrist: [388, 629],
  waist: [231, 630],
  rightAnkle: [153, 930],
  leftAnkle: [307, 930],
  rightSole: [150, 982],
  leftSole: [309, 981],
} as const satisfies Record<string, Point>;

export type Landmark = keyof typeof sourceLandmarks;

export function toLogical([x, y]: Point, { scale, origin }: Registration): Point {
  return [(x * scale + origin[0]) / 2, (y * scale + origin[1]) / 2];
}

export const hairRegistration = {
  dimensions: [rasterSize, rasterSize],
  origin: [0, 0],
  headPin: [256, 76],
  rightTemple: [179, 111],
  leftTemple: [333, 111],
  // Pixel box: left, top, right, bottom.
  frontEnvelope: [144, 8, 368, 186],
  rearEnvelope: [144, 8, 368, 208],
  rightEyeClearance: [208, 132, 243, 170],
  leftEyeClearance: [270, 132, 307, 170],
} as const;

export type RasterEntry = Readonly<{
  id: string;
  label: string;
  slot: 'hair-back' | 'body' | 'expression' | 'footwear' | 'bottom' | 'hand' | 'top' | 'outerwear' | 'eyewear' | 'hair-front' | 'hair-accessory';
  order: number;
} & ({
  state: 'ready';
  asset: number;
  sourcePath: string;
  registration: Registration;
  anchors: readonly string[];
  placement?: HairRegistration;
  handFit?: Readonly<{ garment: string; registeredPivot: Point; cuffPivot: Point; rotationDegrees?: number }>;
} | {
  state: 'missing';
  expectedFile: string;
  placement: HairRegistration;
})>;

export type HairRegistration = Readonly<{
  [Key in keyof typeof hairRegistration]: typeof hairRegistration[Key] extends readonly [number, number]
    ? Point : readonly [number, number, number, number]
}>;

export type HairstyleId =
  | 'm1-soft-messy' | 'm2-side-part' | 'm3-textured-short'
  | 'f1-long-wavy' | 'f2-short-bob' | 'f3-high-ponytail';
type BodyType = 'male' | 'female';

export type RasterHairstyle = Readonly<{
  id: HairstyleId;
  label: string;
  compatibleBodies: readonly BodyType[];
  compatiblePoses: readonly 'standing'[];
  requiredLayers: readonly [
    Readonly<{ id: string; slot: 'hair-back'; order: number }>,
    Readonly<{ id: string; slot: 'hair-front'; order: number }>,
  ];
  placement: HairRegistration;
  materialRefs?: readonly string[];
  missingArt?: string;
}>;

export function standingHairstyle(
  id: HairstyleId, label: string, body: BodyType, placement: HairRegistration,
  rear: string, front: string, missingArt?: string,
): RasterHairstyle {
  return {
    id, label, compatibleBodies: [body], compatiblePoses: ['standing'], placement, missingArt,
    requiredLayers: [{ id: rear, slot: 'hair-back', order: 10 }, { id: front, slot: 'hair-front', order: 70 }],
  };
}

export function registeredHairLayer(
  id: string, label: string, slot: 'hair-back' | 'hair-front', placement: HairRegistration, asset: number,
): RasterEntry {
  return {
    id, label, slot, order: slot === 'hair-back' ? 10 : 70, state: 'ready', asset, placement,
    sourcePath: '../references/hairstyle-reference.png',
    registration: { scale: 1, origin: placement.origin },
    anchors: ['headPin', 'rightTemple', 'leftTemple'],
  };
}

export type ArtworkAssembly = Readonly<{
  id: BodyType;
  label: string;
  hairstyles: readonly RasterHairstyle[];
  defaultHairstyleId: HairstyleId;
  catalog: readonly RasterEntry[];
  bodyRegistration: Registration;
  sourceLandmarks: Readonly<Record<string, Point>>;
  hairRegistration: HairRegistration;
  registeredBody: number;
  fit: Readonly<{
    garment: string;
    garmentAsset?: number;
    body: number;
    footwear?: Readonly<{ id: string; wornAsset?: number; rearRimAsset?: number; body: number; combinedBody: number }>;
  }>;
}>;

const m2Placement = { ...hairRegistration, frontEnvelope: [133, 8, 378, 153], rearEnvelope: [145, 111, 367, 165] } as const;
const m3Placement = { ...hairRegistration, frontEnvelope: [130, 5, 384, 151], rearEnvelope: [144, 111, 369, 166] } as const;

export const rasterCatalog: readonly RasterEntry[] = [
  {
    id: 'm1-back', label: 'M1 rear hair', slot: 'hair-back', order: 10, state: 'ready',
    asset: require('@/assets/characters/artwork/male-standing/m1-soft-messy-rear.png'),
    sourcePath: '../references/hairstyle-reference.png',
    registration: { scale: 1, origin: hairRegistration.origin },
    anchors: ['rightEar', 'leftEar'], placement: hairRegistration,
  },
  {
    id: 'body', label: 'Body and neutral face', slot: 'body', order: 20, state: 'ready',
    asset: require('@/assets/characters/artwork/male-standing/body-visible.png'),
    sourcePath: 'body/male-base.png', registration: bodyRegistration, anchors: ['crown', 'neck', 'rightSole', 'leftSole'],
  },
  {
    id: 'sneakers', label: 'Sneakers', slot: 'footwear', order: 30, state: 'ready',
    asset: require('@/assets/characters/artwork/male-standing/sneakers.png'),
    sourcePath: 'outerwear-footwear/sneakers.png', registration: { scale: 0.217, origin: [202, 375] },
    anchors: ['rightAnkle', 'leftAnkle', 'rightSole', 'leftSole'],
  },
  {
    id: 'pants', label: 'Cuffed pants', slot: 'bottom', order: 40, state: 'ready',
    asset: require('@/assets/characters/artwork/male-standing/dark-pants.png'),
    sourcePath: 'bottoms/dark-pants.png', registration: { scale: 0.246, origin: [209, 270] },
    anchors: ['waist', 'rightAnkle', 'leftAnkle'],
  },
  {
    id: 'right-hand', label: 'Right hand', slot: 'hand', order: 45, state: 'ready',
    asset: require('@/assets/characters/artwork/male-standing/right-hand-sweater-fit.png'),
    sourcePath: 'body/male-base.png', registration: { scale: 0.35532, origin: [171.48, 81.52] },
    anchors: ['rightWrist'], handFit: { garment: 'sweater', registeredPivot: [187, 298], cuffPivot: [195, 310] },
  },
  {
    id: 'left-hand', label: 'Left hand', slot: 'hand', order: 46, state: 'ready',
    asset: require('@/assets/characters/artwork/male-standing/left-hand-sweater-fit.png'),
    sourcePath: 'body/male-base.png', registration: { scale: 0.34686, origin: [181.88, 85.96] },
    anchors: ['leftWrist'], handFit: { garment: 'sweater', registeredPivot: [325, 298], cuffPivot: [318, 309] },
  },
  {
    id: 'sweater', label: 'Knitted sweater', slot: 'top', order: 50, state: 'ready',
    asset: require('@/assets/characters/artwork/male-standing/knit-sweater.png'),
    sourcePath: 'tops/knit-sweater.png', registration: { scale: 0.355, origin: [178, 198] },
    anchors: ['neck', 'rightShoulder', 'leftShoulder', 'rightWrist', 'leftWrist', 'waist'],
  },
  {
    id: 'm1-front', label: 'M1 front hair', slot: 'hair-front', order: 70, state: 'ready',
    asset: require('@/assets/characters/artwork/male-standing/m1-soft-messy-front.png'),
    sourcePath: '../references/hairstyle-reference.png',
    registration: { scale: 1, origin: hairRegistration.origin },
    anchors: ['crown', 'rightPupil', 'leftPupil'], placement: hairRegistration,
  },
  registeredHairLayer('m2-rear', 'M2 rear hair', 'hair-back', m2Placement, require('@/assets/characters/artwork/male-standing/m2-side-part-rear.png')),
  registeredHairLayer('m2-front', 'M2 front hair', 'hair-front', m2Placement, require('@/assets/characters/artwork/male-standing/m2-side-part-front.png')),
  registeredHairLayer('m3-rear', 'M3 rear hair', 'hair-back', m3Placement, require('@/assets/characters/artwork/male-standing/m3-textured-short-rear.png')),
  registeredHairLayer('m3-front', 'M3 front hair', 'hair-front', m3Placement, require('@/assets/characters/artwork/male-standing/m3-textured-short-front.png')),
];

export const maleAssembly: ArtworkAssembly = {
  id: 'male', label: 'Male',
  hairstyles: [
    standingHairstyle('m1-soft-messy', 'M1 Soft Messy Hair', 'male', hairRegistration, 'm1-back', 'm1-front'),
    standingHairstyle('m2-side-part', 'M2 Side-Part Hair', 'male', m2Placement, 'm2-rear', 'm2-front'),
    standingHairstyle('m3-textured-short', 'M3 Textured Short Hair', 'male', m3Placement, 'm3-rear', 'm3-front'),
  ],
  defaultHairstyleId: 'm1-soft-messy',
  catalog: rasterCatalog, bodyRegistration, sourceLandmarks, hairRegistration,
  registeredBody: require('@/assets/characters/artwork/male-standing/body-registered.png'),
  fit: { garment: 'sweater', body: require('@/assets/characters/artwork/male-standing/body-sweater-fit.png') },
};

export function getCompatibleHairstyles(assembly: ArtworkAssembly) {
  return assembly.hairstyles.filter((style) =>
    style.compatibleBodies.includes(assembly.id) && style.compatiblePoses.includes('standing'));
}

export function resolveHairstyle(assembly: ArtworkAssembly, id: HairstyleId | null) {
  const hairstyle = getCompatibleHairstyles(assembly).find((style) => style.id === id);
  const required = hairstyle?.requiredLayers ?? [];
  const hairLayers = required.flatMap(({ id, slot, order }) => {
    const entry = assembly.catalog.find((layer) => layer.id === id && layer.slot === slot && layer.state === 'ready');
    return entry?.state === 'ready' ? [{ ...entry, order }] : [];
  });
  const missingHair = required.filter(({ id }) => !hairLayers.some((layer) => layer.id === id));
  return { hairstyle, hairLayers, missingHair, incompatible: id !== null && hairstyle === undefined };
}

export function resolveArtworkLayers(
  assembly: ArtworkAssembly,
  hidden: ReadonlySet<string>,
  showFullBody: boolean,
  hairstyleId: HairstyleId | null = assembly.defaultHairstyleId,
) {
  const fittedHands = !showFullBody && !hidden.has('body') && !hidden.has(assembly.fit.garment);
  const footwear = assembly.fit.footwear;
  const fittedFootwear = !showFullBody && !hidden.has('body') && footwear && !hidden.has(footwear.id);
  const { hairstyle, hairLayers, missingHair, incompatible } = resolveHairstyle(assembly, hairstyleId);
  const drawableLayers = [...assembly.catalog.filter(({ slot }) => slot !== 'hair-back' && slot !== 'hair-front'),
    ...(missingHair.length === 0 ? hairLayers : [])]
    .filter((layer) => layer.state === 'ready')
    .sort((left, right) => left.order - right.order);
  const layers = drawableLayers
    .filter(({ id, slot }) => !hidden.has(id) && (slot !== 'hand' || fittedHands))
    .map((layer) => {
      if (layer.id === 'body') {
        if (showFullBody) return { ...layer, loadId: 'body-registered', asset: assembly.registeredBody };
        if (footwear && fittedFootwear) {
          return {
            ...layer,
            loadId: fittedHands ? `body-${assembly.fit.garment}-${footwear.id}-fit` : `body-${footwear.id}-fit`,
            asset: fittedHands ? footwear.combinedBody : footwear.body,
          };
        }
        if (fittedHands) return { ...layer, loadId: `body-${assembly.fit.garment}-fit`, asset: assembly.fit.body };
      }
      if (fittedHands && layer.id === assembly.fit.garment && assembly.fit.garmentAsset !== undefined) {
        return { ...layer, loadId: `${layer.id}-fit`, asset: assembly.fit.garmentAsset };
      }
      if (fittedFootwear && footwear && layer.id === footwear.id && footwear.wornAsset !== undefined) {
        return { ...layer, loadId: `${layer.id}-worn`, asset: footwear.wornAsset };
      }
      return { ...layer, loadId: layer.id };
    });

  if (fittedFootwear && footwear?.rearRimAsset !== undefined) {
    const bootLayer = layers.find(({ id }) => id === footwear.id);
    const bodyIndex = layers.findIndex(({ id }) => id === 'body');
    if (bootLayer && bodyIndex >= 0) {
      layers.splice(bodyIndex, 0, {
        ...bootLayer,
        id: `${bootLayer.id}-rear-rims`,
        loadId: `${bootLayer.id}-rear-rims`,
        label: `${bootLayer.label} rear rims`,
        order: 19,
        asset: footwear.rearRimAsset,
      });
    }
  }

  return {
    layers, fittedHands, drawableLayers, hairLayers, hairstyle, missingHair, incompatible,
  };
}
