import { Redirect } from 'expo-router';
import { useSyncExternalStore } from 'react';

import { ArtworkPreviewScreen } from '@/features/character/artwork/artwork-preview-screen';

const subscribe = () => () => {};

export default function ChibiArtworkRoute() {
  // Measure the viewport and render SVG alignment guides after web hydration.
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  if (!__DEV__) return <Redirect href="/" />;
  return ready ? <ArtworkPreviewScreen /> : null;
}
