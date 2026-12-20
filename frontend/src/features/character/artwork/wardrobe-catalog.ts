import type { Point } from '../model';
import type { ArtworkAssembly, RasterEntry } from './catalog';

export const wardrobeSlots = ['top', 'bottom', 'outerwear', 'footwear'] as const;
export type WardrobeSlot = typeof wardrobeSlots[number];
type Body = ArtworkAssembly['id'];

const wardrobeItems = {
  sweater: { label: 'Knitted sweater', slot: 'top', source: 'tops/knit-sweater.png' },
  cardigan: { label: 'Cozy cardigan', slot: 'top', source: 'tops/cardigan.png' },
  hoodie: { label: 'Hoodie', slot: 'top', source: 'tops/hoodie.png' },
  'casual-shirt': { label: 'Casual shirt', slot: 'top', source: 'tops/casual-shirt.png' },
  blouse: { label: 'Blouse', slot: 'top', source: 'tops/bow-blouse.png' },
  pants: { label: 'Dark cuffed pants', slot: 'bottom', source: 'bottoms/dark-pants.png' },
  'cream-pants': { label: 'Cream pants', slot: 'bottom', source: 'bottoms/cream-pants.png' },
  shorts: { label: 'Shorts', slot: 'bottom', source: 'bottoms/shorts.png' },
  skirt: { label: 'Plaid skirt', slot: 'bottom', source: 'bottoms/plaid-skirt.png' },
  'duffle-coat': { label: 'Duffle coat', slot: 'outerwear', source: 'outerwear-footwear/duffle-coat.png' },
  'trench-coat': { label: 'Trench coat', slot: 'outerwear', source: 'outerwear-footwear/trench-coat.png' },
  sneakers: { label: 'Sneakers', slot: 'footwear', source: 'outerwear-footwear/sneakers.png' },
  boots: { label: 'Ankle boots', slot: 'footwear', source: 'outerwear-footwear/ankle-boots.png' },
} as const;

export type GarmentId = keyof typeof wardrobeItems;
type ItemInSlot<Slot extends WardrobeSlot> = {
  [Id in GarmentId]: typeof wardrobeItems[Id]['slot'] extends Slot ? Id : never
}[GarmentId];
export type OutfitSelection = Readonly<{
  [Slot in WardrobeSlot]: ItemInSlot<Slot> | (Slot extends 'outerwear' ? null : never)
}>;

export type ReadyRasterEntry = Extract<RasterEntry, { state: 'ready' }>;
export type ComposedRasterLayer = ReadyRasterEntry & Readonly<{ loadId: string; offset?: Point }>;

type AssetRole = 'garment' | 'rightHand' | 'leftHand' | 'rearRims' | 'frontCuffs' | 'underTrousers';
type Layers = Partial<Readonly<Record<AssetRole, number>>>;
type Variant = Readonly<{
  layers: Layers;
  wornGarment?: number;
  placement: Readonly<{ scale: number; origin: Point }>;
  attachments: Readonly<Record<string, Point>>;
  incompatibleWith?: readonly GarmentId[];
}>;

export type WardrobeItem = Readonly<{
  id: GarmentId;
  label: string;
  category: WardrobeSlot;
  slot: WardrobeSlot;
  source: string;
  compatibleBodies: readonly Body[];
  compatiblePoses: readonly ['standing'];
  variants: Partial<Readonly<Record<Body, Variant>>>;
  requiredAssets: readonly AssetRole[];
  order: number;
  coversTop: boolean;
  coversLegs: boolean;
  ankleFit?: 'sneaker' | 'boot';
  materialRefs?: readonly string[];
}>;

function sleeves(
  garment: number, rightHand: number, leftHand: number, scale: number, origin: Point,
  rightCuff: Point, leftCuff: Point, wornGarment?: number,
): Variant {
  return { layers: { garment, rightHand, leftHand }, wornGarment, placement: { scale, origin },
    attachments: { neck: [256, 212], rightCuff, leftCuff } };
}

