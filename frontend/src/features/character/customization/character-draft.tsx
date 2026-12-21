import { createContext, useContext, useState, type ReactNode } from 'react';

import { defaultBody, defaultCharacter, type CharacterBody, type CharacterConfig } from './character-config';

type Draft = {
  userId?: string;
  body: CharacterBody;
  characters: Record<CharacterBody, CharacterConfig>;
};

type DraftState = {
  character: CharacterConfig;
  selectBody: (body: CharacterBody) => void;
  updateCharacter: (update: (character: CharacterConfig) => CharacterConfig) => void;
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
  const [stored, setDraft] = useState(() => createDraft(userId));
  const draft = stored.userId === userId ? stored : createDraft(userId);
  if (draft !== stored) setDraft(draft);

  return (
    <DraftContext.Provider value={userId ? {
      character: draft.characters[draft.body],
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
