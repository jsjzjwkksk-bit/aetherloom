export type SpriteKey =
  | 'hero_starter'
  | 'hero_leather'
  | 'hero_iron'
  | 'hero_crystal'
  | 'hero_emberite'
  | 'deer'
  | 'fox'
  | 'sheep'
  | 'wolf'
  | 'crystal_beetle'
  | 'magma_hound'
  | 'portal_cavern'
  | 'portal_hell'
  | 'portal_aether'
  | 'food_berries'
  | 'food_bread'
  | 'food_meat'
  | 'food_stew';

const SPRITE_URLS: Record<SpriteKey, string> = {
  hero_starter: '/assets/sprites/hero_starter.png',
  hero_leather: '/assets/sprites/hero_leather.png',
  hero_iron: '/assets/sprites/hero_iron.png',
  hero_crystal: '/assets/sprites/hero_crystal.png',
  hero_emberite: '/assets/sprites/hero_emberite.png',
  deer: '/assets/sprites/deer.png',
  fox: '/assets/sprites/fox.png',
  sheep: '/assets/sprites/sheep.png',
  wolf: '/assets/sprites/wolf.png',
  crystal_beetle: '/assets/sprites/crystal_beetle.png',
  magma_hound: '/assets/sprites/magma_hound.png',
  portal_cavern: '/assets/sprites/portal_cavern.png',
  portal_hell: '/assets/sprites/portal_hell.png',
  portal_aether: '/assets/sprites/portal_aether.png',
  food_berries: '/assets/sprites/food_berries.png',
  food_bread: '/assets/sprites/food_bread.png',
  food_meat: '/assets/sprites/food_meat.png',
  food_stew: '/assets/sprites/food_stew.png',
};

const cache = new Map<SpriteKey, HTMLImageElement>();

export function getSpriteUrl(key: SpriteKey): string {
  return SPRITE_URLS[key];
}

export function getSprite(key: SpriteKey): HTMLImageElement | null {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return null;
  let img = cache.get(key);
  if (!img) {
    img = new Image();
    img.src = SPRITE_URLS[key];
    cache.set(key, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function getHeroSpriteKey(armorDefense: number): SpriteKey {
  if (armorDefense >= 12) return 'hero_emberite';
  if (armorDefense >= 9) return 'hero_crystal';
  if (armorDefense >= 5) return 'hero_iron';
  if (armorDefense >= 1) return 'hero_leather';
  return 'hero_starter';
}

export function getFoodSpriteKey(itemId: string): SpriteKey | null {
  switch (itemId) {
    case 'berries':
      return 'food_berries';
    case 'oasis_bread':
      return 'food_bread';
    case 'cooked_meat':
    case 'raw_meat':
      return 'food_meat';
    case 'mushroom_stew':
      return 'food_stew';
    case 'cavern_portal':
      return 'portal_cavern';
    case 'hell_portal':
      return 'portal_hell';
    case 'aether_portal':
      return 'portal_aether';
    default:
      return null;
  }
}