function lower(garment: number, scale: number, origin: Point, waist: Point): Variant {
  return { layers: { garment }, placement: { scale, origin }, attachments: { waist } };
}

function shoes(garment: number, rightAnkle: Point, leftAnkle: Point, fit: {
  rearRims: number; frontCuffs: number; underTrousers: number;
}): Variant {
  return { layers: { garment, ...fit }, placement: { scale: 1, origin: [0, 0] },
    attachments: { rightAnkle, leftAnkle, ground: [256, 447] } };
}

const sneakerFit = shoes(
  require('@/assets/characters/artwork/wardrobe/footwear-refinement/sneakers-pair.png'), [230, 387], [282, 387], {
    rearRims: require('@/assets/characters/artwork/wardrobe/footwear-refinement/sneakers-rear-rims.png'),
    frontCuffs: require('@/assets/characters/artwork/wardrobe/footwear-refinement/sneakers-front-cuffs.png'),
    underTrousers: require('@/assets/characters/artwork/wardrobe/footwear-refinement/sneakers-under-trousers.png'),
  },
);

const variants: Record<GarmentId, WardrobeItem['variants']> = {
  sweater: {
    male: sleeves(
      require('@/assets/characters/artwork/male-standing/knit-sweater.png'),
      require('@/assets/characters/artwork/male-standing/right-hand-sweater-fit.png'),
      require('@/assets/characters/artwork/male-standing/left-hand-sweater-fit.png'),
      .355, [178, 198], [195, 310], [318, 309],
    ),
    female: sleeves(
      require('@/assets/characters/artwork/wardrobe/female-sweater.png'),
      require('@/assets/characters/artwork/wardrobe/female-sweater-right-hand.png'),
      require('@/assets/characters/artwork/wardrobe/female-sweater-left-hand.png'),
      .343, [181, 204], [199, 318], [314, 319],
    ),
  },
  cardigan: {
    male: sleeves(
      require('@/assets/characters/artwork/wardrobe/male-cardigan.png'),
      require('@/assets/characters/artwork/wardrobe/male-cardigan-right-hand.png'),
      require('@/assets/characters/artwork/wardrobe/male-cardigan-left-hand.png'),
      .354, [183, 202], [199, 320], [311, 321],
    ),
    female: sleeves(
      require('@/assets/characters/artwork/female-standing/cardigan-neck-fit.png'),
      require('@/assets/characters/artwork/female-standing/right-hand-cardigan-cuff-fit.png'),
      require('@/assets/characters/artwork/female-standing/left-hand-cardigan-cuff-fit.png'),
      .354, [183, 201], [201, 323], [311, 323],
    ),
  },
  hoodie: {
    male: sleeves(
      require('@/assets/characters/artwork/wardrobe/male-hoodie.png'),
      require('@/assets/characters/artwork/wardrobe/refinement/male-hoodie-right-hand.png'),
      require('@/assets/characters/artwork/wardrobe/refinement/male-hoodie-left-hand.png'),
      .346, [178, 201], [194, 328], [317, 328],
    ),
    female: sleeves(
      require('@/assets/characters/artwork/wardrobe/female-hoodie.png'),
      require('@/assets/characters/artwork/wardrobe/female-hoodie-right-hand.png'),
      require('@/assets/characters/artwork/wardrobe/female-hoodie-left-hand.png'),
      .337, [180, 202], [195, 326], [317, 326],
    ),
  },
  'casual-shirt': {
    male: sleeves(
      require('@/assets/characters/artwork/wardrobe/male-casual-shirt.png'),
      require('@/assets/characters/artwork/wardrobe/male-casual-shirt-right-hand.png'),
      require('@/assets/characters/artwork/wardrobe/male-casual-shirt-left-hand.png'),
      .361, [183, 204], [197, 309], [316, 307],
    ),
    female: sleeves(
      require('@/assets/characters/artwork/wardrobe/female-casual-shirt.png'),
      require('@/assets/characters/artwork/wardrobe/female-casual-shirt-right-hand.png'),
      require('@/assets/characters/artwork/wardrobe/female-casual-shirt-left-hand.png'),
      .350, [185, 204], [198, 307], [315, 307],
    ),
  },
  blouse: {
    male: sleeves(
      require('@/assets/characters/artwork/wardrobe/male-blouse.png'),
      require('@/assets/characters/artwork/wardrobe/refinement/male-blouse-right-hand.png'),
      require('@/assets/characters/artwork/wardrobe/refinement/male-blouse-left-hand.png'),
      .367, [179, 204], [197, 328], [315, 328],
    ),
    female: sleeves(
      require('@/assets/characters/artwork/wardrobe/female-blouse.png'),
      require('@/assets/characters/artwork/wardrobe/female-blouse-right-hand.png'),
      require('@/assets/characters/artwork/wardrobe/female-blouse-left-hand.png'),
      .355, [182, 204], [198, 325], [315, 325],
    ),
  },
  pants: {
    male: lower(require('@/assets/characters/artwork/male-standing/dark-pants.png'), .246, [209, 270], [256, 293]),
    female: lower(require('@/assets/characters/artwork/wardrobe/female-dark-pants.png'), .238, [210, 280], [256, 290]),
  },
  'cream-pants': {
    male: lower(require('@/assets/characters/artwork/wardrobe/male-cream-pants.png'), .239, [207, 282], [256, 293]),
    female: lower(require('@/assets/characters/artwork/wardrobe/female-cream-pants.png'), .235, [208, 281], [256, 291]),
  },
  shorts: {
    male: lower(require('@/assets/characters/artwork/wardrobe/male-shorts.png'), .219, [202, 282], [256, 293]),
    female: lower(require('@/assets/characters/artwork/wardrobe/female-shorts.png'), .213, [204, 282], [256, 291]),
  },
  skirt: {
    male: lower(require('@/assets/characters/artwork/wardrobe/male-plaid-skirt.png'), .233, [194, 276], [256, 290]),
    female: lower(require('@/assets/characters/artwork/female-standing/plaid-skirt.png'), .233, [194, 273], [256, 287]),
  },
  'duffle-coat': {
    male: sleeves(
      require('@/assets/characters/artwork/wardrobe/male-duffle-coat.png'),
      require('@/assets/characters/artwork/wardrobe/refinement/male-duffle-coat-right-hand.png'),
      require('@/assets/characters/artwork/wardrobe/refinement/male-duffle-coat-left-hand.png'),
      .285, [173, 203], [191, 338], [320, 339],
      require('@/assets/characters/artwork/wardrobe/neckline-refinement/male-duffle-coat-collar-overlap.png'),
    ),
    female: sleeves(
      require('@/assets/characters/artwork/wardrobe/female-duffle-coat.png'),
      require('@/assets/characters/artwork/wardrobe/refinement/female-duffle-coat-right-hand.png'),
      require('@/assets/characters/artwork/wardrobe/refinement/female-duffle-coat-left-hand.png'),
      .280, [177, 204], [194, 338], [319, 338],
      require('@/assets/characters/artwork/wardrobe/neckline-refinement/female-duffle-coat-collar-overlap.png'),
    ),
  },
  'trench-coat': {
    male: sleeves(
      require('@/assets/characters/artwork/wardrobe/male-trench-coat.png'),
      require('@/assets/characters/artwork/wardrobe/refinement/male-trench-coat-right-hand.png'),
      require('@/assets/characters/artwork/wardrobe/refinement/male-trench-coat-left-hand.png'),
      .294, [176, 202], [192, 322], [320, 322],
    ),
    female: sleeves(
      require('@/assets/characters/artwork/wardrobe/female-trench-coat.png'),
      require('@/assets/characters/artwork/wardrobe/refinement/female-trench-coat-right-hand.png'),
      require('@/assets/characters/artwork/wardrobe/refinement/female-trench-coat-left-hand.png'),
      .286, [178, 203], [194, 321], [319, 321],
    ),
  },
  sneakers: { male: sneakerFit, female: sneakerFit },
  boots: {
    male: shoes(require('@/assets/characters/artwork/wardrobe/male-boots.png'), [223, 369], [289, 369], {
      rearRims: require('@/assets/characters/artwork/wardrobe/male-boot-rims.png'),
      frontCuffs: require('@/assets/characters/artwork/wardrobe/male-boot-cuffs.png'),
      underTrousers: require('@/assets/characters/artwork/wardrobe/footwear-refinement/male-boots-under-trousers.png'),
    }),
    female: shoes(require('@/assets/characters/artwork/female-standing/ankle-boots.png'), [228, 369], [284, 369], {
      rearRims: require('@/assets/characters/artwork/female-standing/ankle-boots-rear-rims.png'),
      frontCuffs: require('@/assets/characters/artwork/female-standing/ankle-boots-front-cuff.png'),
      underTrousers: require('@/assets/characters/artwork/wardrobe/footwear-refinement/female-boots-under-trousers.png'),
    }),
  },
};

