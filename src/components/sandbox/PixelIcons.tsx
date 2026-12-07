import React from 'react';
import { getFoodSpriteKey, getSpriteUrl } from '../../sandbox/spriteAtlas';
import { SURVIVAL_ITEMS } from '../../sandbox/survivalData';

export const PixelHeart: React.FC<{ state: 'full' | 'half' | 'empty'; className?: string }> = ({
  state,
  className = 'w-4 h-4',
}) => (
  <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
    {/* Dark pixel outline */}
    <path
      d="M2 1h3v1h2V1h3v1h1v4h-1v1H9v1H8v1H7v1H5V9H4V8H3V7H2V6H1V2h1V1z"
      fill="#120A0A"
    />
    {/* Inner empty cavity */}
    <path d="M2 2h3v1h2V2h3v4H9v1H8v1H7v1H5V8H4V7H3V6H2V2z" fill="#3B1A1E" />
    {state === 'full' && (
      <>
        <path d="M2 2h3v1h2V2h3v4H9v1H8v1H7v1H5V8H4V7H3V6H2V2z" fill="#EF4444" />
        <rect x="3" y="3" width="2" height="1" fill="#FCA5A5" />
      </>
    )}
    {state === 'half' && (
      <>
        <path d="M2 2h3v1h1v6H5V8H4V7H3V6H2V2z" fill="#EF4444" />
        <rect x="3" y="3" width="2" height="1" fill="#FCA5A5" />
      </>
    )}
  </svg>
);

export const PixelHunger: React.FC<{ state: 'full' | 'half' | 'empty'; className?: string }> = ({
  state,
  className = 'w-4 h-4',
}) => (
  <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
    {/* Roast drumstick pixel outline */}
    <path d="M5 1h4v1h2v4h-1v1H9v1H6V7H5v1H4v2H2V9h1V7h1V5h1V1z" fill="#18100A" />
    <path d="M6 2h3v1h1v3H9v1H6V6H5V3h1V2z" fill={state === 'empty' ? '#3B281A' : '#D97706'} />
    {state === 'full' && <rect x="7" y="3" width="2" height="2" fill="#FDE68A" />}
    {state === 'half' && <rect x="6" y="3" width="2" height="3" fill="#F59E0B" />}
    <rect x="2" y="8" width="2" height="2" fill="#F5EFE2" />
  </svg>
);

export const PixelArmorShield: React.FC<{ filled?: boolean; className?: string }> = ({
  filled = true,
  className = 'w-4 h-4',
}) => (
  <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <path d="M2 1h8v5H9v2H8v1H7v1H5V9H4V8H3V6H2V1z" fill="#0F1418" />
    <path
      d="M3 2h6v4H8v2H7v1H5V8H4V6H3V2z"
      fill={filled ? '#94A3B8' : '#263038'}
    />
    {filled && <path d="M3 2h3v6H5V8H4V6H3V2z" fill="#E2E8F0" />}
  </svg>
);

