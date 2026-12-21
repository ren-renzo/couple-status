import type { ProtectedPath } from '@/features/authentication/session.service';

import type { CharacterConfig } from './character-config';

type CharacterFetch = (path: ProtectedPath, init?: RequestInit) => Promise<Response>;
type SaveReceipt = { revision: number };

// Proposed contract. The onboarding screen keeps its draft in memory until the API is approved and deployed.
export async function saveCharacter(fetch: CharacterFetch, character: CharacterConfig): Promise<SaveReceipt> {
  const response = await fetch('/api/character/me', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(character),
  });
  if (!response.ok) throw new Error('Could not save your character.');

  const receipt: Partial<SaveReceipt> | null = await response.json().catch(() => null);
  const revision = receipt?.revision;
  if (typeof revision !== 'number' || !Number.isSafeInteger(revision) || revision < 1) {
    throw new Error('The character service returned an invalid save receipt.');
  }
  return { revision };
}
