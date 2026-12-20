export type ClipId = 'idle' | 'studying';
export type VisualSlot = 'hands' | 'ambient';

type Claim = Readonly<{ slot: VisualSlot; asset: 'book' | 'laundry-basket' | 'music-note' }>;

export type Activity = Readonly<{
  id: string;
  label: string;
  clip?: ClipId;
  fallbackClip?: ClipId;
  claim?: Claim;
}>;

export type ActivityState = Readonly<{
  active: readonly Activity[];
  primaryId: string | null;
}>;

export type ActivityVisuals = Readonly<{
  clip: ClipId;
  claims: readonly (Claim & { activityId: string })[];
  diagnostics: readonly string[];
}>;

export function removeActivity(state: ActivityState, id: string): ActivityState {
  const active = state.active.filter((activity) => activity.id !== id);
  return { active, primaryId: state.primaryId === id ? active[0]?.id ?? null : state.primaryId };
}

export function setPrimary(state: ActivityState, id: string): ActivityState {
  return state.active.some((activity) => activity.id === id) ? { ...state, primaryId: id } : state;
}

export function resolveActivities(state: ActivityState): ActivityVisuals {
  const primary = state.active.find((activity) => activity.id === state.primaryId);
  const clip = primary?.clip ?? primary?.fallbackClip ?? 'idle';
  const diagnostics: string[] = [];
  if (primary && !primary.clip) {
    diagnostics.push(`${primary.label} uses the ${clip} animation.`);
  }

  const ordered = [...state.active].sort((a, b) => {
    if (a.id === b.id) return 0;
    if (a.id === state.primaryId) return -1;
    if (b.id === state.primaryId) return 1;
    return a.id < b.id ? -1 : 1;
  });
  const claims: ActivityVisuals['claims'][number][] = [];
  for (const activity of ordered) {
    if (!activity.claim) continue;
    if (claims.some(({ slot }) => slot === activity.claim?.slot)) {
      diagnostics.push(`${activity.label} stays active while its ${activity.claim.slot} visual is hidden.`);
    } else {
      claims.push({ ...activity.claim, activityId: activity.id });
    }
  }

  return { clip, claims, diagnostics };
}
