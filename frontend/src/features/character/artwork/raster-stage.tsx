import { Fragment, useLayoutEffect, type ReactNode } from 'react';
import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, Pattern, Rect } from 'react-native-svg';

import { useTheme } from '@/shared/theme';

import { stageSize } from '../model';
import {
  groundY, toLogical, type ArtworkAssembly, type HairRegistration,
} from './catalog';
import type { ColorConfiguration } from './color-config';
import { useColorArtwork } from './use-color-artwork';
import type { ComposedRasterLayer } from './wardrobe-catalog';

export type StageBackground = 'light' | 'dark' | 'checkerboard' | 'transparent';
export type StageColorStatus = 'ready' | 'pending' | 'failed';
export type StageLayer = ComposedRasterLayer & Readonly<{
  outfitAttempt?: number;
  pending?: boolean;
  hidden?: boolean;
  requiresHair?: boolean;
  imageKey?: string;
  onImageStatus?: (success: boolean) => void;
}>;

function AlignmentGuides({ size, background, assembly, hairRegistration }: {
  size: number; background: StageBackground; assembly: ArtworkAssembly; hairRegistration: HairRegistration;
}) {
  const { sourceLandmarks, bodyRegistration } = assembly;
  const color = background === 'dark' ? '#8cebf0' : '#006c70';
  const hairColor = background === 'dark' ? '#f6a3dd' : '#8d2569';
  const [pinX, pinY] = hairRegistration.headPin.map((pixel) => pixel / 2);
  const hairBoxes = [
    { bounds: hairRegistration.rearEnvelope, dash: '4 3' },
    { bounds: hairRegistration.frontEnvelope, dash: '1 2' },
    { bounds: hairRegistration.rightEyeClearance, dash: '2 2' },
    { bounds: hairRegistration.leftEyeClearance, dash: '2 2' },
  ];

  return (
    <View style={StyleSheet.absoluteFill} testID="artwork-guides">
      <Svg width={size} height={size} viewBox={`0 0 ${stageSize} ${stageSize}`}>
        <Line x1={stageSize / 2} y1={0} x2={stageSize / 2} y2={stageSize} stroke={color} strokeWidth={0.9} strokeDasharray="4 3" />
        <Line x1={16} y1={groundY} x2={stageSize - 16} y2={groundY} stroke={color} strokeWidth={1.15} />
        {hairBoxes.map(({ bounds, dash }) => {
          const [left, top, right, bottom] = bounds.map((pixel) => pixel / 2);
          return <Rect key={bounds.join('-')} x={left} y={top} width={right - left} height={bottom - top} rx={3} fill="none" stroke={hairColor} strokeWidth={0.85} strokeDasharray={dash} />;
        })}
        {Object.entries(sourceLandmarks).map(([id, source]) => {
          const [x, y] = toLogical(source, bodyRegistration);
          return <Circle key={id} cx={x} cy={y} r={2.25} fill={color} stroke="#fcf8ee" strokeWidth={0.7} />;
        })}
        <Line x1={pinX - 16} y1={pinY} x2={pinX + 16} y2={pinY} stroke={hairColor} strokeWidth={0.9} />
        {[hairRegistration.headPin, hairRegistration.rightTemple, hairRegistration.leftTemple].map(([x, y]) => (
          <Circle key={x} cx={x / 2} cy={y / 2} r={2.35} fill={hairColor} stroke="#fcf8ee" strokeWidth={0.7} />
        ))}
      </Svg>
    </View>
  );
}

