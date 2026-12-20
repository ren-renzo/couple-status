import type { ArtworkAssembly } from './catalog';
import type { ComposedRasterLayer } from './wardrobe-catalog';

export type ExpressionId = 'neutral' | 'happy' | 'laughing' | 'focused' | 'surprised' | 'sad' | 'sleepy' | 'tired';
type Body = ArtworkAssembly['id'];

type ExpressionDefinition = Readonly<{
  id: ExpressionId;
  label: string;
  poses: readonly 'standing'[];
  assets: Readonly<Partial<Record<Body, number>>>;
}>;

export const expressionCatalog: readonly ExpressionDefinition[] = [
  { id: 'neutral', label: 'Neutral', poses: ['standing'], assets: {} },
  {
    id: 'happy', label: 'Happy', poses: ['standing'],
    assets: {
      male: require('@/assets/characters/artwork/expressions/male-happy.png'),
      female: require('@/assets/characters/artwork/expressions/female-happy.png'),
    },
  },
  {
    id: 'laughing', label: 'Laughing', poses: ['standing'],
    assets: {
      male: require('@/assets/characters/artwork/expressions/male-laughing.png'),
      female: require('@/assets/characters/artwork/expressions/female-laughing.png'),
    },
  },
  {
    id: 'focused', label: 'Focused', poses: ['standing'],
    assets: {
      male: require('@/assets/characters/artwork/expressions/male-focused.png'),
      female: require('@/assets/characters/artwork/expressions/female-focused.png'),
    },
  },
  {
    id: 'surprised', label: 'Surprised', poses: ['standing'],
    assets: {
      male: require('@/assets/characters/artwork/expressions/male-surprised.png'),
      female: require('@/assets/characters/artwork/expressions/female-surprised.png'),
    },
  },
  {
    id: 'sad', label: 'Sad', poses: ['standing'],
    assets: {
      male: require('@/assets/characters/artwork/expressions/male-sad.png'),
      female: require('@/assets/characters/artwork/expressions/female-sad.png'),
    },
  },
  {
    id: 'sleepy', label: 'Sleepy', poses: ['standing'],
    assets: {
      male: require('@/assets/characters/artwork/expressions/male-sleepy.png'),
      female: require('@/assets/characters/artwork/expressions/female-sleepy.png'),
    },
  },
  {
    id: 'tired', label: 'Tired', poses: ['standing'],
    assets: {
      male: require('@/assets/characters/artwork/expressions/male-tired.png'),
      female: require('@/assets/characters/artwork/expressions/female-tired.png'),
    },
  },
];

type ExpressionResolution = Readonly<{
  label: string;
  layer?: ComposedRasterLayer;
  issue?: string;
}>;

export function resolveExpression(id: string, body: Body, pose: string = 'standing'): ExpressionResolution {
  const expression = expressionCatalog.find((entry) => entry.id === id);
  if (!expression) return { label: 'Neutral', issue: 'This expression is unavailable.' };
  const { label } = expression;
  if (!expression.poses.some((supported) => supported === pose)) {
    return { label, issue: `${label} is unavailable for this pose.` };
  }
  if (expression.id === 'neutral') return { label };
  const asset = expression.assets[body];
  if (asset === undefined) return { label, issue: `Missing ${label.toLowerCase()} artwork for this body.` };
  const layerId = `expression-${expression.id}`;
  return {
    label,
    layer: {
      id: layerId, label, slot: 'expression', order: 25, state: 'ready', asset, loadId: layerId,
      sourcePath: '../references/expression-reference.png',
      registration: { scale: 1, origin: [0, 0] },
      anchors: ['rightPupil', 'leftPupil', 'chin'],
    },
  };
}
