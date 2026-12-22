import { createContext, useContext, useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';

import { useAuth } from '@/features/authentication/session-provider';
import { SessionUnauthorizedError } from '@/features/authentication/session.service';

import { defaultBody, defaultCharacter, type CharacterBody, type CharacterConfig } from './character-config';
import { loadCharacter, saveCharacter } from './character.service';

type Draft = {
  userId?: string;
  body: CharacterBody;
  characters: Record<CharacterBody, CharacterConfig>;
};

type DraftState = {
  character: CharacterConfig;
  selectBody: (body: CharacterBody) => void;
  updateCharacter: (update: (character: CharacterConfig) => CharacterConfig) => void;
  loadStatus: 'loading' | 'ready' | 'error' | 'unauthorized';
  retryLoad: () => void;
  saveStatus: 'idle' | 'saving' | 'saved' | 'error' | 'unauthorized';
  savedSelection: boolean;
  saveMessage?: string;
  save: () => Promise<boolean>;
};

const DraftContext = createContext<DraftState | null>(null);

function createDraft(userId?: string): Draft {
  return {
    userId,
    body: defaultBody,
    characters: { female: defaultCharacter('female'), male: defaultCharacter('male') },
  };
}

export function CharacterDraftProvider({ userId, children }: { userId?: string; children: ReactNode }) {
  const { authenticatedFetch } = useAuth();
  const [stored, setDraft] = useState(() => createDraft(userId));
  const [loadStatus, setLoadStatus] = useState<DraftState['loadStatus']>('loading');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saving, setSaving] = useState<{ status: DraftState['saveStatus']; message?: string; character?: CharacterConfig }>({ status: 'idle' });
  const pendingSave = useRef<AbortController | null>(null);
  const draft = stored.userId === userId ? stored : createDraft(userId);
  const character = draft.characters[draft.body];
  const restore = useEffectEvent((signal: AbortSignal) => loadCharacter(authenticatedFetch, signal));

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    void restore(controller.signal).then(configuration => {
      if (controller.signal.aborted) return;
      if (configuration) setDraft(current => ({ ...current, body: configuration.body,
        characters: { ...current.characters, [configuration.body]: configuration } }));
      setLoadStatus('ready');
    }).catch(error => {
      if (!controller.signal.aborted) setLoadStatus(error instanceof SessionUnauthorizedError ? 'unauthorized' : 'error');
    });
    return () => controller.abort();
  }, [userId, loadAttempt]);

  useEffect(() => () => pendingSave.current?.abort(), []);

  async function save() {
    if (loadStatus !== 'ready' || pendingSave.current) return false;
    const controller = new AbortController();
    pendingSave.current = controller;
    setSaving({ status: 'saving' });
    try {
      await saveCharacter(authenticatedFetch, character, controller.signal);
      if (!controller.signal.aborted) setSaving({ status: 'saved', character });
      return !controller.signal.aborted;
    } catch (error) {
      if (!controller.signal.aborted) setSaving({
        status: error instanceof SessionUnauthorizedError ? 'unauthorized' : 'error',
        message: error instanceof Error ? error.message : 'Could not save your character. Try again.',
      });
      return false;
    } finally {
      if (pendingSave.current === controller) pendingSave.current = null;
    }
  }

  return (
    <DraftContext.Provider value={userId ? {
      character, loadStatus, saveStatus: saving.status, savedSelection: saving.status === 'saved' && saving.character === character, save,
      saveMessage: saving.status === 'saved' ? saving.character === character
        ? 'Character saved.' : 'Previous selection saved. Continue to save your latest edits.' : saving.message,
      retryLoad: () => { setLoadStatus('loading'); setLoadAttempt(current => current + 1); },
      selectBody: (body) => setDraft((current) => current.userId === userId ? { ...current, body } : current),
      updateCharacter: (update) => setDraft((current) => current.userId === userId ? {
        ...current,
        characters: { ...current.characters, [current.body]: update(current.characters[current.body]) },
      } : current),
    } : null}>
      {children}
    </DraftContext.Provider>
  );
}

export function useCharacterDraft() {
  const draft = useContext(DraftContext);
  if (!draft) throw new Error('Character customization requires a verified session.');
  return draft;
}