export const PixelItemIcon: React.FC<{ itemId: string; className?: string }> = ({
  itemId,
  className = 'w-7 h-7',
}) => {
  const spriteKey = getFoodSpriteKey(itemId);
  if (spriteKey) {
    return (
      <img
        src={getSpriteUrl(spriteKey)}
        alt=""
        draggable={false}
        style={{ imageRendering: 'pixelated' }}
        className={`${className} object-contain`}
        aria-hidden="true"
      />
    );
  }

  const def = SURVIVAL_ITEMS[itemId];
  const color = def?.color ?? '#D4A455';
  const accent = def?.accentColor ?? '#FEF08A';

  // Pickaxes
  if (def?.toolKind === 'pickaxe') {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <rect x="3" y="11" width="2" height="2" fill="#6E4224" />
        <rect x="5" y="9" width="2" height="2" fill="#8C5832" />
        <rect x="7" y="7" width="2" height="2" fill="#6E4224" />
        <rect x="9" y="5" width="2" height="2" fill="#8C5832" />
        <path d="M4 2h7v1h2v2h1v5h-2V6h-1V5H8V4H4V2z" fill="#121518" />
        <path d="M5 3h6v1h1v1h1v4h-1V6h-1V5H9V4H5V3z" fill={color} />
        <rect x="9" y="4" width="2" height="1" fill={accent} />
      </svg>
    );
  }

  // Axes
  if (def?.toolKind === 'axe') {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <rect x="3" y="11" width="2" height="2" fill="#6E4224" />
        <rect x="5" y="9" width="2" height="2" fill="#8C5832" />
        <rect x="7" y="7" width="2" height="2" fill="#6E4224" />
        <path d="M7 2h5v2h2v4h-3v1H8V7H7V2z" fill="#121518" />
        <path d="M8 3h3v2h2v2h-2v1H8V3z" fill={color} />
        <rect x="10" y="4" width="2" height="2" fill={accent} />
      </svg>
    );
  }

  // Swords
  if (def?.toolKind === 'sword') {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <rect x="2" y="12" width="2" height="2" fill="#5A361E" />
        <rect x="4" y="10" width="2" height="2" fill="#D4A455" />
        <rect x="3" y="8" width="2" height="2" fill="#D4A455" />
        <rect x="6" y="11" width="2" height="2" fill="#D4A455" />
        <path d="M6 8h2V6h2V4h2V2h2v3h-2v2h-2v2H8v1H6V8z" fill={color} />
        <rect x="11" y="3" width="2" height="2" fill={accent} />
        <rect x="9" y="5" width="1" height="1" fill={accent} />
      </svg>
    );
  }

  // Bow
  if (def?.toolKind === 'bow') {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <path d="M4 2h3v1h2v2h1v6H9v2H7v1H4v-2h2v-1h1V5H6V4H4V2z" fill={color} />
        <rect x="4" y="4" width="1" height="8" fill="#E2E8F0" />
        <rect x="5" y="7" width="8" height="2" fill={accent} />
        <rect x="12" y="6" width="2" height="4" fill="#FDE047" />
      </svg>
    );
  }

  // Armor pieces
  if (def?.armorSlot === 'helmet') {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <path d="M3 4h10v8h-3V9H6v3H3V4z" fill={color} />
        <rect x="4" y="3" width="8" height="2" fill={accent} />
        <rect x="5" y="6" width="6" height="2" fill="#121518" />
      </svg>
    );
  }
  if (def?.armorSlot === 'chestplate') {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <path d="M2 3h4v2h4V3h4v5h-2v5H4V8H2V3z" fill={color} />
        <rect x="5" y="6" width="6" height="2" fill={accent} />
        <rect x="7" y="8" width="2" height="4" fill={accent} />
      </svg>
    );
  }
  if (def?.armorSlot === 'boots') {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <path d="M3 4h4v6h1v3H2v-3h1V4zM9 4h4v6h1v3H8v-3h1V4z" fill={color} />
        <rect x="3" y="4" width="4" height="2" fill={accent} />
        <rect x="9" y="4" width="4" height="2" fill={accent} />
      </svg>
    );
  }

  // Dimension Portals
  if (def?.category === 'portal') {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <rect x="2" y="2" width="12" height="12" fill="#1B1F24" />
        <rect x="3" y="3" width="10" height="11" fill={color} />
        <rect x="5" y="5" width="6" height="8" fill={accent} />
        <rect x="7" y="7" width="2" height="4" fill="#FFFFFF" />
      </svg>
    );
  }

  // Stations (Workbench / Furnace / Chest / Bed)
  if (itemId === 'workbench') {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <rect x="2" y="3" width="12" height="10" fill={color} />
        <rect x="3" y="4" width="10" height="4" fill={accent} />
        <rect x="5" y="4" width="1" height="4" fill="#6B3E22" />
        <rect x="10" y="4" width="1" height="4" fill="#6B3E22" />
        <rect x="3" y="9" width="3" height="3" fill="#6B3E22" />
        <rect x="10" y="9" width="3" height="3" fill="#6B3E22" />
      </svg>
    );
  }
  if (itemId === 'furnace') {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <rect x="2" y="2" width="12" height="12" fill={color} />
        <rect x="4" y="4" width="8" height="3" fill="#94A3B8" />
        <rect x="4" y="8" width="8" height="5" fill="#1C1917" />
        <rect x="5" y="10" width="6" height="3" fill="#EA580C" />
        <rect x="6" y="11" width="4" height="2" fill="#FDE047" />
      </svg>
    );
  }
  if (itemId === 'torch') {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <rect x="7" y="7" width="2" height="7" fill="#7A4C2B" />
        <rect x="6" y="4" width="4" height="4" fill="#F97316" />
        <rect x="7" y="3" width="2" height="3" fill="#FEF08A" />
      </svg>
    );
  }
  if (itemId === 'bed') {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <rect x="2" y="5" width="12" height="7" fill="#6E4224" />
        <rect x="3" y="6" width="3" height="5" fill={accent} />
        <rect x="6" y="6" width="7" height="5" fill={color} />
      </svg>
    );
  }

  // Food & Elixirs
  if (def?.category === 'food') {
    if (itemId === 'healing_elixir') {
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="6" y="2" width="4" height="2" fill="#D4A455" />
          <rect x="7" y="4" width="2" height="2" fill="#CBD5E1" />
          <path d="M4 6h8v7H4V6z" fill={color} />
          <rect x="5" y="7" width="2" height="3" fill={accent} />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <path d="M4 5h8v6H4V5z" fill={color} />
        <rect x="5" y="4" width="6" height="2" fill={color} />
        <rect x="5" y="6" width="3" height="2" fill={accent} />
      </svg>
    );
  }

  // Ingots
  if (itemId.endsWith('_ingot')) {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <path d="M2 7h12v5H2V7z" fill="#14181C" />
        <path d="M3 6h10v5H3V6z" fill={color} />
        <rect x="4" y="5" width="8" height="2" fill={accent} />
        <rect x="5" y="7" width="4" height="2" fill="#FFFFFF" opacity="0.5" />
      </svg>
    );
  }

  // Timber Log (cut bark cylinder with wood rings!)
  if (itemId === 'wood_log') {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <rect x="2" y="4" width="12" height="9" fill="#3B2110" />
        <rect x="3" y="5" width="7" height="7" fill="#7A4925" />
        <rect x="4" y="6" width="5" height="1" fill="#9E6338" />
        <rect x="4" y="9" width="5" height="1" fill="#5A3318" />
        <rect x="10" y="5" width="3" height="7" fill="#E3BA84" />
        <rect x="11" y="7" width="1" height="3" fill="#9E6338" />
      </svg>
    );
  }

  // Oak Planks (stacked shaped wood boards!)
  if (itemId === 'planks') {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <rect x="2" y="3" width="12" height="10" fill="#4A2B15" />
        <rect x="3" y="4" width="10" height="2" fill="#E5BC86" />
        <rect x="3" y="7" width="10" height="2" fill="#C9945C" />
        <rect x="3" y="10" width="10" height="2" fill="#B07943" />
        <rect x="8" y="4" width="1" height="2" fill="#6E4224" />
        <rect x="5" y="7" width="1" height="2" fill="#6E4224" />
        <rect x="10" y="10" width="1" height="2" fill="#6E4224" />
      </svg>
    );
  }

  // Wood Stick (diagonal wooden rod)
  if (itemId === 'stick') {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <rect x="3" y="11" width="2" height="2" fill="#5A3418" />
        <rect x="5" y="9" width="2" height="2" fill="#8C5832" />
        <rect x="7" y="7" width="2" height="2" fill="#B07943" />
        <rect x="9" y="5" width="2" height="2" fill="#8C5832" />
        <rect x="11" y="3" width="2" height="2" fill="#D6A46E" />
      </svg>
    );
  }

  // Plant Fiber (bound green meadow sheaf)
  if (itemId === 'fiber') {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <path d="M4 3h2v10H4V3zm3 1h2v9H7V4zm3-1h2v10h-2V3z" fill="#3F8F45" />
        <rect x="5" y="3" width="1" height="6" fill="#A7E696" />
        <rect x="10" y="3" width="1" height="6" fill="#A7E696" />
        <rect x="3" y="8" width="10" height="2" fill="#D4A455" />
      </svg>
    );
  }

  // Cobblestone / Stone Chunk
  if (itemId === 'stone_chunk') {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <path d="M4 4h8v2h2v5h-2v2H4v-2H2V6h2V4z" fill="#334155" />
        <path d="M5 5h6v1h2v4h-2v2H5v-2H3V6h2V5z" fill="#7E8790" />
        <rect x="5" y="5" width="4" height="2" fill="#CBD5E1" />
        <rect x="9" y="8" width="3" height="2" fill="#475569" />
      </svg>
    );
  }

  // Coal Chunk
  if (itemId === 'coal') {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <path d="M5 3h6v2h2v6h-2v2H5v-2H3V5h2V3z" fill="#0F1317" />
        <path d="M5 4h5v2h2v4h-2v2H6v-2H4V6h1V4z" fill="#2A2F33" />
        <rect x="5" y="5" width="3" height="2" fill="#64748B" />
      </svg>
    );
  }

  // Raw Ores (Iron / Gold / Emberite)
  if (itemId.endsWith('_ore')) {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <path d="M4 3h8v2h2v6h-2v2H4v-2H2V5h2V3z" fill="#272F38" />
        <path d="M5 4h6v1h2v5h-2v2H5v-2H3V5h2V4z" fill={color} />
        <rect x="5" y="5" width="3" height="2" fill={accent} />
        <rect x="9" y="7" width="3" height="3" fill={accent} />
        <rect x="5" y="9" width="2" height="2" fill={accent} />
        <rect x="6" y="5" width="1" height="1" fill="#FFFFFF" opacity="0.7" />
      </svg>
    );
  }

  // Crystals & Gems
  if (itemId === 'crystal_shard' || itemId === 'aetherium_gem') {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <path d="M7 2h2v2h2v3h1v3h-2v2H9v2H7v-2H6v-2H4V7h1V4h2V2z" fill="#1E1B4B" />
        <path d="M7 3h2v2h2v5H9v3H7v-3H5V5h2V3z" fill={color} />
        <path d="M7 4h2v5H7V4z" fill={accent} />
        <rect x="7" y="4" width="1" height="2" fill="#FFFFFF" />
      </svg>
    );
  }

  // Obsidian Block
  if (itemId === 'obsidian_block') {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <rect x="2" y="2" width="12" height="12" fill="#140E1C" />
        <rect x="3" y="3" width="10" height="10" fill="#2A2135" />
        <rect x="4" y="4" width="3" height="3" fill="#7C3AED" />
        <rect x="9" y="8" width="3" height="3" fill="#9D7AD2" />
        <rect x="5" y="10" width="2" height="1" fill="#C4B5FD" />
      </svg>
    );
  }

  // Walls (Timber Wall & Stone Wall)
  if (itemId === 'wood_wall' || itemId === 'stone_wall') {
    const isWood = itemId === 'wood_wall';
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <rect x="2" y="2" width="12" height="12" fill="#181512" />
        {isWood ? (
          <>
            <rect x="3" y="3" width="3" height="10" fill="#8C5832" />
            <rect x="7" y="3" width="2" height="10" fill="#A46A3E" />
            <rect x="10" y="3" width="3" height="10" fill="#7A4925" />
            <rect x="3" y="6" width="10" height="2" fill="#5A3318" />
            <rect x="3" y="3" width="10" height="1" fill="#D6A46E" />
          </>
        ) : (
          <>
            <rect x="3" y="3" width="10" height="10" fill="#7E8790" />
            <rect x="3" y="3" width="4" height="3" fill="#CBD5E1" />
            <rect x="9" y="3" width="4" height="3" fill="#CBD5E1" />
            <rect x="3" y="7" width="10" height="1" fill="#334155" />
            <rect x="3" y="10" width="10" height="1" fill="#334155" />
            <rect x="7" y="7" width="1" height="3" fill="#334155" />
          </>
        )}
      </svg>
    );
  }

  // Supply Chest
  if (itemId === 'chest') {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <rect x="2" y="3" width="12" height="10" fill="#2A180A" />
        <rect x="3" y="4" width="10" height="8" fill="#A16232" />
        <rect x="3" y="4" width="10" height="3" fill="#C9884B" />
        <rect x="3" y="7" width="10" height="1" fill="#334155" />
        <rect x="7" y="6" width="2" height="3" fill="#FACC15" />
      </svg>
    );
  }

  // Leather Hide
  if (itemId === 'leather') {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <path d="M4 3h8v2h2v6h-2v2H4v-2H2V5h2V3z" fill="#4A2510" />
        <path d="M5 4h6v2h2v4h-2v2H5v-2H3V6h2V4z" fill="#A65E33" />
        <rect x="5" y="5" width="4" height="2" fill="#D49566" />
      </svg>
    );
  }

  // Boss Trophies
  if (itemId.startsWith('boss_trophy')) {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <path d="M3 4h2v3h2V3h2v4h2V4h2v7H3V4z" fill={color} />
        <rect x="4" y="9" width="8" height="3" fill={accent} />
        <rect x="7" y="5" width="2" height="2" fill="#FFFFFF" />
      </svg>
    );
  }

  // Default crisp pixel block/gem/material
  return (
    <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
      <rect x="2" y="2" width="12" height="12" fill="#14181C" />
      <rect x="3" y="3" width="10" height="10" fill={color} />
      <rect x="4" y="4" width="8" height="3" fill={accent} />
      <rect x="5" y="9" width="3" height="2" fill={accent} opacity="0.7" />
    </svg>
  );
};
