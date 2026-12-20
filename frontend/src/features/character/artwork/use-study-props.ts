import { useState } from 'react';

import type { StageLayer } from './raster-stage';
import { studyPropOptions, type StudyPropLayer } from './study-prop-catalog';

type ImageAttempt = Readonly<{ revision: number; status?: boolean }>;
type Attempts = Readonly<{
  stageRevision: number;
  revision: number;
  images: ReadonlyMap<string, ImageAttempt>;
}>;

export function useStudyProps(layers: readonly StudyPropLayer[], stageRevision: number) {
  const [attempts, setAttempts] = useState<Attempts>({ stageRevision, revision: 0, images: new Map() });
  const keys = new Map(layers.map((layer) => [layer.loadId, `${layer.loadId}:${layer.asset}`]));
  const stageChanged = attempts.stageRevision !== stageRevision;
  if (stageChanged || keys.size !== attempts.images.size || [...keys.values()].some((key) => !attempts.images.has(key))) {
    const revision = attempts.revision + 1;
    const images = new Map([...keys.values()].map((key) => [key,
      (stageChanged ? undefined : attempts.images.get(key)) ?? { revision },
    ]));
    setAttempts({ stageRevision, revision, images });
  }

  const status = new Map<StudyPropLayer['propId'], 'failed' | 'pending' | 'ready'>();
  for (const { loadId, propId } of layers) {
    const key = keys.get(loadId);
    const loaded = key && attempts.images.get(key)?.status;
    const previous = status.get(propId);
    if (loaded === false || previous === 'failed') status.set(propId, 'failed');
    else if (loaded !== true || previous === 'pending') status.set(propId, 'pending');
    else status.set(propId, 'ready');
  }

  const onStage: StageLayer[] = layers.flatMap((layer) => {
    const groupStatus = status.get(layer.propId);
    if (groupStatus === 'failed' || (layer.propId !== 'desk' && status.get('desk') !== 'ready')) return [];
    const key = keys.get(layer.loadId);
    const image = key && attempts.images.get(key);
    if (!key || !image) return [];

    return [{
      ...layer,
      hidden: groupStatus !== 'ready',
      imageKey: `study-prop:${key}:${image.revision}`,
      onImageStatus: (success: boolean) => setAttempts((current) => {
        const active = current.images.get(key);
        if (!active || active.revision !== image.revision || active.status !== undefined) return current;
        return { ...current, images: new Map(current.images).set(key, { ...active, status: success }) };
      }),
    }];
  });

  const failed = studyPropOptions.filter(({ id }) => id !== 'chair' && status.get(id) === 'failed');
  const pending = status.get('desk') === 'pending' ||
    (status.get('desk') === 'ready' && [...status.values()].includes('pending'));

  function retry() {
    setAttempts((current) => {
      const revision = current.revision + 1;
      const images = new Map(current.images);
      for (const { loadId, propId } of layers) {
        const key = keys.get(loadId);
        if (key && status.get(propId) === 'failed') images.set(key, { revision });
      }
      return { ...current, revision, images };
    });
  }

  return { layers: onStage, failed, pending, retry };
}
