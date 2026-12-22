import { SessionUnauthorizedError, type ProtectedPath } from '@/features/authentication/session.service';
import type { CharacterConfig } from '@/features/character/customization/character-config';
import { isCharacter } from '@/features/character/customization/character.service';

type AuthFetch = (path: ProtectedPath, init?: RequestInit) => Promise<Response>;
export type PairingCode = Readonly<{ code: string; expiresAt: string; serverTime: string }>;
export type PairingStatus = { status: 'needs-character' }
  | { status: 'unpaired'; character: CharacterConfig }
  | { status: 'paired'; character: CharacterConfig; partner: { displayName: string; character: CharacterConfig } };

export const isPairingCode = (code: unknown): code is string => typeof code === 'string' && /^[0-9]{6}$/.test(code);
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);

async function request(fetch: AuthFetch, resource: 'me' | 'code' | 'connect', signal: AbortSignal, post?: { code?: string }) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal.aborted) abort();
  signal.addEventListener('abort', abort);
  const timeout = setTimeout(abort, 15_000);
  try {
    const result = await fetch(`/api/pairing/${resource}`, {
      signal: controller.signal,
      ...(post && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(post) }),
    });
    const body: unknown = await result.json().catch(() => null);
    if (!result.ok) throw new Error(record(body) && typeof body.message === 'string' && result.status < 500
      ? body.message : 'Pairing is temporarily unavailable. Try again.');
    return body;
  } catch (error) {
    if (error instanceof SessionUnauthorizedError) throw error;
    if (controller.signal.aborted && !signal.aborted) throw new Error('The request timed out. Try again.');
    if (error instanceof TypeError) throw new Error('Could not connect. Check your connection and try again.');
    throw error;
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', abort);
  }
}

function readStatus(body: unknown): PairingStatus {
  if (record(body)) {
    if (body.status === 'needs-character') return { status: body.status };
    if (isCharacter(body.character)) {
      if (body.status === 'unpaired') return { status: body.status, character: body.character };
      if (body.status === 'paired' && record(body.partner) && typeof body.partner.displayName === 'string' && isCharacter(body.partner.character)) {
        return { status: body.status, character: body.character,
          partner: { displayName: body.partner.displayName, character: body.partner.character } };
      }
    }
  }
  throw new Error('Could not read your pairing status. Try again.');
}

export async function getPairingStatus(fetch: AuthFetch, signal: AbortSignal) {
  return readStatus(await request(fetch, 'me', signal));
}

export async function submitPairingCode(fetch: AuthFetch, signal: AbortSignal, code: string) {
  return readStatus(await request(fetch, 'connect', signal, { code }));
}

export async function getPairingCode(fetch: AuthFetch, signal: AbortSignal, generate = false): Promise<PairingCode | null> {
  const body = await request(fetch, 'code', signal, generate ? {} : undefined);
  if (record(body)) {
    const value = body.pairingCode;
    if (value === null && !generate) return null;
    if (record(value) && isPairingCode(value.code) && typeof value.expiresAt === 'string' && typeof value.serverTime === 'string' &&
        Number.isFinite(Date.parse(value.expiresAt)) && Number.isFinite(Date.parse(value.serverTime))) {
      return { code: value.code, expiresAt: value.expiresAt, serverTime: value.serverTime };
    }
  }
  throw new Error('Could not retrieve a pairing code. Try again.');
}
