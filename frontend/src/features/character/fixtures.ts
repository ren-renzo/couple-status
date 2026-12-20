import type { Activity, ActivityState } from './activity';

export const study: Activity = {
  id: 'study',
  label: 'Studying',
  clip: 'studying',
  claim: { slot: 'hands', asset: 'book' },
};

export const laundry: Activity = {
  id: 'laundry',
  label: 'Laundry',
  fallbackClip: 'idle',
  claim: { slot: 'hands', asset: 'laundry-basket' },
};

export const music: Activity = {
  id: 'music',
  label: 'Music',
  claim: { slot: 'ambient', asset: 'music-note' },
};

const custom: Activity = { ...study, id: 'custom', label: 'Evening reading' };

export const activityFixtures = {
  idle: { active: [], primaryId: null },
  studying: { active: [study], primaryId: 'study' },
  studyLaundry: { active: [study, laundry], primaryId: 'study' },
  multitask: { active: [study, laundry, music], primaryId: 'study' },
  custom: { active: [custom], primaryId: 'custom' },
} as const satisfies Record<string, ActivityState>;
