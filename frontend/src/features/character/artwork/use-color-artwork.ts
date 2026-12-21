import { useEffect, useRef, useState } from 'react';

import type { ColorConfiguration } from './color-config';
import type { StageLayer } from './raster-stage';
import { getColorLayerRequest, renderColorLayer, type ColorLayerRequest } from './raster-color-engine';

type Batch = Readonly<{ signature: string; requests: readonly ColorLayerRequest[] }>;
type RenderedBatch = Readonly<{
  batch: Batch;
  sources: ReadonlyMap<string, string>;
  displayed: ReadonlySet<string>;
  failed?: boolean;
}>;

const cacheLimit = 16;
const cacheByteLimit = 12 * 1024 * 1024;

function getRenderedSource(cache: Map<string, string>, request: ColorLayerRequest) {
  const existing = cache.get(request.key);
  const uri = existing ?? renderColorLayer(request);
  cache.delete(request.key);
  cache.set(request.key, uri);
  let length = 0;
  for (const value of cache.values()) length += value.length * 2;
  for (const [key, value] of cache) {
    if (cache.size <= cacheLimit && length <= cacheByteLimit) break;
    cache.delete(key);
    length -= value.length * 2;
  }
  return uri;
}

export function useColorArtwork(layers: readonly StageLayer[], colors: ColorConfiguration, sharedCache?: Map<string, string>) {
  const customized = !!(colors.skin || colors.hair || colors.eyes || Object.keys(colors.garments).length);
  const plan = new Map<string, ColorLayerRequest>();
  const keys = layers.map((layer) => {
    const request = customized && !layer.hidden ? getColorLayerRequest(layer, colors) : undefined;
    if (request) plan.set(request.key, request);
    return request?.key;
  });
  const signature = JSON.stringify([...plan.keys()].sort());
  const [batch, setBatch] = useState<Batch>(() => ({ signature, requests: [...plan.values()] }));
  if (batch.signature !== signature) setBatch({ signature, requests: [...plan.values()] });

  const cache = useRef(sharedCache ?? new Map<string, string>());
  const [rendered, setRendered] = useState<RenderedBatch>();
  useEffect(() => {
    if (batch.requests.length === 0) return;
    const sources = new Map<string, string>();
    let index = 0;
    let timer: ReturnType<typeof setTimeout>;
    function generateNext() {
      try {
        const request = batch.requests[index++];
        sources.set(request.key, getRenderedSource(cache.current, request));
        if (index < batch.requests.length) timer = setTimeout(generateNext, 0);
        else setRendered({ batch, sources, displayed: new Set() });
      } catch {
        setRendered({ batch, sources: new Map(), displayed: new Set(), failed: true });
      }
    }
    // The delay coalesces a burst of picker changes and yields between layer encodes.
    timer = setTimeout(generateNext, 16);
    return () => clearTimeout(timer);
  }, [batch]);

  const current = rendered?.batch === batch && signature === batch.signature ? rendered : undefined;
  const ready = !!current && !current.failed && current.displayed.size === batch.requests.length;
  const status: 'failed' | 'pending' | undefined = plan.size === 0 ? undefined : current?.failed ? 'failed' : ready ? undefined : 'pending';

  function mark(key: string, failed: boolean) {
    setRendered((previous) => {
      if (previous?.batch !== batch || previous.failed || previous.displayed.has(key) || !previous.sources.has(key)) {
        return previous;
      }
      if (failed) return { ...previous, failed: true };
      return { ...previous, displayed: new Set([...previous.displayed, key]) };
    });
  }

  return {
    keys,
    sources: current?.failed ? undefined : current?.sources,
    ready,
    status,
    batch,
    mark,
  };
}
