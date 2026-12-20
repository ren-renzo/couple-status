import type { Point } from '../model';
import type { ArtworkAssembly, HairstyleId, RasterHairstyle } from './catalog';
import type { ComposedRasterLayer, GarmentId, OutfitSelection, ReadyRasterEntry } from './wardrobe-catalog';

export const accessorySlots = ['eyewear', 'hair-accessory'] as const;
export type AccessorySlot = typeof accessorySlots[number];
type AccessoryId = 'glasses' | 'ribbon';
type Body = ArtworkAssembly['id'];
type Pose = RasterHairstyle['compatiblePoses'][number];

type AccessoryFit = Readonly<{
  body: Body;
  hairstyles: readonly HairstyleId[];
  layers: Readonly<Partial<Record<string, number>>>;
  placement: ReadyRasterEntry['registration'];
  attachments: Readonly<Record<string, Point>>;
}>;

type AccessoryDefinition = Readonly<{
  id: AccessoryId;
  label: string;
  slot: AccessorySlot;
  sourcePath: string;
  compatiblePoses: readonly Pose[];
  excludedGarments?: readonly GarmentId[];
  requiredLayers: readonly Readonly<{ role: string; order: number }>[];
  fits: readonly AccessoryFit[];
  requiresHair?: boolean;
  thumbnail: Readonly<{ asset: number; center: Point; span: number }>;
  materialRefs?: readonly string[];
}>;

const maleGlasses: number = require('@/assets/characters/artwork/male-standing/round-glasses.png');
const femaleGlasses: number = require('@/assets/characters/artwork/female-standing/round-glasses.png');
const ribbon: number = require('@/assets/characters/artwork/female-standing/ribbon.png');
const f3Ribbon: number = require('@/assets/characters/artwork/accessories/f3-ribbon.png');

export const accessoryCatalog: Readonly<Record<AccessoryId, AccessoryDefinition>> = {
  glasses: {
    id: 'glasses', label: 'Round glasses', slot: 'eyewear', sourcePath: 'accessories/round-glasses.png',
    compatiblePoses: ['standing'],
    requiredLayers: [{ role: 'frame', order: 60 }],
    thumbnail: { asset: femaleGlasses, center: [256, 150], span: 166 },
    fits: [
      {
        body: 'male', hairstyles: ['m1-soft-messy', 'm2-side-part', 'm3-textured-short'],
        layers: { frame: maleGlasses }, placement: { scale: 0.7, origin: [180, 116] },
        attachments: { bridge: [256, 149] },
      },
      {
        body: 'female', hairstyles: ['f1-long-wavy', 'f2-short-bob', 'f3-high-ponytail'],
        layers: { frame: femaleGlasses }, placement: { scale: 0.7, origin: [179, 117] },
        attachments: { bridge: [256, 150] },
      },
    ],
  },
  ribbon: {
    id: 'ribbon', label: 'Hair ribbon', slot: 'hair-accessory', sourcePath: 'accessories/ribbon.png',
    compatiblePoses: ['standing'],
    requiredLayers: [{ role: 'bow', order: 80 }],
    requiresHair: true,
    thumbnail: { asset: ribbon, center: [325, 74], span: 62 },
    fits: [
      {
        body: 'female', hairstyles: ['f1-long-wavy'],
        layers: { bow: ribbon }, placement: { scale: 0.255, origin: [302, 57] },
        attachments: { wave: [325, 74] },
      },
      {
        body: 'female', hairstyles: ['f2-short-bob'],
        layers: { bow: ribbon }, placement: { scale: 0.255, origin: [302, 57] },
        attachments: { sweep: [325, 74] },
      },
      {
        body: 'female', hairstyles: ['f3-high-ponytail'],
        layers: { bow: f3Ribbon }, placement: { scale: 1, origin: [0, 0] },
        attachments: { ponytailRoot: [333, 39] },
      },
    ],
  },
};

export type AccessorySelection = Readonly<Record<AccessorySlot, AccessoryId | null>>;
export type AccessoryOverrides = Partial<AccessorySelection>;

export const approvedAccessories: Readonly<Record<Body, AccessorySelection>> = {
  male: { eyewear: 'glasses', 'hair-accessory': null },
  female: { eyewear: null, 'hair-accessory': null },
};

export function equipAccessory(selection: AccessoryOverrides, slot: AccessorySlot, id: AccessoryId | null) {
  return id !== null && accessoryCatalog[id]?.slot !== slot ? selection : { ...selection, [slot]: id };
}

type AccessoryContext = Readonly<{
  body: Body;
  hairstyle: HairstyleId;
  pose: Pose;
  outfit: OutfitSelection;
}>;

export function resolveAccessory(item: AccessoryDefinition, context: AccessoryContext): Readonly<{
  layers: readonly ComposedRasterLayer[];
  issue?: string;
}> {
  const fits = item.fits.filter(({ body }) => body === context.body);
  if (fits.length === 0) return { layers: [], issue: `${item.label} has no fit for this body.` };
  if (!item.compatiblePoses.includes(context.pose)) return { layers: [], issue: `${item.label} has no fit for this pose.` };
  const fit = fits.find(({ hairstyles }) => hairstyles.includes(context.hairstyle));
  if (!fit) return { layers: [], issue: `${item.label} has no fit for this hairstyle.` };
  if (item.excludedGarments?.some((garment) => Object.values(context.outfit).includes(garment))) {
    return { layers: [], issue: `${item.label} is incompatible with a garment in this outfit.` };
  }

  const layers: ComposedRasterLayer[] = [];
  for (const { role, order } of item.requiredLayers) {
    const asset = fit.layers[role];
    if (asset === undefined) return { layers: [], issue: `${item.label} is missing required artwork (${role}).` };
    const id = item.requiredLayers.length === 1 ? item.id : `${item.id}-${role}`;
    layers.push({
      id, label: item.label, slot: item.slot, order, state: 'ready', asset, loadId: `${id}-${asset}`,
      sourcePath: item.sourcePath, registration: fit.placement, anchors: Object.keys(fit.attachments),
    });
  }
  return { layers };
}
