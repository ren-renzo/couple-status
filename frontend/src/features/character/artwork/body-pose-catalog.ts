import type { Point } from '../model';
import { groundY, rasterSize, type ArtworkAssembly } from './catalog';
import { getSeatedBodyLayers, matchesSeatedOutfit } from './seated-artwork';
import type { OutfitSelection } from './wardrobe-catalog';

export const bodyPoseOptions = [
  { id: 'standing', label: 'Standing' },
  { id: 'seated-studying', label: 'Seated studying' },
] as const;

export type BodyPoseId = typeof bodyPoseOptions[number]['id'];
type BodyType = ArtworkAssembly['id'];

const seatedLandmarks = [
  'crown', 'chin', 'neck', 'rightPupil', 'leftPupil', 'rightEar', 'leftEar',
  'rightShoulder', 'leftShoulder', 'rightElbow', 'leftElbow',
  'rightWrist', 'leftWrist', 'rightHand', 'leftHand', 'waist',
  'rightHip', 'leftHip', 'rightKnee', 'leftKnee',
  'rightAnkle', 'leftAnkle', 'rightSole', 'leftSole',
] as const;

const seatedAttachments = [
  'headPin', 'rightTemple', 'leftTemple', 'neckJoin', 'rightCuff', 'leftCuff',
  'rightShoeOpening', 'leftShoeOpening', 'seatContact', 'deskNearEdge', 'deskFarEdge',
  'studySurface', 'rightHandContact', 'leftHandContact',
] as const;

const seatedArtwork = [
  'head-neck-join', 'torso', 'far-arm', 'near-arm', 'far-hand', 'near-hand',
  'hips-and-legs', 'fitted-top', 'fitted-bottom', 'fitted-footwear', 'material-masks',
] as const;

type StandingPose = Readonly<{
  id: 'standing';
  state: 'ready';
  layerOrder: readonly string[];
  occlusion: readonly string[];
}>;

type SeatedPose = Readonly<{
  id: 'seated-studying';
  state: 'ready';
  landmarkNames: typeof seatedLandmarks;
  attachmentNames: typeof seatedAttachments;
  requiredArtwork: Readonly<Record<BodyType, typeof seatedArtwork>>;
  layerOrder: readonly string[];
  occlusion: readonly string[];
}>;

export const bodyPoseCatalog = {
  standing: {
    id: 'standing',
    state: 'ready',
    layerOrder: ['rear hair', 'rear footwear rim', 'body and neutral face', 'expression', 'footwear',
      'bottom', 'fitted hands', 'top', 'outerwear', 'eyewear', 'front hair', 'hair accessory'],
    occlusion: ['Fitted body masks clear garments and footwear.', 'Sleeve fronts cover wrist joins.',
      'The fitted coat may cover the top.'],
  },
  'seated-studying': {
    id: 'seated-studying',
    state: 'ready',
    landmarkNames: seatedLandmarks,
    attachmentNames: seatedAttachments,
    requiredArtwork: { male: seatedArtwork, female: seatedArtwork },
    layerOrder: ['chair', 'rear hair', 'exposed legs where fitted', 'bottom', 'footwear', 'top', 'neck',
      'head and expression', 'eyewear', 'front hair', 'hair accessory', 'hands'],
    occlusion: ['The seat meets the hips and stays behind the torso.',
      'The desk foreground may cover the lap and far arm.',
      'Hands in contact with the study surface render above its contents.'],
  },
} as const satisfies { standing: StandingPose; 'seated-studying': SeatedPose };

export function getStandingPoseRegistration(assembly: ArtworkAssembly) {
  const { scale, origin } = assembly.bodyRegistration;
  const { headPin, rightTemple, leftTemple } = assembly.hairRegistration;
  const landmarks = Object.fromEntries(Object.entries(assembly.sourceLandmarks).map(([name, [x, y]]) => [
    name, [origin[0] + x * scale, origin[1] + y * scale] satisfies Point,
  ]));
  return {
    rasterSize,
    groundY: groundY * 2,
    landmarks,
    attachments: { headPin, rightTemple, leftTemple, neckJoin: landmarks.neck },
  };
}

export function resolveBodyPose(assembly: ArtworkAssembly, requestedId: BodyPoseId, outfit: OutfitSelection, inspecting = false) {
  const standing = { requestedId, effectivePoseId: 'standing' as const };
  if (requestedId === 'standing') return { ...standing, status: 'ready' as const };
  if (inspecting) return { ...standing, status: 'inspection' as const,
    diagnostic: 'Layer inspection uses standing artwork. Restore layer visibility to show the seated fit.' };
  if (!matchesSeatedOutfit(assembly.id, outfit)) return { ...standing, status: 'unsupported-outfit' as const,
    diagnostic: 'This outfit has no seated fit. Showing standing with your selected outfit.' };
  const layers = getSeatedBodyLayers(assembly.id);
  if (layers.length !== (assembly.id === 'female' ? 9 : 8) || layers.some(({ asset }) => asset === undefined)) {
    return { ...standing, status: 'missing-artwork' as const,
      diagnostic: `Seated artwork is unavailable for the ${assembly.label.toLowerCase()} body. Showing standing.` };
  }
  return { requestedId, effectivePoseId: 'seated-studying' as const, status: 'ready' as const, layers };
}
