import type { ArtworkAssembly } from './catalog';
import { wardrobeSlots, type ComposedRasterLayer, type OutfitSelection } from './wardrobe-catalog';

type Body = ArtworkAssembly['id'];

const starterOutfits: Readonly<Record<Body, OutfitSelection>> = {
  male: { top: 'sweater', bottom: 'pants', footwear: 'sneakers', outerwear: null },
  female: { top: 'cardigan', bottom: 'skirt', footwear: 'boots', outerwear: null },
};

function seatedLayer(
  body: Body, filename: string, id: string, label: string, slot: ComposedRasterLayer['slot'],
  order: number, asset: number, anchors: readonly string[],
): ComposedRasterLayer {
  return {
    id, label, slot, order, asset, anchors, state: 'ready',
    loadId: `seated-${body}-${filename}`,
    sourcePath: `seated-studying/${body}/${filename}.png`,
    registration: { scale: 1, origin: [0, 0] },
  };
}

// The seated starter manifests put rear hair at 10, expression at 25,
// eyewear at 60, front hair at 70, and ribbon at 80 through the shared passes.
const starterLayers: Readonly<Record<Body, readonly ComposedRasterLayer[]>> = {
  male: [
    seatedLayer('male', 'chair', 'chair', 'Chair', 'body', 0,
      require('@/assets/characters/artwork/seated-studying/male/chair.png'), ['seatContact']),
    seatedLayer('male', 'bottom-pants', 'pants', 'Dark cuffed pants', 'bottom', 14,
      require('@/assets/characters/artwork/seated-studying/male/bottom-pants.png'), ['waist', 'rightKnee', 'leftKnee']),
    seatedLayer('male', 'footwear-sneakers', 'sneakers', 'Sneakers', 'footwear', 16,
      require('@/assets/characters/artwork/seated-studying/male/footwear-sneakers.png'), ['rightShoeOpening', 'leftShoeOpening']),
    seatedLayer('male', 'top-sweater', 'sweater', 'Knitted sweater', 'top', 18,
      require('@/assets/characters/artwork/seated-studying/male/top-sweater.png'), ['neckJoin', 'rightCuff', 'leftCuff']),
    seatedLayer('male', 'neck-join', 'seated-neck', 'Neck', 'body', 20,
      require('@/assets/characters/artwork/seated-studying/male/neck-join.png'), ['neckJoin']),
    seatedLayer('male', 'head-neutral', 'body', 'Head', 'body', 22,
      require('@/assets/characters/artwork/seated-studying/male/head-neutral.png'), ['headPin', 'rightPupil', 'leftPupil']),
    seatedLayer('male', 'far-hand', 'far-hand', 'Far hand', 'hand', 90,
      require('@/assets/characters/artwork/seated-studying/male/far-hand.png'), ['rightCuff', 'rightHandContact']),
    seatedLayer('male', 'near-hand', 'near-hand', 'Near hand', 'hand', 91,
      require('@/assets/characters/artwork/seated-studying/male/near-hand.png'), ['leftCuff', 'leftHandContact']),
  ],
  female: [
    seatedLayer('female', 'chair', 'chair', 'Chair', 'body', 0,
      require('@/assets/characters/artwork/seated-studying/female/chair.png'), ['seatContact']),
    seatedLayer('female', 'exposed-legs', 'seated-exposed-legs', 'Exposed legs', 'body', 12,
      require('@/assets/characters/artwork/seated-studying/female/exposed-legs.png'), ['rightKnee', 'leftKnee', 'rightAnkle', 'leftAnkle']),
    seatedLayer('female', 'bottom-skirt', 'skirt', 'Plaid skirt', 'bottom', 14,
      require('@/assets/characters/artwork/seated-studying/female/bottom-skirt.png'), ['waist', 'rightKnee', 'leftKnee']),
    seatedLayer('female', 'footwear-boots', 'boots', 'Ankle boots', 'footwear', 16,
      require('@/assets/characters/artwork/seated-studying/female/footwear-boots.png'), ['rightShoeOpening', 'leftShoeOpening']),
    seatedLayer('female', 'top-cardigan', 'cardigan', 'Cozy cardigan', 'top', 18,
      require('@/assets/characters/artwork/seated-studying/female/top-cardigan.png'), ['neckJoin', 'rightCuff', 'leftCuff']),
    seatedLayer('female', 'neck-join', 'seated-neck', 'Neck', 'body', 20,
      require('@/assets/characters/artwork/seated-studying/female/neck-join.png'), ['neckJoin']),
    seatedLayer('female', 'head-neutral', 'body', 'Head', 'body', 22,
      require('@/assets/characters/artwork/seated-studying/female/head-neutral.png'), ['headPin', 'rightPupil', 'leftPupil']),
    seatedLayer('female', 'far-hand', 'far-hand', 'Far hand', 'hand', 90,
      require('@/assets/characters/artwork/seated-studying/female/far-hand.png'), ['rightCuff', 'rightHandContact']),
    seatedLayer('female', 'near-hand', 'near-hand', 'Near hand', 'hand', 91,
      require('@/assets/characters/artwork/seated-studying/female/near-hand.png'), ['leftCuff', 'leftHandContact']),
  ],
};

const seatedFemaleHair = new Map<number, number>([
  [require('@/assets/characters/artwork/female-standing/f2-short-bob-front.png'),
    require('@/assets/characters/artwork/seated-studying/female/f2-short-bob-front.png')],
  [require('@/assets/characters/artwork/female-standing/f3-high-ponytail-rear.png'),
    require('@/assets/characters/artwork/seated-studying/female/f3-high-ponytail-rear.png')],
]);

export function getSeatedBodyLayers(body: Body): readonly ComposedRasterLayer[] {
  return starterLayers[body];
}

export function getSeatedHairAsset(body: Body, original: number): number {
  return body === 'female' ? seatedFemaleHair.get(original) ?? original : original;
}

export function matchesSeatedOutfit(body: Body, selection: OutfitSelection): boolean {
  return wardrobeSlots.every((slot) => starterOutfits[body][slot] === selection[slot]);
}
