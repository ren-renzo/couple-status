import { useCallback, useEffect, useState } from 'react';

import type { StageColorStatus } from './raster-stage';
import type { ComposedRasterLayer } from './wardrobe-catalog';

type Attempt = Readonly<{
  signature: string;
  revision: number;
  images: Readonly<Record<string, boolean>>;
  colors: StageColorStatus;
  committed: boolean;
  timedOut: boolean;
}>;

function startAttempt(signature: string, revision: number): Attempt {
  return { signature, revision, images: {}, colors: 'pending', committed: false, timedOut: false };
}

function commitIfReady(attempt: Attempt, layerCount: number): Attempt {
  if (attempt.committed || attempt.timedOut || attempt.colors !== 'ready') return attempt;
  const statuses = Object.values(attempt.images);
  return statuses.length === layerCount && statuses.every((success) => success) ? { ...attempt, committed: true } : attempt;
}

export function useSeatedPreview(layers: readonly ComposedRasterLayer[] | undefined) {
  const signature = layers?.map(({ loadId, asset }) => `${loadId}:${asset}`).join('|') ?? '';
  const [attempt, setAttempt] = useState(() => startAttempt(signature, 0));
  if (signature !== attempt.signature) setAttempt(startAttempt(signature, attempt.revision + 1));

  const { revision, committed } = attempt;
  const layerCount = layers?.length ?? 0;
  const current = !!layers && signature === attempt.signature;
  const failed = current && (attempt.timedOut || attempt.colors === 'failed' || Object.values(attempt.images).includes(false));
  const visible = current && !failed && committed;
  const pending = current && !failed && !visible;

  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => {
      setAttempt((active) => active.revision === revision && !active.committed ? { ...active, timedOut: true } : active);
    }, 15_000);
    return () => clearTimeout(timer);
  }, [pending, revision]);

  function noteImage(loadId: string, success: boolean) {
    setAttempt((active) => active.revision === revision && active.images[loadId] === undefined
      ? commitIfReady({ ...active, images: { ...active.images, [loadId]: success } }, layerCount) : active);
  }

  // Once the first complete frame is visible, subsequent color edits use
  // the renderer's own pending state while the seated pose stays in place.
  const noteColors = useCallback((colors: StageColorStatus) => {
    setAttempt((active) => active.revision === revision && active.colors !== colors
      ? commitIfReady({ ...active, colors }, layerCount) : active);
  }, [layerCount, revision]);

  return {
    revision, failed, visible, pending, noteImage, noteColors,
    retry: () => setAttempt((active) => startAttempt(active.signature, active.revision + 1)),
  };
}
