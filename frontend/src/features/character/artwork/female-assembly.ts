import type { Point } from '../model';
import { rasterSize, registeredHairLayer, standingHairstyle, type ArtworkAssembly, type RasterEntry } from './catalog';

const bodyRegistration = { scale: 0.423, origin: [158, 26] } as const;

// Measurements on the female source crop, with sides from the character's perspective.
const sourceLandmarks = {
  crown: [233, 6],
  chin: [232, 420],
  rightPupil: [155, 294],
  leftPupil: [309, 294],
  rightEyebrow: [132, 181],
  leftEyebrow: [333, 181],
  rightEar: [48, 329],
  leftEar: [414, 329],
  neck: [232, 442],
  rightShoulder: [157, 459],
  leftShoulder: [307, 459],
  rightElbow: [121, 553],
  leftElbow: [343, 553],
  rightWrist: [82, 632],
  leftWrist: [383, 632],
  rightHand: [68, 670],
  leftHand: [397, 670],
  waist: [232, 615],
  rightHip: [144, 658],
  leftHip: [320, 658],
  rightKnee: [173, 796],
  leftKnee: [293, 796],
  rightAnkle: [167, 919],
  leftAnkle: [296, 919],
  rightBootOpening: [159, 815],
  leftBootOpening: [292, 815],
  rightSole: [162, 977],
  leftSole: [295, 977],
} as const satisfies Record<string, Point>;

const stageRegistration = { scale: 1, origin: [0, 0] } as const;

const hairRegistration = {
  dimensions: [rasterSize, rasterSize],
  origin: stageRegistration.origin,
  headPin: [256, 75],
  rightTemple: [178, 119],
  leftTemple: [334, 119],
  frontEnvelope: [122, 8, 385, 170],
  rearEnvelope: [121, 117, 385, 253],
  rightEyeClearance: [211, 139, 237, 163],
  leftEyeClearance: [276, 139, 302, 163],
} as const;

const body: number = require('@/assets/characters/artwork/female-standing/body-registered.png');
const f2Placement = { ...hairRegistration, frontEnvelope: [114, 8, 401, 166], rearEnvelope: [114, 113, 401, 216] } as const;
const f3Placement = {
  ...hairRegistration,
  frontEnvelope: [133, 20, 371, 196], rearEnvelope: [275, 14, 418, 264],
} as const;

