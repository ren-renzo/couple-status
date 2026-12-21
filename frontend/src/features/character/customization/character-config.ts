import { approvedAccessories, type AccessorySelection } from '../artwork/accessory-catalog';
import { maleAssembly, type ArtworkAssembly, type HairstyleId } from '../artwork/catalog';
import { originalColors, type ColorConfiguration } from '../artwork/color-config';
import { femaleAssembly } from '../artwork/female-assembly';
import { approvedOutfits, type OutfitSelection } from '../artwork/wardrobe-catalog';

export type CharacterBody = ArtworkAssembly['id'];
export const defaultBody: CharacterBody = 'female';
export const assemblies = { male: maleAssembly, female: femaleAssembly };

export type CharacterConfig = Readonly<{
  schemaVersion: 1;
  body: CharacterBody;
  hairstyle: HairstyleId;
  outfit: OutfitSelection;
  accessories: AccessorySelection;
  colors: ColorConfiguration;
}>;

export function defaultCharacter(body: CharacterBody): CharacterConfig {
  return {
    schemaVersion: 1,
    body,
    hairstyle: assemblies[body].defaultHairstyleId,
    outfit: approvedOutfits[body],
    accessories: approvedAccessories[body],
    colors: originalColors,
  };
}
