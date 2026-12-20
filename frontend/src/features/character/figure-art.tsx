import { Circle, Defs, Ellipse, G, LinearGradient, Path, Stop } from 'react-native-svg';

import type { ResolvedScene, Layer } from './scene';
import type { Point } from './model';

export type Side = 'right' | 'left';

const ink = '#3e3032';

export function mix(color: string, target: string, weight: number) {
  const channels = [1, 3, 5].map((offset) => {
    const from = parseInt(color.slice(offset, offset + 2), 16);
    const to = parseInt(target.slice(offset, offset + 2), 16);
    return Math.round(from + (to - from) * weight).toString(16).padStart(2, '0');
  });
  return `#${channels.join('')}`;
}

function shade(color: string) {
  return mix(color, '#392933', 0.33);
}

function light(color: string) {
  return mix(color, '#fff0d2', 0.43);
}

function Paint({ id, color }: { id: string; color: string }) {
  return (
    <Defs>
      <LinearGradient id={id} x1="16%" y1="4%" x2="91%" y2="100%">
        <Stop offset="0" stopColor={light(color)} />
        <Stop offset="0.48" stopColor={color} />
        <Stop offset="1" stopColor={shade(color)} />
      </LinearGradient>
    </Defs>
  );
}

type Segment = { start: Point; elbow: Point; end: Point };

function Arm({ segment, color, id }: { segment: Segment; color: string; id: string }) {
  const { start: [x, y], elbow: [ex, ey], end: [wx, wy] } = segment;
  const path = `M ${x} ${y} Q ${ex} ${ey} ${wx} ${wy}`;
  return (
    <G fill="none" strokeLinecap="round">
      <Paint id={id} color={color} />
      <Path d={path} stroke={ink} strokeWidth={18} />
      <Path d={path} stroke={`url(#${id})`} strokeWidth={15.5} />
      <Path d={`M ${ex + 1} ${ey - 4} L ${wx + 1} ${wy - 4}`} stroke={light(color)} strokeWidth={2} />
    </G>
  );
}

function Hand({ at: [x, y], color, studying }: { at: Point; color: string; studying: boolean }) {
  return (
    <G x={x} y={y}>
      <Ellipse cy={studying ? 0 : 5} rx={studying ? 6.2 : 4.7} ry={studying ? 4.2 : 6} fill={color} stroke={ink} strokeWidth={1.35} />
      <Path d={studying ? 'M-2 -1 l3 1 M-2 1 l3 1' : 'M-2 7 q1 -2 2 -2'} stroke={shade(color)} fill="none" strokeWidth={0.8} strokeLinecap="round" />
    </G>
  );
}

