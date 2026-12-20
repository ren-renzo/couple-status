import type { Point } from '../model';
import type { BodyPoseId } from './body-pose-catalog';
import type { ArtworkAssembly } from './catalog';
import type { ComposedRasterLayer } from './wardrobe-catalog';

export const studyPropOptions = [
  { id: 'desk', label: 'Desk' },
  { id: 'notebook', label: 'Open notebook' },
  { id: 'textbook', label: 'Textbook' },
  { id: 'pencil', label: 'Pencil' },
  { id: 'chair', label: 'Chair' },
] as const;

export type StudyPropId = typeof studyPropOptions[number]['id'];
type Body = ArtworkAssembly['id'];
type Attachment = 'deskPlacement' | 'deskNearEdge' | 'deskFarEdge' | 'writingSurface' | 'notebook' | 'textbook'
  | 'leftHand' | 'rightHand' | 'pencilRest' | 'pencilTip' | 'pencilGrip' | 'seatContact';
type PropPass = Readonly<{ id: string; asset: number; order: number }>;
type PropDefinition = Readonly<{
  label: string;
  source: string;
  sourceSize?: Point;
  canvas: Point;
  compatiblePoses: readonly BodyPoseId[];
  attachment: Attachment;
  dependsOn?: 'desk';
  passCount: number;
  fits: Readonly<Partial<Record<Body, readonly PropPass[]>>>;
}>;
type PropCatalog = Readonly<Record<StudyPropId, PropDefinition>>;

export type StudyPropSelection = Readonly<Record<StudyPropId, boolean>>;
export type StudyPropLayer = ComposedRasterLayer & Readonly<{ propId: Exclude<StudyPropId, 'chair'> }>;
export const initialStudyProps: StudyPropSelection = { desk: false, notebook: false, textbook: false, pencil: false, chair: true };

// All coordinates refer to the registered 512-pixel raster, with body sides
// named from the character's point of view. Grip is an authoring target.
export const studyAttachments: Readonly<Record<Body, Readonly<Record<Attachment, Point>>>> = {
  male: {
    deskPlacement: [256, 497], deskNearEdge: [256, 326], deskFarEdge: [256, 289], writingSurface: [254, 306],
    notebook: [254, 305], textbook: [149, 302], leftHand: [289, 315], rightHand: [221, 315],
    pencilRest: [260, 316], pencilTip: [247, 319], pencilGrip: [235, 313], seatContact: [256, 375],
  },
  female: {
    deskPlacement: [256, 496], deskNearEdge: [256, 342], deskFarEdge: [256, 309], writingSurface: [254, 323],
    notebook: [254, 322], textbook: [149, 319], leftHand: [284, 329], rightHand: [228, 329],
    pencilRest: [255, 337], pencilTip: [242, 340], pencilGrip: [238, 327], seatContact: [256, 370],
  },
};

const seated = { canvas: [512, 512], compatiblePoses: ['seated-studying'] } as const;

function onDesk(label: string, source: string, sourceSize: Point, attachment: Attachment, pass: PropPass): PropDefinition {
  const fits = [pass];
  return { ...seated, label, source, sourceSize, attachment, dependsOn: 'desk', passCount: 1, fits: { male: fits, female: fits } };
}

export const studyPropCatalog: PropCatalog = {
  desk: {
    ...seated, label: 'Desk', source: 'desk.png', sourceSize: [328, 265], attachment: 'deskPlacement', passCount: 3,
    fits: {
      male: [
        { id: 'desk-support', order: 81, asset: require('@/assets/characters/artwork/study-props/male-desk-support.png') },
        { id: 'desk-surface', order: 82, asset: require('@/assets/characters/artwork/study-props/male-desk-surface.png') },
        { id: 'desk-edge', order: 83, asset: require('@/assets/characters/artwork/study-props/male-desk-edge.png') },
      ],
      female: [
        { id: 'desk-support', order: 81, asset: require('@/assets/characters/artwork/study-props/female-desk-support.png') },
        { id: 'desk-surface', order: 82, asset: require('@/assets/characters/artwork/study-props/female-desk-surface.png') },
        { id: 'desk-edge', order: 83, asset: require('@/assets/characters/artwork/study-props/female-desk-edge.png') },
      ],
    },
  },
  notebook: {
    ...seated, label: 'Open notebook', source: 'open-notebook.png', attachment: 'notebook',
    dependsOn: 'desk', passCount: 1, fits: {},
  },
  textbook: onDesk('Textbooks', 'book-stack.png', [278, 212], 'textbook', {
    id: 'textbook', order: 84, asset: require('@/assets/characters/artwork/study-props/textbook.png'),
  }),
  pencil: onDesk('Pencil', 'pencil.png', [135, 223], 'pencilRest', {
    id: 'pencil', order: 86, asset: require('@/assets/characters/artwork/study-props/pencil.png'),
  }),
  chair: {
    ...seated, label: 'Chair', source: 'seated-source-artwork/source-sheets/chair.png', sourceSize: [1024, 1536],
    attachment: 'seatContact', passCount: 1,
    fits: {
      male: [{ id: 'chair', order: 0, asset: require('@/assets/characters/artwork/seated-studying/male/chair.png') }],
      female: [{ id: 'chair', order: 0, asset: require('@/assets/characters/artwork/seated-studying/female/chair.png') }],
    },
  },
};

export function resolveStudyProps(body: Body, selection: StudyPropSelection, catalog: PropCatalog = studyPropCatalog) {
  const layers: StudyPropLayer[] = [];
  const diagnostics: string[] = [];
  let hasDesk = false;
  for (const { id } of studyPropOptions) {
    // The fitted chair already participates in the seated body assembly.
    if (id === 'chair' || !selection[id]) continue;
    const prop = catalog[id];
    if (prop.dependsOn && !hasDesk) {
      diagnostics.push(`${prop.label} needs the desk. Your selection is kept.`);
      continue;
    }
    const passes = prop.fits[body];
    // Expo native supplies module IDs; Expo web can supply the asset URL.
    if (!prop.compatiblePoses.includes('seated-studying') || passes?.length !== prop.passCount ||
        passes.some(({ asset }) => asset === undefined || asset === null)) {
      diagnostics.push(`${prop.label} artwork is unavailable. Your selection is kept.`);
      continue;
    }
    if (id === 'desk') hasDesk = true;
    const offset: Point | undefined = id === 'pencil' ? (body === 'female' ? [-6, 21] : [-1, 0])
      : prop.dependsOn && body === 'female' ? [0, 17] : undefined;
    for (const pass of passes) {
      layers.push({
        ...pass, propId: id, label: prop.label, slot: 'body', state: 'ready', offset,
        loadId: `study-${body}-${pass.id}`, sourcePath: prop.source,
        registration: { scale: 1, origin: [0, 0] }, anchors: [prop.attachment],
      });
    }
  }
  return { layers: layers.sort((a, b) => a.order - b.order), diagnostics };
}