const catalog: readonly RasterEntry[] = [
  {
    id: 'f1-rear', label: 'F1 rear hair', slot: 'hair-back', order: 10, state: 'ready',
    asset: require('@/assets/characters/artwork/female-standing/f1-long-wavy-rear.png'),
    sourcePath: '../references/hairstyle-reference.png', registration: stageRegistration,
    anchors: ['rightEar', 'leftEar', 'rightShoulder', 'leftShoulder'], placement: hairRegistration,
  },
  {
    id: 'body', label: 'Body and neutral face', slot: 'body', order: 20, state: 'ready',
    asset: body, sourcePath: 'body/female-base.png', registration: bodyRegistration,
    anchors: ['crown', 'chin', 'neck', 'rightSole', 'leftSole'],
  },
  {
    id: 'boots', label: 'Ankle boots', slot: 'footwear', order: 30, state: 'ready',
    asset: require('@/assets/characters/artwork/female-standing/ankle-boots.png'),
    sourcePath: 'outerwear-footwear/ankle-boots.png', registration: stageRegistration,
    anchors: ['rightBootOpening', 'leftBootOpening', 'rightAnkle', 'leftAnkle', 'rightSole', 'leftSole'],
  },
  {
    id: 'skirt', label: 'Plaid skirt', slot: 'bottom', order: 40, state: 'ready',
    asset: require('@/assets/characters/artwork/female-standing/plaid-skirt.png'),
    sourcePath: 'bottoms/plaid-skirt.png', registration: { scale: 0.233, origin: [194, 273] },
    anchors: ['waist', 'rightHip', 'leftHip'],
  },
  {
    id: 'right-hand', label: 'Right hand', slot: 'hand', order: 45, state: 'ready',
    asset: require('@/assets/characters/artwork/female-standing/right-hand-cardigan-cuff-fit.png'),
    sourcePath: 'body/female-base.png', registration: { scale: 0.27495, origin: [204.2741, 145.579] },
    anchors: ['rightWrist', 'rightHand'],
    handFit: { garment: 'cardigan', registeredPivot: [191, 297], cuffPivot: [201, 323], rotationDegrees: 8 },
  },
  {
    id: 'left-hand', label: 'Left hand', slot: 'hand', order: 46, state: 'ready',
    asset: require('@/assets/characters/artwork/female-standing/left-hand-cardigan-cuff-fit.png'),
    sourcePath: 'body/female-base.png', registration: { scale: 0.27495, origin: [182.2094, 163.2192] },
    anchors: ['leftWrist', 'leftHand'],
    handFit: { garment: 'cardigan', registeredPivot: [320, 297], cuffPivot: [311, 323], rotationDegrees: -8 },
  },
  {
    id: 'cardigan', label: 'Cozy cardigan', slot: 'top', order: 50, state: 'ready',
    asset: require('@/assets/characters/artwork/female-standing/cardigan.png'),
    sourcePath: 'tops/cardigan.png', registration: { scale: 0.354, origin: [183, 201] },
    anchors: ['neck', 'rightShoulder', 'leftShoulder', 'rightWrist', 'leftWrist', 'waist'],
  },
  {
    id: 'f1-front', label: 'F1 front hair', slot: 'hair-front', order: 70, state: 'ready',
    asset: require('@/assets/characters/artwork/female-standing/f1-long-wavy-front.png'),
    sourcePath: '../references/hairstyle-reference.png', registration: stageRegistration,
    anchors: ['crown', 'rightPupil', 'leftPupil'], placement: hairRegistration,
  },
  registeredHairLayer('f2-rear', 'F2 rear hair', 'hair-back', f2Placement, require('@/assets/characters/artwork/female-standing/f2-short-bob-rear.png')),
  registeredHairLayer('f2-front', 'F2 front hair', 'hair-front', f2Placement, require('@/assets/characters/artwork/female-standing/f2-short-bob-front.png')),
  registeredHairLayer('f3-rear', 'F3 rear hair', 'hair-back', f3Placement, require('@/assets/characters/artwork/female-standing/f3-high-ponytail-rear.png')),
  registeredHairLayer('f3-front', 'F3 front hair', 'hair-front', f3Placement, require('@/assets/characters/artwork/female-standing/f3-high-ponytail-front.png')),
];

export const femaleAssembly: ArtworkAssembly = {
  id: 'female', label: 'Female',
  hairstyles: [
    standingHairstyle('f1-long-wavy', 'F1 Long Wavy Hair', 'female', hairRegistration, 'f1-rear', 'f1-front'),
    standingHairstyle('f2-short-bob', 'F2 Short Bob Hair', 'female', f2Placement, 'f2-rear', 'f2-front'),
    standingHairstyle('f3-high-ponytail', 'F3 High Ponytail', 'female', f3Placement, 'f3-rear', 'f3-front'),
  ],
  defaultHairstyleId: 'f1-long-wavy',
  catalog, bodyRegistration, sourceLandmarks, hairRegistration, registeredBody: body,
  fit: {
    garment: 'cardigan',
    garmentAsset: require('@/assets/characters/artwork/female-standing/cardigan-neck-fit.png'),
    body: require('@/assets/characters/artwork/female-standing/body-cardigan-cuff-fit.png'),
    footwear: {
      id: 'boots',
      wornAsset: require('@/assets/characters/artwork/female-standing/ankle-boots-front-cuff.png'),
      rearRimAsset: require('@/assets/characters/artwork/female-standing/ankle-boots-rear-rims.png'),
      body: require('@/assets/characters/artwork/female-standing/body-boots-depth-fit.png'),
      combinedBody: require('@/assets/characters/artwork/female-standing/body-cardigan-boots-cuff-fit.png'),
    },
  },
};
