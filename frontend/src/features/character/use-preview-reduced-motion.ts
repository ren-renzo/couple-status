import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

export function usePreviewReducedMotion() {
  const initialPreference = useReducedMotion();
  const [reduced, setReduced] = useState(initialPreference);

  useEffect(() => {
    let current = true;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (current) setReduced(value);
    });
    return () => {
      current = false;
      subscription.remove();
    };
  }, []);

  return reduced;
}
