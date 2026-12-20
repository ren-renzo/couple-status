import type { GarmentId, OutfitSelection } from './wardrobe-catalog';

export type ColorConfiguration = Readonly<{
  skin?: string;
  hair?: string;
  eyes?: string;
  garments: Readonly<Partial<Record<GarmentId, string>>>;
}>;

export const originalColors: ColorConfiguration = { garments: {} };

export const colorChannels = ['skin', 'hair', 'eyes', 'top', 'bottom', 'footwear'] as const;
export type ColorChannel = typeof colorChannels[number];
export type GarmentColorChannel = Extract<ColorChannel, keyof OutfitSelection>;

export function parseHexColor(input: string): string | undefined {
  const value = input.trim();
  return /^#?[\da-f]{6}$/i.test(value) ? `#${value.replace(/^#/, '').toUpperCase()}` : undefined;
}

export function isGarmentColor(channel: ColorChannel): channel is GarmentColorChannel {
  return channel === 'top' || channel === 'bottom' || channel === 'footwear';
}

export function getChannelColor(
  colors: ColorConfiguration, channel: ColorChannel, outfit: OutfitSelection,
) {
  return isGarmentColor(channel) ? colors.garments[outfit[channel]] : colors[channel];
}

export function setChannelColor(
  colors: ColorConfiguration, channel: ColorChannel, outfit: OutfitSelection, input: string | undefined,
): ColorConfiguration {
  const color = input === undefined ? undefined : parseHexColor(input);
  if (input !== undefined && color === undefined) return colors;
  if (color === getChannelColor(colors, channel, outfit)) return colors;
  if (isGarmentColor(channel)) {
    const id = outfit[channel];
    const garments = { ...colors.garments };
    if (color === undefined) delete garments[id];
    else garments[id] = color;
    return { ...colors, garments };
  }
  return { ...colors, [channel]: color };
}
