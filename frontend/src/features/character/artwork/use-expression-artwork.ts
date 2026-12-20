import { useState } from 'react';

import { resolveExpression, type ExpressionId } from './expression-catalog';
import type { ArtworkAssembly } from './catalog';
import type { StageLayer } from './raster-stage';

type ExpressionLoad = Readonly<{
  id: ExpressionId;
  attempt: number;
  status: 'pending' | 'loaded' | 'failed';
}>;

export function useExpressionArtwork(body: ArtworkAssembly['id'], id: ExpressionId, visibleBody: boolean) {
  const [load, setLoad] = useState<ExpressionLoad>({ id, attempt: 0, status: 'pending' });
  if (load.id !== id) {
    setLoad({ id, attempt: load.attempt + 1, status: 'pending' });
  }

  const { label, issue, layer } = resolveExpression(id, body);
  const failed = load.id === id && load.status === 'failed';
  const diagnostic = issue ?? (failed ? `${label} could not load.` : undefined);
  const stageLayer: StageLayer | undefined = layer && {
    ...layer,
    imageKey: `${layer.loadId}-${load.attempt}`,
    pending: load.status !== 'loaded',
    hidden: !visibleBody,
    onImageStatus: (success) => setLoad((current) => {
      if (current.attempt !== load.attempt || current.id !== id || current.status !== 'pending') return current;
      return { ...current, status: success ? 'loaded' : 'failed' };
    }),
  };

  function retry() {
    setLoad((current) => current.status === 'failed'
      ? { ...current, attempt: current.attempt + 1, status: 'pending' }
      : current);
  }

  return { stageLayer, diagnostic, failed, retry };
}