export function RasterStage({
  size, background, layers, assembly, showGuides, hairReady, hairAttempt, hairOverrides,
  hairRegistration, colorConfiguration, onImageError, onImageLoad, onOutfitImageLoad,
  stageId = 'artwork-stage', poseLabel = 'standing', showColorStatus = true, onColorStatus, reportImagesOnDisplay = false, attachmentGuides, colorCache,
}: {
  size: number;
  background: StageBackground;
  layers: readonly StageLayer[];
  assembly: ArtworkAssembly;
  showGuides: boolean;
  hairReady: boolean;
  hairAttempt: number;
  hairOverrides: ReadonlySet<string>;
  hairRegistration: HairRegistration;
  colorConfiguration: ColorConfiguration;
  onImageError: (layer: string, attempt?: number) => void;
  onImageLoad: (layer: string, attempt?: number) => void;
  onOutfitImageLoad: (layer: string, attempt: number, failed: boolean) => void;
  stageId?: string;
  poseLabel?: 'standing' | 'seated';
  showColorStatus?: boolean;
  onColorStatus?: (status: StageColorStatus) => void;
  reportImagesOnDisplay?: boolean;
  attachmentGuides?: ReactNode;
  colorCache?: Map<string, string>;
}) {
  const { colors } = useTheme();
  const inspectedLayers = layers.map((layer) => {
    const isHair = layer.slot === 'hair-back' || layer.slot === 'hair-front';
    const hidden = !!(layer.pending || layer.hidden || (isHair && hairOverrides.has(layer.slot)) ||
      (!hairReady && (isHair || layer.requiresHair)));
    return { ...layer, hidden };
  });
  const recoloring = useColorArtwork(inspectedLayers, colorConfiguration, colorCache);
  useLayoutEffect(() => {
    onColorStatus?.(recoloring.status ?? 'ready');
  }, [onColorStatus, recoloring.status]);
  return (
    <>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${assembly.label} ${poseLabel} raster character layer preview`}
        testID={stageId}
        nativeID={`${stageId}-${background}`}
        pointerEvents="none"
        style={{
          width: size, height: size, overflow: 'hidden',
          backgroundColor: background === 'transparent' ? 'transparent' : background === 'dark' ? '#302932' : '#f7efe2',
        }}>
        {background === 'checkerboard' && (
          <View style={StyleSheet.absoluteFill}>
            <Svg width={size} height={size} viewBox={`0 0 ${stageSize} ${stageSize}`}>
              <Defs>
                <Pattern id="artwork-checkerboard" x={0} y={0} width={24} height={24} patternUnits="userSpaceOnUse">
                  <Rect width={24} height={24} fill="#f5f0e8" />
                  <Rect width={12} height={12} fill="#d7d1ca" />
                  <Rect x={12} y={12} width={12} height={12} fill="#d7d1ca" />
                </Pattern>
              </Defs>
              <Rect width={stageSize} height={stageSize} fill="url(#artwork-checkerboard)" />
            </Svg>
          </View>
        )}
        {inspectedLayers.map(({ loadId, asset, slot, offset, outfitAttempt, pending, hidden, imageKey, onImageStatus }, index) => {
          const isHair = slot === 'hair-back' || slot === 'hair-front';
          const attempt = isHair ? hairAttempt : undefined;
          const renderKey = imageKey ?? (outfitAttempt !== undefined ? `${loadId}-outfit-${outfitAttempt}`
            : isHair ? `${loadId}-${attempt}` : loadId);
          const colorKey = recoloring.keys[index];
          const uri = colorKey ? recoloring.sources?.get(colorKey) : undefined;
          const useColor = !hidden && !!uri && recoloring.ready;
          const imageStyle = [
            StyleSheet.absoluteFill,
            offset && { transform: [{ translateX: offset[0] * size / 512 }, { translateY: offset[1] * size / 512 }] },
          ];
          return (
            <Fragment key={renderKey}>
              <Image
                testID={`artwork-${pending ? 'pending' : 'layer'}-${loadId}`}
                style={[imageStyle, (hidden || useColor) && { opacity: 0 }]}
                source={asset}
                cachePolicy={colorCache ? 'memory-disk' : undefined}
                contentFit="contain"
                onDisplay={reportImagesOnDisplay ? () => onImageStatus?.(true) : undefined}
                onLoad={reportImagesOnDisplay ? undefined : () => {
                  if (onImageStatus) onImageStatus(true);
                  else if (outfitAttempt === undefined) onImageLoad(loadId, attempt);
                  else onOutfitImageLoad(loadId, outfitAttempt, false);
                }}
                onError={() => {
                  if (onImageStatus) onImageStatus(false);
                  else if (outfitAttempt === undefined) onImageError(loadId, attempt);
                  else onOutfitImageLoad(loadId, outfitAttempt, true);
                }}
              />
              {colorKey && uri && (
                <Image
                  key={`${recoloring.batch.signature}:${colorKey}`}
                  testID={`artwork-color-layer-${loadId}`}
                  style={[imageStyle, !useColor && { opacity: 0 }]}
                  source={{ uri }}
                  cachePolicy={colorCache ? 'memory' : 'none'}
                  contentFit="contain"
                  onDisplay={() => recoloring.mark(colorKey, false)}
                  onError={() => recoloring.mark(colorKey, true)}
                />
              )}
            </Fragment>
          );
        })}
        {showGuides && <AlignmentGuides size={size} background={background} assembly={assembly} hairRegistration={hairRegistration} />}
        {attachmentGuides}
      </View>
      {showColorStatus && recoloring.status && (
        <Text accessibilityLiveRegion="polite" testID="artwork-color-status" style={{ color: colors.textSecondary }}>
          {recoloring.status === 'pending' ? 'Applying colors…' : 'Colors could not load. Showing original colors.'}
        </Text>
      )}
    </>
  );
}
