import { useSyncExternalStore } from 'react';
import { Appearance } from 'react-native';

function subscribe(onStoreChange: () => void) {
  const subscription = Appearance.addChangeListener(onStoreChange);
  return () => subscription.remove();
}

export function useColorScheme() {
  // Use the server's default during hydration before reading the browser preference.
  return useSyncExternalStore(subscribe, Appearance.getColorScheme, () => 'light');
}
