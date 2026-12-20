export type Body = 'male' | 'female';
export type Hair = 'story-bob' | 'soft-crop';
export type Top = 'cardigan' | 'pullover';
export type Pose = 'idle' | 'studying';
export type ColorRegion = 'skin' | 'hair' | 'eyes' | 'top' | 'bottom' | 'eyewear';

export type Appearance = Readonly<{
  body: Body;
  hair: Hair;
  top: Top;
  bottom: 'trail-trousers';
  eyewear: 'round-glasses' | null;
  colors: Readonly<Record<ColorRegion, string>>;
}>;

export const defaultAppearance: Appearance = {
  body: 'female',
  hair: 'story-bob',
  top: 'cardigan',
  bottom: 'trail-trousers',
  eyewear: 'round-glasses',
  colors: {
    skin: '#d99d7b',
    hair: '#654039',
    eyes: '#416760',
    top: '#668274',
    bottom: '#786c84',
    eyewear: '#9a6438',
  },
};

export const stageSize = 256;

export type Point = readonly [number, number];

export type Rig = Readonly<{
  pelvis: Point;
  neck: Point;
  head: Point;
  hairline: Point;
  eyes: Point;
  rightShoulder: Point;
  leftShoulder: Point;
  rightElbow: Point;
  leftElbow: Point;
  rightWrist: Point;
  leftWrist: Point;
  rightKnee: Point;
  leftKnee: Point;
  rightFoot: Point;
  leftFoot: Point;
  book: Point;
}>;

// Left and right are the character's. Points are in the shared SVG stage.
export const jointParents = {
  pelvis: null, neck: 'pelvis', head: 'neck', hairline: 'head', eyes: 'head',
  rightShoulder: 'neck', leftShoulder: 'neck',
  rightElbow: 'rightShoulder', leftElbow: 'leftShoulder',
  rightWrist: 'rightElbow', leftWrist: 'leftElbow',
  rightKnee: 'pelvis', leftKnee: 'pelvis',
  rightFoot: 'rightKnee', leftFoot: 'leftKnee', book: 'rightWrist',
} as const satisfies Record<keyof Rig, keyof Rig | null>;

export function getRig(body: Body, pose: Pose): Rig {
  const studying = pose === 'studying';
  const shoulders = body === 'male' ? 28 : 25;
  const headOffset = studying ? 24 : 0;
  const rightWrist: Point = studying ? [106, 172] : [88, 154];
  const leftWrist: Point = studying ? [150, 172] : [168, 154];

  return {
    pelvis: [128, studying ? 185 : 161],
    neck: [128, 112 + headOffset],
    head: [128, 106 + headOffset],
    hairline: [128, 46 + headOffset],
    eyes: [128, 80 + headOffset],
    rightShoulder: [128 - shoulders, 121 + headOffset],
    leftShoulder: [128 + shoulders, 121 + headOffset],
    rightElbow: studying ? [94, 169] : [93, 143],
    leftElbow: studying ? [162, 169] : [163, 143],
    rightWrist,
    leftWrist,
    rightKnee: studying ? [98, 202] : [113, 190],
    leftKnee: studying ? [158, 202] : [143, 190],
    rightFoot: studying ? [119, 215] : [113, 216],
    leftFoot: studying ? [137, 215] : [143, 216],
    book: [(rightWrist[0] + leftWrist[0]) / 2, rightWrist[1] - 7],
  };
}