const drawOrder = { footwear: 30, bottom: 40, top: 50, outerwear: 55 } as const;

export const wardrobeCatalog: Readonly<Record<GarmentId, WardrobeItem>> = Object.fromEntries(
  (Object.keys(wardrobeItems) as GarmentId[]).map((id) => {
    const { label, slot, source } = wardrobeItems[id];
    const fitted = variants[id];
    const item: WardrobeItem = {
      id, label, slot, category: slot, source, variants: fitted,
      compatibleBodies: (['male', 'female'] as const).filter((body) => fitted[body] !== undefined),
      compatiblePoses: ['standing'],
      requiredAssets: slot === 'footwear' ? ['garment', 'rearRims', 'frontCuffs', 'underTrousers']
        : slot === 'top' || slot === 'outerwear' ? ['garment', 'rightHand', 'leftHand'] : ['garment'],
      order: drawOrder[slot],
      coversTop: slot === 'outerwear',
      coversLegs: id === 'pants' || id === 'cream-pants',
      ankleFit: id === 'boots' ? 'boot' : id === 'sneakers' ? 'sneaker' : undefined,
    };
    return [id, item];
  }),
) as Record<GarmentId, WardrobeItem>;

export const approvedOutfits: Readonly<Record<Body, OutfitSelection>> = {
  male: { top: 'sweater', bottom: 'pants', outerwear: null, footwear: 'sneakers' },
  female: { top: 'cardigan', bottom: 'skirt', outerwear: null, footwear: 'boots' },
};

export const outfitPresets = [
  { id: 'cozy-home', label: 'Cozy Home', outfits: {
    male: { top: 'hoodie', bottom: 'shorts', outerwear: null, footwear: 'sneakers' },
    female: { top: 'cardigan', bottom: 'shorts', outerwear: null, footwear: 'boots' },
  } },
  { id: 'study-date', label: 'Study Date', outfits: {
    male: { top: 'casual-shirt', bottom: 'pants', outerwear: null, footwear: 'sneakers' },
    female: { top: 'sweater', bottom: 'skirt', outerwear: null, footwear: 'boots' },
  } },
  { id: 'evening-out', label: 'Evening Out', outfits: {
    male: { top: 'casual-shirt', bottom: 'cream-pants', outerwear: 'trench-coat', footwear: 'sneakers' },
    female: { top: 'blouse', bottom: 'skirt', outerwear: 'duffle-coat', footwear: 'boots' },
  } },
] as const satisfies readonly { id: string; label: string; outfits: Readonly<Record<Body, OutfitSelection>> }[];
