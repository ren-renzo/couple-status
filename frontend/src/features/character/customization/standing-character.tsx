import { memo, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { accessoryCatalog, accessorySlots, resolveAccessory } from '../artwork/accessory-catalog';
import { RasterStage, type StageColorStatus } from '../artwork/raster-stage';
import { resolveWardrobeArtwork } from '../artwork/wardrobe-resolver';
import { assemblies, type CharacterConfig } from './character-config';

const visible = new Set<string>();
const ignoreLoad = () => {};

type Request = { id: number; character: CharacterConfig };
type PreviewState = {
  requested: Request;
  shown?: Request;
  status: 'pending' | 'ready' | 'failed';
  retry: number;
};

export const StandingCharacter = memo(StandingAssembly);

export function AtomicStandingCharacter({ character, size, retry, onFailure }: {
  character: CharacterConfig; size: number; retry: number; onFailure: (failed: boolean) => void;
}) {
  const [cache] = useState(() => new Map<string, string>());
  const [state, setState] = useState<PreviewState>(() => ({
    requested: { id: 0, character }, status: 'pending', retry,
  }));
  if (state.requested.character !== character || state.retry !== retry) {
    setState({ ...state, requested: { id: state.requested.id + 1, character }, status: 'pending', retry });
  }

  function finish(id: number, ready: boolean) {
    setState((current) => {
      if (current.requested.id !== id || current.status !== 'pending') return current;
      return ready
        ? { ...current, shown: current.requested, status: 'ready' }
        : { ...current, status: 'failed' };
    });
  }

  const failed = state.status === 'failed';
  useEffect(() => { onFailure(failed); }, [failed, onFailure]);

  // Promote the mounted candidate itself. Remounting it would restart native image loading.
  const frames = [
    ...(state.shown ? [state.shown] : []),
    ...(state.status === 'pending' ? [state.requested] : []),
  ];
  return (
    <View style={{ width: size, height: size }} pointerEvents="none">
      {frames.map((frame) => {
        const shown = frame === state.shown;
        return (
          <View key={frame.id} accessibilityElementsHidden={!shown} importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}
            aria-hidden={!shown} style={[StyleSheet.absoluteFill, !shown && styles.staged]}>
            <StandingAssembly character={frame.character} size={size} colorCache={cache}
              stageId={shown ? 'character-preview' : 'character-preview-pending'}
              onPrepared={shown ? undefined : (ready) => finish(frame.id, ready)} />
          </View>
        );
      })}
    </View>
  );
}

function StandingAssembly({ character, size, stageId = 'character-thumbnail', onPrepared, colorCache }: {
  character: CharacterConfig; size: number; stageId?: string;
  onPrepared?: (ready: boolean) => void; colorCache?: Map<string, string>;
}) {
  const { body, colors } = character;
  const assembly = assemblies[body];
  const { layers, valid, hairRegistration } = useMemo(() => {
    const { hairstyle, outfit, accessories } = character;
    const wardrobe = resolveWardrobeArtwork(assembly, outfit, visible, false, hairstyle);
    const context = { body, hairstyle, outfit, pose: 'standing' } as const;
    const layers = [...wardrobe.layers, ...accessorySlots.flatMap((slot) => {
      const id = accessories[slot];
      return id ? resolveAccessory(accessoryCatalog[id], context).layers : [];
    })].sort((a, b) => a.order - b.order);
    return {
      layers,
      valid: layers.length > 0 && !wardrobe.incompatible && wardrobe.missingHair.length === 0 && wardrobe.diagnostics.length === 0,
      hairRegistration: wardrobe.hairstyle?.placement ?? assembly.hairRegistration,
    };
  }, [assembly, body, character]);
  const [loaded, setLoaded] = useState<ReadonlySet<string>>(() => new Set());
  const [failed, setFailed] = useState(false);
  const [colorStatus, setColorStatus] = useState<StageColorStatus>('pending');

  useLayoutEffect(() => {
    if (!valid || failed || colorStatus === 'failed') onPrepared?.(false);
    else if (colorStatus === 'ready' && layers.every(({ loadId }) => loaded.has(loadId))) onPrepared?.(true);
  }, [colorStatus, failed, layers, loaded, onPrepared, valid]);

  function imageStatus(loadId: string, success: boolean) {
    if (!success) setFailed(true);
    else setLoaded((current) => current.has(loadId) ? current : new Set([...current, loadId]));
  }

  return (
    <RasterStage size={size} background="transparent"
      layers={onPrepared ? layers.map((layer) => ({ ...layer, onImageStatus: (success: boolean) => imageStatus(layer.loadId, success) })) : layers}
      assembly={assembly} showGuides={false} hairReady hairAttempt={0} hairOverrides={visible}
      hairRegistration={hairRegistration} colorConfiguration={colors} onImageError={ignoreLoad}
      onImageLoad={ignoreLoad} onOutfitImageLoad={ignoreLoad} showColorStatus={false}
      reportImagesOnDisplay={!!onPrepared} onColorStatus={onPrepared ? setColorStatus : undefined}
      colorCache={colorCache} stageId={stageId} />
  );
}

const styles = StyleSheet.create({ staged: { opacity: 0 } });
