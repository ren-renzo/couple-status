import { useState } from 'react';

import { accessoryCatalog, accessorySlots, resolveAccessory, type AccessorySelection, type AccessorySlot } from './accessory-catalog';
import type { StageLayer } from './raster-stage';

type LoadStatus = 'loaded' | 'failed';
type SlotLoad = Readonly<{
  signature: string;
  attempt: number;
  statuses: Readonly<Partial<Record<string, LoadStatus>>>;
}>;

function startLoad(signature: string, attempt = 0): SlotLoad {
  return { signature, attempt, statuses: {} };
}

export function useAccessoryArtwork(
  selection: AccessorySelection,
  context: Parameters<typeof resolveAccessory>[1],
  hidden: ReadonlySet<string>,
) {
  function resolveSlot(slot: AccessorySlot) {
    const id = selection[slot];
    const item = id === null ? undefined : accessoryCatalog[id];
    const result = item?.slot === slot ? resolveAccessory(item, context) : { layers: [] };
    return { item, ...result, signature: result.layers.map(({ loadId }) => loadId).join('|') };
  }

  const resolved = { eyewear: resolveSlot('eyewear'), 'hair-accessory': resolveSlot('hair-accessory') };
  const [loads, setLoads] = useState<Readonly<Record<AccessorySlot, SlotLoad>>>(() => ({
    eyewear: startLoad(resolved.eyewear.signature),
    'hair-accessory': startLoad(resolved['hair-accessory'].signature),
  }));

  // Update the affected slots before new image views mount. Other slots retain their load status.
  if (accessorySlots.some((slot) => resolved[slot].signature !== loads[slot].signature)) {
    const next = { ...loads };
    for (const slot of accessorySlots) {
      const { signature } = resolved[slot];
      if (signature !== loads[slot].signature) next[slot] = startLoad(signature, loads[slot].attempt + 1);
    }
    setLoads(next);
  }

  function retry(slot: AccessorySlot) {
    setLoads((current) => ({
      ...current, [slot]: startLoad(current[slot].signature, current[slot].attempt + 1),
    }));
  }

  const stageLayers: StageLayer[] = [];
  const diagnostics: { slot: AccessorySlot; text: string; retryLabel?: string }[] = [];

  for (const slot of accessorySlots) {
    const { item, layers, issue } = resolved[slot];
    if (!item) continue;
    const { attempt, statuses } = loads[slot];
    const ready = layers.every(({ loadId }) => statuses[loadId] === 'loaded');
    const failed = layers.some(({ loadId }) => statuses[loadId] === 'failed');
    if (issue) diagnostics.push({ slot, text: `${issue} Your selection is kept.` });
    else if (failed) diagnostics.push({ slot, text: `${item.label} failed to load.`, retryLabel: `Retry ${item.label}` });
    for (const layer of layers) {
      stageLayers.push({
        ...layer,
        imageKey: `${layer.loadId}-accessory-${attempt}`,
        pending: !ready,
        hidden: hidden.has(layer.id),
        requiresHair: item.requiresHair,
        onImageStatus: (success) => setLoads((current) => {
          const active = current[slot];
          if (active.attempt !== attempt || active.statuses[layer.loadId] !== undefined) return current;
          return {
            ...current,
            [slot]: { ...active, statuses: { ...active.statuses, [layer.loadId]: success ? 'loaded' : 'failed' } },
          };
        }),
      });
    }
  }

  return { stageLayers, diagnostics, retry };
}
