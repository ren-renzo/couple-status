import { resolveActivities, type ActivityState, type ClipId } from './activity';
import { getRig, type Appearance, type Pose } from './model';

export type Layer =
  | 'shadow' | 'hair-back' | 'bottom' | 'arms' | 'base' | 'top'
  | 'face' | 'hair-front' | 'eyewear' | 'book' | 'hands';

type MissingVariant = 'study-top' | 'study-eyewear';

export const clips = {
  idle: { pose: 'idle', durationMs: 3200, torsoLift: 2, armSwing: 4 },
  studying: { pose: 'studying', durationMs: 2400, torsoLift: 0, armSwing: 0 },
} as const satisfies Record<ClipId, { pose: Pose; durationMs: number; torsoLift: number; armSwing: number }>;

export function resolveScene(
  appearance: Appearance,
  activities: ActivityState,
  missingVariants: readonly MissingVariant[] = [],
) {
  const visuals = resolveActivities(activities);
  const diagnostics = [...visuals.diagnostics];
  const needsIdle = visuals.clip === 'studying' && missingVariants.includes('study-top');
  const clip = clips[needsIdle ? 'idle' : visuals.clip];
  if (needsIdle) diagnostics.push('Study top artwork is unavailable. Showing the selected outfit in idle.');

  const hideEyewear = clip.pose === 'studying' && missingVariants.includes('study-eyewear');
  if (appearance.eyewear && hideEyewear) diagnostics.push('Eyewear is hidden for this pose.');

  const layers: Layer[] = ['shadow', 'hair-back', 'bottom', 'arms', 'base', 'top', 'face', 'hair-front'];
  if (appearance.eyewear && !hideEyewear) layers.push('eyewear');
  if (clip.pose === 'studying' && visuals.claims.some(({ asset }) => asset === 'book')) layers.push('book');
  layers.push('hands');

  return { appearance, clip, rig: getRig(appearance.body, clip.pose), layers, visuals, diagnostics };
}

export type ResolvedScene = ReturnType<typeof resolveScene>;
