import { SessionUnauthorizedError, type ProtectedPath } from '@/features/authentication/session.service';

import { accessoryCatalog, accessorySlots, resolveAccessory, type AccessorySelection } from '../artwork/accessory-catalog';
import { getCompatibleHairstyles } from '../artwork/catalog';
import { wardrobeCatalog, wardrobeSlots, type OutfitSelection } from '../artwork/wardrobe-catalog';
import { resolveWardrobeArtwork } from '../artwork/wardrobe-resolver';
import { assemblies, type CharacterConfig } from './character-config';

type CharacterFetch = (path: ProtectedPath, init?: RequestInit) => Promise<Response>;
const endpoint = '/api/characters/me';
const garmentChannels = ['top', 'bottom', 'footwear'] as const;
const hex = /^#[\da-f]{6}$/i;
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);

export function isCharacter(value: unknown): value is CharacterConfig {
  if (!record(value) || value.schemaVersion !== 1 || (value.body !== 'male' && value.body !== 'female') ||
      !record(value.outfit) || !record(value.accessories) || !record(value.colors) || !record(value.colors.garments)) return false;
  const assembly = assemblies[value.body];
  const hairstyle = getCompatibleHairstyles(assembly).find(({ id }) => id === value.hairstyle)?.id;
  if (!hairstyle) return false;
  const outfit = value.outfit as OutfitSelection;
  if (wardrobeSlots.some(slot => {
    const id = outfit[slot];
    return id === null ? slot !== 'outerwear' : !Object.values(wardrobeCatalog).some(item => item.id === id && item.slot === slot);
  })) return false;
  const artwork = resolveWardrobeArtwork(assembly, outfit, new Set(), false, hairstyle);
  if (artwork.diagnostics.length || artwork.missingHair.length) return false;
  const accessories = value.accessories as AccessorySelection;
  if (accessorySlots.some(slot => {
    const id = accessories[slot];
    if (id === null) return false;
    const item = Object.values(accessoryCatalog).find(option => option.slot === slot && option.id === id);
    return !item || !!resolveAccessory(item, { body: assembly.id, hairstyle, outfit, pose: 'standing' }).issue;
  })) return false;
  const { colors } = value;
  return ['skin', 'hair', 'eyes'].every(key => colors[key] === undefined || typeof colors[key] === 'string' && hex.test(colors[key])) &&
    Object.entries(colors.garments as Record<string, unknown>).every(([id, color]) => typeof color === 'string' && hex.test(color) &&
      Object.values(wardrobeCatalog).some(item => item.id === id && item.slot !== 'outerwear'));
}

async function request(fetch: CharacterFetch, init: RequestInit, signal: AbortSignal) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal.aborted) abort();
  signal.addEventListener('abort', abort);
  const timeout = setTimeout(abort, 15000);
  try {
    const response = await fetch(endpoint, { ...init, signal: controller.signal });
    const payload: unknown = await response.json().catch(() => null);
    return { response, payload };
  } catch (error) {
    if (error instanceof SessionUnauthorizedError) throw error;
    throw new Error('Could not reach the character service. Check your connection and try again.');
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', abort);
  }
}

export async function loadCharacter(fetch: CharacterFetch, signal: AbortSignal): Promise<CharacterConfig | null> {
  const { response, payload } = await request(fetch, {}, signal);
  if (response.status === 404 && record(payload) && payload.code === 'CHARACTER_NOT_FOUND') return null;
  if (!response.ok || !record(payload) || !isCharacter(payload.configuration)) {
    throw new Error('Could not load your character. Try again.');
  }
  return payload.configuration;
}

export async function saveCharacter(fetch: CharacterFetch, character: CharacterConfig, signal: AbortSignal): Promise<CharacterConfig> {
  if (!isCharacter(character)) throw new Error('Choose a compatible outfit and valid colors before saving.');
  const garments = Object.fromEntries(garmentChannels.flatMap(slot => {
    const id = character.outfit[slot];
    const color = character.colors.garments[id];
    return color ? [[id, color]] : [];
  }));
  const { response, payload } = await request(fetch, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...character, colors: { ...character.colors, garments } }),
  }, signal);
  if (response.status === 400 && record(payload) && typeof payload.message === 'string') throw new Error(payload.message);
  if (!response.ok || !record(payload) || !isCharacter(payload.configuration)) {
    throw new Error('Could not save your character. Your selections are still here.');
  }
  return payload.configuration;
}
