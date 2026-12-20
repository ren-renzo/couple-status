import { Image } from 'expo-image';
import { useEffect, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg from 'react-native-svg';

import { FigureArt, type Side } from './figure-art';
import { stageSize } from './model';
import type { Layer, ResolvedScene } from './scene';

type LayerProps = {
  layer: Layer;
  scene: ResolvedScene;
  size: number;
  clock: SharedValue<number>;
  side?: Side;
};

function AnimatedLayer({ layer, scene, size, clock, side }: LayerProps) {
  const name = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const { clip, rig } = scene;
  const scale = size / stageSize;
  const articulated = side !== undefined;
  const [pivotX, pivotY] = side === 'right' ? rig.rightShoulder : rig.leftShoulder;
  const headLayer = layer === 'face' || layer === 'hair-back' || layer === 'hair-front' || layer === 'eyewear';
  const stationary = layer === 'shadow' || layer === 'bottom' || layer === 'book';
  const style = useAnimatedStyle(() => {
    const wave = (1 - Math.cos(clock.value * Math.PI * 2)) / 2;
    const lift = stationary ? 0 : clip.torsoLift * wave;
    const swing = articulated ? clip.armSwing * wave * (side === 'right' ? -1 : 1) : 0;
    const readingNod = headLayer && clip.pose === 'studying' ? wave * 1.6 : 0;
    return { transform: [{ translateY: (readingNod - lift) * scale }, { rotate: `${swing}deg` }] };
  });

  return (
    <Animated.View
      testID={`chibi-layer-${layer}${side ? `-${side}` : ''}`}
      style={[
        StyleSheet.absoluteFill,
        articulated && { transformOrigin: [pivotX * scale, pivotY * scale, 0] },
        style,
      ]}>
      <Svg width={size} height={size} viewBox="0 0 256 256">
        <FigureArt scene={scene} layer={layer} side={side} id={`paint-${name}`} />
      </Svg>
    </Animated.View>
  );
}

const paperWash = require('@/assets/characters/prototype/paper-wash.png');

export function AvatarPreview({ scene, size, still }: { scene: ResolvedScene; size: number; still: boolean }) {
  const clock = useSharedValue(0);
  const { durationMs } = scene.clip;

  useEffect(() => {
    clock.value = 0;
    if (!still) {
      // The preview subscribes to live motion preferences; Reanimated's own snapshot is read at startup.
      clock.value = withRepeat(
        withTiming(1, { duration: durationMs, easing: Easing.linear, reduceMotion: ReduceMotion.Never }),
        -1, false, undefined, ReduceMotion.Never,
      );
    }
    return () => cancelAnimation(clock);
  }, [clock, durationMs, still]);

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${scene.appearance.body} base character in ${scene.clip.pose} pose`}
      testID="chibi-canvas"
      pointerEvents="none"
      style={{ width: size, height: size }}>
      <Image
        source={paperWash}
        contentFit="fill"
        style={{ position: 'absolute', width: size * 0.8, height: size * 0.2, left: size * 0.1, bottom: size * 0.035 }}
      />
      {scene.layers.flatMap((layer) => (
        layer === 'arms' || layer === 'hands'
          ? (['right', 'left'] as const).map((side) => (
            <AnimatedLayer key={`${layer}-${side}`} layer={layer} scene={scene} size={size} clock={clock} side={side} />
          ))
          : <AnimatedLayer key={layer} layer={layer} scene={scene} size={size} clock={clock} />
      ))}
    </View>
  );
}
