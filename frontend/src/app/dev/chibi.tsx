import { Redirect } from 'expo-router';
import { useSyncExternalStore } from 'react';

import { ChibiPreviewScreen } from '@/features/character/chibi-preview-screen';

const subscribe = () => () => {};

export default function ChibiPreviewRoute() {
  // Measure the viewport and render animated SVG layers after web hydration.
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  if (!__DEV__) return <Redirect href="/" />;
  return ready ? <ChibiPreviewScreen /> : null;
}