export function FigureArt({
  scene, layer, id, side,
}: {
  scene: ResolvedScene;
  layer: Layer;
  id: string;
  side?: Side;
}) {
  const { appearance, rig, clip } = scene;
  const { colors } = appearance;
  const study = clip.pose === 'studying';
  const female = appearance.body === 'female';
  const bob = appearance.hair === 'story-bob';
  const cardigan = appearance.top === 'cardigan';
  const headOffset = rig.head[1] - 106;
  const figurePaint = `url(#${id})`;
  const softLine = { stroke: ink, strokeWidth: 1.65, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

  switch (layer) {
    case 'shadow':
      return <Ellipse cx={128} cy={221} rx={58} ry={8} fill="#6b534b" opacity={0.16} />;
    case 'hair-back':
      return (
        <G y={headOffset}>
          <Paint id={id} color={colors.hair} />
          <Path d={bob
            ? 'M84 66 C78 40 101 26 127 26 C153 24 176 41 173 66 C182 88 177 103 168 116 Q157 123 145 116 Q131 127 117 118 Q96 126 87 112 Q73 98 84 66Z'
            : 'M84 71 C79 47 93 29 127 27 C161 26 177 48 173 75 L168 96 Q158 109 150 102 L103 106 Q86 108 84 71Z'}
          fill={figurePaint} {...softLine} />
          {bob && <Path d="M88 89 Q85 105 97 111 M167 90 Q172 106 158 113" fill="none" stroke={light(colors.hair)} strokeWidth={2.2} opacity={0.83} />}
        </G>
      );
    case 'bottom': {
      const [px, py] = rig.pelvis;
      const leg = ([kx, ky]: Point, [fx, fy]: Point, hip: number) => study
        ? `M${px + hip} ${py} Q${kx} ${ky - 9} ${kx} ${ky} Q${kx} ${ky + 8} ${fx} ${fy - 3}`
        : `M${px + hip} ${py} Q${kx} ${ky} ${fx} ${fy - 4}`;
      return (
        <G strokeLinecap="round">
          <Paint id={id} color={colors.bottom} />
          {study && <Path d="M110 180 Q128 185 146 180 Q151 190 145 199 Q139 207 128 207 Q117 207 110 199 Q105 190 110 180Z" fill={figurePaint} {...softLine} />}
          {[leg(rig.rightKnee, rig.rightFoot, -12), leg(rig.leftKnee, rig.leftFoot, 12)].map((path) => (
            <G key={path} fill="none">
              <Path d={path} stroke={ink} strokeWidth={22} />
              <Path d={path} stroke={figurePaint} strokeWidth={19} />
            </G>
          ))}
          <Path d={study ? 'M98 200q0 5 8 7 M158 200q0 5 -8 7' : 'M107 193q6 3 12 0 M137 194q6 3 12 0'} fill="none" stroke={light(colors.bottom)} strokeWidth={1.7} />
          {[rig.rightFoot, rig.leftFoot].map(([x, y]) => (
            <G key={x} x={x} y={y}>
              <Path d="M-8 -4 Q-2 -7 6 -3 Q11 0 11 6 Q10 8 -10 8 Q-13 7 -12 3Z" fill="#6b4843" {...softLine} />
              <Path d="M-10 5 Q-1 7 10 5 M-5 -1 l8 1" fill="none" stroke="#edc49e" strokeWidth={1.4} />
            </G>
          ))}
        </G>
      );
    }
    case 'arms':
    case 'hands': {
      const segment = side === 'right'
        ? { start: rig.rightShoulder, elbow: rig.rightElbow, end: rig.rightWrist }
        : { start: rig.leftShoulder, elbow: rig.leftElbow, end: rig.leftWrist };
      return layer === 'arms'
        ? <Arm segment={segment} color={colors.top} id={id} />
        : <Hand at={segment.end} color={light(colors.skin)} studying={study} />;
    }
    case 'base':
      return (
        <G y={headOffset}>
          <Paint id={id} color={colors.skin} />
          <Path d={female
            ? 'M120 99 L136 99 L138 109 Q155 113 151 138 L147 156 Q128 168 107 157 L105 137 Q103 115 118 109Z'
            : 'M117 98 L139 98 L141 109 Q153 110 158 121 L153 143 L151 158 Q127 168 105 157 L102 130 Q101 113 115 109Z'}
          fill={figurePaint} {...softLine} />
        </G>
      );
    case 'top':
      return (
        <G y={headOffset}>
          <Paint id={id} color={colors.top} />
          <Path d={female
            ? 'M114 110 Q128 126 141 110 Q153 113 154 125 L150 141 L154 158 Q129 167 102 159 L106 139 L102 125 Q103 113 114 110Z'
            : 'M113 110 Q128 125 143 110 Q156 111 159 123 L155 143 L153 159 Q127 166 103 159 L101 139 L97 124 Q100 113 113 110Z'}
          fill={figurePaint} {...softLine} />
          <Path d={cardigan ? 'M113 112 L125 125 L125 160 M142 112 L130 125 L130 161' : 'M113 112 Q128 131 143 112 M106 153 Q128 160 151 153'} stroke={light(colors.top)} strokeWidth={2.1} fill="none" />
          {cardigan ? (
            <G fill="#f8d6a2" stroke={shade(colors.top)} strokeWidth={0.75}>
              {[132, 142, 152].map((cy) => <Circle key={cy} cx={128} cy={cy} r={1.9} />)}
            </G>
          ) : <Path d="M119 142 l3 -4 l3 4 l3 -4 l3 4 l3 -4 l3 4" fill="none" stroke={light(colors.top)} strokeWidth={1.6} />}
        </G>
      );
    case 'face':
      return (
        <G y={headOffset}>
          <Paint id={id} color={colors.skin} />
          <Path d="M89 79 C76 73 78 94 91 96 M167 79 C180 73 178 94 165 96" fill={light(colors.skin)} {...softLine} />
          <Path d={female
            ? 'M89 62 Q90 34 127 34 Q164 32 168 62 L168 79 Q166 105 141 110 Q129 114 114 109 Q91 102 88 79Z'
            : 'M88 63 Q90 35 126 34 Q166 33 169 61 L169 83 Q166 101 150 107 Q129 116 109 108 Q91 101 88 84Z'}
          fill={figurePaint} {...softLine} />
          <Path d="M96 68 Q102 50 124 45" fill="none" stroke={light(colors.skin)} opacity={0.82} strokeWidth={2.3} strokeLinecap="round" />
          <Ellipse cx={105} cy={94} rx={7} ry={3.3} fill="#df766a" opacity={0.58} />
          <Ellipse cx={151} cy={94} rx={7} ry={3.3} fill="#df766a" opacity={0.58} />
          <Path d="M124 91 q4 2 6 -1 M122 99 q6 5 12 0 M104 73 q6 -4 12 -1 M140 72 q6 -3 12 1" fill="none" stroke={ink} strokeWidth={1.3} strokeLinecap="round" />
          {[110, 146].map((x) => (
            <G key={x} x={x} y={rig.eyes[1] - headOffset + (study ? 4 : 0)}>
              <Ellipse rx={5.2} ry={study ? 4.8 : 6} fill="#fff4e4" stroke={ink} strokeWidth={1} />
              <Ellipse cy={study ? 1.1 : 0.35} rx={3.9} ry={study ? 3.4 : 4.8} fill={colors.eyes} stroke={shade(colors.eyes)} strokeWidth={0.75} />
              <Circle cx={-1.5} cy={-1.4} r={1.33} fill="#fff8e9" />
            </G>
          ))}
        </G>
      );
    case 'hair-front':
      return (
        <G y={headOffset}>
          <Paint id={id} color={colors.hair} />
          <Path d={bob
            ? 'M84 79 C74 65 81 40 101 31 C114 21 141 23 155 33 Q177 44 173 78 Q165 80 162 63 Q153 57 147 43 Q141 64 113 65 Q103 65 99 60 Q94 74 89 88 Q84 86 84 79Z'
            : 'M84 80 Q77 70 81 55 Q82 42 94 37 L91 32 Q108 31 118 26 Q134 19 147 30 Q157 30 169 42 Q180 54 173 78 L165 86 Q164 68 157 62 Q150 51 139 46 Q129 59 110 67 L114 57 Q99 69 87 73 L87 85Z'}
          fill={figurePaint} {...softLine} />
          <Path d={bob ? 'M89 56 Q102 32 132 32 M101 55 Q122 58 139 42 M149 37 Q161 43 165 55' : 'M88 56 Q103 36 126 34 M101 57 Q120 50 133 39 M149 37 Q161 43 166 56'}
          fill="none" stroke={light(colors.hair)} strokeWidth={2} strokeLinecap="round" opacity={0.8} />
        </G>
      );
    case 'eyewear':
      return (
        <G x={rig.eyes[0]} y={rig.eyes[1] + (study ? 3 : 0)} fill="none" strokeLinecap="round">
          <Path d="M-28 -2 l-9 -3 M28 -2 l9 -3 M-7 0 Q0 -5 7 0" stroke={shade(colors.eyewear)} strokeWidth={2.3} />
          {[-17.5, 17.5].map((x) => (
            <G key={x} x={x}>
              <Ellipse rx={10.1} ry={9} stroke={ink} strokeWidth={3.6} />
              <Ellipse rx={10.1} ry={9} stroke={colors.eyewear} strokeWidth={2.35} />
              <Path d="M-6 -6 q5 -4 9 -2" stroke={light(colors.eyewear)} strokeWidth={1.45} />
            </G>
          ))}
        </G>
      );
    case 'book':
      return (
        <G x={rig.book[0]} y={rig.book[1]} strokeLinejoin="round">
          <Path d="M-26 -7 Q-11 -13 0 -5 Q12 -13 26 -7 L23 17 Q10 13 0 20 Q-12 14 -23 17Z" fill="#9d5548" {...softLine} />
          <Path d="M-23 -10 Q-12 -15 0 -7 Q12 -15 23 -10 L20 13 Q10 11 0 17 Q-10 11 -20 13Z" fill="#fff0c9" {...softLine} />
          <Path d="M0 -7 V16 M-18 -5 q8 -2 14 3 M-17 1 q8 -2 13 2 M4 -2 q7 -5 14 -3 M4 3 q6 -4 13 -3" fill="none" stroke="#ac8064" strokeWidth={1} strokeLinecap="round" />
          <Path d="M5 15 L5 22 L9 20 L12 21 L12 13" fill="#b3544d" />
        </G>
      );
  }
}
