import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Backpack,
  CloudSun,
  Compass,
  Crown,
  Eraser,
  FlaskConical,
  Globe,
  Hammer,
  Map as MapIcon,
  Paintbrush,
  Pause,
  Pipette,
  Save,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { localizeWorldName, pickText, UI_STRINGS, type Language } from '../../i18n/translations';
import { ALL_TERRAIN_TYPES, getElementDef, TERRAIN_COLORS } from '../../sandbox/elements';
import { DIMENSION_META, getItemDef, HOTBAR_SIZE } from '../../sandbox/survivalData';
import type {
  BiomeType,
  DimensionId,
  ElementDef,
  SandboxHudSnapshot,
  SandboxToolMode,
  SculptStampId,
  TerrainType,
} from '../../sandbox/types';
import { PixelArmorShield, PixelHeart, PixelHunger, PixelItemIcon } from './PixelIcons';

interface SandboxHudProps {
  hud: SandboxHudSnapshot;
  discoveredIds: string[];
  customElements: Record<string, ElementDef>;
  showMinimap: boolean;
  inventoryOpen: boolean;
  goalsOpen: boolean;
  crucibleOpen: boolean;
  coopOpen: boolean;
  envOpen: boolean;
  onSelectHotbarSlot: (index: number) => void;
  onEatFood: () => void;
  onTravelDimension: (dim: DimensionId) => void;
  onSelectTool: (tool: SandboxToolMode) => void;
  onSelectBrushSize: (size: 1 | 2 | 3) => void;
  onSelectTerrain: (terrain: TerrainType) => void;
  onSelectElement: (id: string) => void;
  onSelectStamp: (stamp: SculptStampId) => void;
  onToggleInventory: () => void;
  onToggleGoals: () => void;
  onToggleCrucible: () => void;
  onToggleCoop: () => void;
  onToggleEnv: () => void;
  onToggleMinimap: () => void;
  onOpenWorldHub: () => void;
  onSaveWorld: () => void;
  onToggleLanguage: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onMinimapCanvasReady: (canvas: HTMLCanvasElement | null) => void;
  onMinimapTeleport: (nx: number, ny: number) => void;
}

const BIOME_LABEL: Record<BiomeType, { en: string; ar: string }> = {
  meadow: UI_STRINGS.biomeMeadow,
  desert: UI_STRINGS.biomeDesert,
  forest: UI_STRINGS.biomeForest,
  crystal: UI_STRINGS.biomeCrystal,
  frost: UI_STRINGS.biomeFrost,
  ember: UI_STRINGS.biomeEmber,
  cavern: UI_STRINGS.biomeCavern,
  hell: UI_STRINGS.biomeHell,
  aether: UI_STRINGS.biomeAether,
};

const TERRAIN_LABEL: Record<TerrainType, { en: string; ar: string }> = {
  grass: UI_STRINGS.terrainGrass,
  meadow: UI_STRINGS.terrainMeadow,
  forest: UI_STRINGS.terrainForest,
  sand: UI_STRINGS.terrainSand,
  shallow_water: UI_STRINGS.terrainShallowWater,
  deep_water: UI_STRINGS.terrainDeepWater,
  snow: UI_STRINGS.terrainSnow,
  stone: UI_STRINGS.terrainStone,
  obsidian: UI_STRINGS.terrainObsidian,
  lava: UI_STRINGS.terrainLava,
  crystal_floor: UI_STRINGS.terrainCrystalFloor,
  path: UI_STRINGS.terrainPath,
  farm: UI_STRINGS.terrainFarm,
  bridge: UI_STRINGS.terrainBridge,
  cavern_floor: UI_STRINGS.terrainCavernFloor,
  hell_ash: UI_STRINGS.terrainHellAsh,
  aether_cloud: UI_STRINGS.terrainAetherCloud,
};

const STAMPS: Array<{ id: SculptStampId; label: { en: string; ar: string } }> = [
  { id: 'forest', label: UI_STRINGS.stampForest },
  { id: 'river', label: UI_STRINGS.stampRiver },
  { id: 'oasis', label: UI_STRINGS.stampOasis },
  { id: 'ruins', label: UI_STRINGS.stampRuins },
  { id: 'meadow', label: UI_STRINGS.stampMeadow },
  { id: 'crystal', label: UI_STRINGS.stampCrystal },
];

const DIMENSIONS: DimensionId[] = ['overworld', 'cavern', 'hell', 'aether'];

export const SandboxHud: React.FC<SandboxHudProps> = ({
  hud,
  discoveredIds,
  customElements,
  showMinimap,
  inventoryOpen,
  goalsOpen,
  crucibleOpen,
  coopOpen,
  envOpen,
  onSelectHotbarSlot,
  onEatFood,
  onTravelDimension,
  onSelectTool,
  onSelectBrushSize,
  onSelectTerrain,
  onSelectElement,
  onSelectStamp,
  onToggleInventory,
  onToggleGoals,
  onToggleCrucible,
  onToggleCoop,
  onToggleEnv,
  onToggleMinimap,
  onOpenWorldHub,
  onSaveWorld,
  onToggleLanguage,
  onToggleMute,
  onTogglePause,
  onMinimapCanvasReady,
  onMinimapTeleport,
}) => {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const lang: Language = hud.lang;
  const t = (entry: { en: string; ar: string }) => pickText(entry, lang);
  const isSurvival = hud.mode === 'survival';
  const dimMeta = DIMENSION_META[hud.dimension];

  useEffect(() => {
    if (showMinimap && minimapRef.current) {
      onMinimapCanvasReady(minimapRef.current);
      return () => onMinimapCanvasReady(null);
    }
    onMinimapCanvasReady(null);
    return undefined;
  }, [showMinimap, onMinimapCanvasReady]);

  const placeableElements = discoveredIds
    .map((id) => getElementDef(id, customElements))
    .filter((d): d is ElementDef => Boolean(d));

  const tools: Array<{
    id: SandboxToolMode;
    keyNum: string;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'explore', keyNum: '1', label: t(UI_STRINGS.toolExplore), icon: <Compass className="w-4 h-4" /> },
    { id: 'terrain', keyNum: '2', label: t(UI_STRINGS.toolTerrain), icon: <Paintbrush className="w-4 h-4" /> },
    { id: 'place', keyNum: '3', label: t(UI_STRINGS.toolPlace), icon: <Hammer className="w-4 h-4" /> },
    { id: 'stamp', keyNum: '4', label: t(UI_STRINGS.toolStamp), icon: <Sparkles className="w-4 h-4" /> },
    { id: 'erase', keyNum: '5', label: t(UI_STRINGS.toolErase), icon: <Eraser className="w-4 h-4" /> },
    { id: 'pick', keyNum: '6', label: t(UI_STRINGS.toolPick), icon: <Pipette className="w-4 h-4" /> },
  ];

  const handleMinimapClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    onMinimapTeleport(nx, ny);
  };

  const heldSlot = hud.inventory[hud.hotbarIndex];
  const heldDef = heldSlot ? getItemDef(heldSlot.itemId) : undefined;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-4">
      {/* TOP PERIMETER BAR */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Start: World Identity, Mode, Dimension & Room Metadata */}
        <div className="pointer-events-auto px-3.5 py-2 pixel-panel max-w-[52vw] sm:max-w-md">
          <div className="flex items-center gap-2 text-sm font-bold text-[#FBF6EA] truncate">
            <span className="truncate font-display">{localizeWorldName(hud.worldName, lang)}</span>
            <span aria-hidden="true" className="text-[#D4A455]/60">·</span>
            <span
              className="text-xs font-extrabold whitespace-nowrap"
              style={{ color: dimMeta.accent }}
            >
              {pickText(dimMeta.name, lang)}
            </span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#CFC7B6]">
            <span className="font-bold text-[#FDE68A]">
              {isSurvival ? t(UI_STRINGS.modeSurvival) : t(UI_STRINGS.modeCreative)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{t(BIOME_LABEL[hud.biome])}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num text-[#CCFBF1]">
              {lang === 'ar' ? `غرفة ${hud.roomCode}` : hud.roomCode} ({hud.remotePlayers.length + 1})
            </span>
          </div>
        </div>

        {/* Top-End: Primary Actions & Utilities */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
          {isSurvival && (
            <button
              type="button"
              data-testid="open-inventory-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleInventory();
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-extrabold pixel-btn cursor-pointer whitespace-nowrap shrink-0 ${
                inventoryOpen
                  ? 'bg-[#D48A2B] text-[#121614]'
                  : 'bg-[#1A221E] hover:bg-[#242F2A] text-[#FDE68A]'
              }`}
            >
              <Backpack className="w-4 h-4" aria-hidden="true" />
              <span>{t(UI_STRINGS.inventoryShort)}</span>
              <span className="text-[10px] font-mono-num opacity-75">I</span>
            </button>
          )}

          <button
            type="button"
            data-testid="open-goals-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleGoals();
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-extrabold pixel-btn cursor-pointer whitespace-nowrap shrink-0 ${
              goalsOpen
                ? 'bg-[#D48A2B] text-[#121614]'
                : 'bg-[#1A221E] hover:bg-[#242F2A] text-[#F5EFE2]'
            }`}
          >
            <Crown className="w-4 h-4 text-[#FDE047]" aria-hidden="true" />
            <span className="hidden md:inline">{t(UI_STRINGS.goalsShort)}</span>
            <span className="font-mono-num text-[11px]">
              {hud.completedGoalsCount}/{hud.totalGoalsCount}
            </span>
          </button>

          <button
            type="button"
            data-testid="open-crucible-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleCrucible();
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-extrabold pixel-btn cursor-pointer whitespace-nowrap shrink-0 ${
              crucibleOpen
                ? 'bg-[#D48A2B] text-[#121614]'
                : 'bg-[#1A221E] hover:bg-[#242F2A] text-[#FDE68A]'
            }`}
          >
            <FlaskConical className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">{t(UI_STRINGS.crucibleTitle)}</span>
          </button>

          <button
            type="button"
            data-testid="open-coop-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleCoop();
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-extrabold pixel-btn cursor-pointer whitespace-nowrap shrink-0 ${
              coopOpen
                ? 'bg-[#1A4D49] text-[#CCFBF1]'
                : 'bg-[#1A221E] hover:bg-[#242F2A] text-[#CCFBF1]'
            }`}
          >
            <Users className="w-4 h-4 text-[#2DD4BF]" aria-hidden="true" />
            <span className="hidden lg:inline">{t(UI_STRINGS.coopTitle)}</span>
            <span className="font-mono-num">{hud.remotePlayers.length + 1}</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleEnv();
            }}
            aria-label={t(UI_STRINGS.envTitle)}
            className={`p-2 pixel-btn cursor-pointer ${
              envOpen ? 'bg-[#2C2418] text-[#FDE68A]' : 'bg-[#1A221E] hover:bg-[#242F2A] text-[#D4A455]'
            }`}
          >
            <CloudSun className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenWorldHub();
            }}
            aria-label={t(UI_STRINGS.worldManager)}
            className="p-2 pixel-btn bg-[#1A221E] hover:bg-[#242F2A] text-[#D4A455] cursor-pointer"
          >
            <MapIcon className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onSaveWorld();
            }}
            aria-label={t(UI_STRINGS.saveWorld)}
            className="p-2 pixel-btn bg-[#1A221E] hover:bg-[#242F2A] text-[#34D399] cursor-pointer"
          >
            <Save className="w-4 h-4" />
          </button>

          <button
            type="button"
            data-testid="hud-lang-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleLanguage();
            }}
            aria-label={t(UI_STRINGS.languageToggle)}
            className="inline-flex items-center gap-1 px-2.5 py-2 pixel-btn bg-[#1A221E] hover:bg-[#242F2A] text-xs font-extrabold text-[#F5EFE2] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Globe className="w-3.5 h-3.5 text-[#D4A455]" aria-hidden="true" />
            <span>{lang === 'en' ? 'عربي' : 'EN'}</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={hud.muted ? t(UI_STRINGS.soundOff) : t(UI_STRINGS.soundOn)}
            className="p-2 pixel-btn bg-[#1A221E] hover:bg-[#242F2A] text-[#F5EFE2] cursor-pointer"
          >
            {hud.muted ? (
              <VolumeX className="w-4 h-4 text-[#F87171]" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#D4A455]" />
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePause();
            }}
            aria-label={t(UI_STRINGS.pause)}
            className="p-2 pixel-btn bg-[#1A221E] hover:bg-[#242F2A] text-[#F5EFE2] cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Boss Health Bar (Top-Center when near a Dimension Boss) */}
      {hud.activeBoss && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-20 pointer-events-none w-[min(420px,calc(100vw-2rem))]">
          <div className="px-3.5 py-2 pixel-panel-gold">
            <div className="flex items-center justify-between text-xs font-extrabold text-[#FBF6EA] mb-1">
              <span className="font-display tracking-wide text-[#FDE047]">
                {pickText(hud.activeBoss.name, lang)}
              </span>
              <span className="font-mono-num text-[#FCA5A5]">
                {hud.activeBoss.hp} / {hud.activeBoss.maxHp}
              </span>
            </div>
            <div className="w-full h-3 bg-[#101312] border-2 border-[#0A0D0B] overflow-hidden">
              <div
                className="h-full bg-[#DC2626] transition-all duration-150"
                style={{
                  width: `${Math.max(0, Math.min(100, (hud.activeBoss.hp / hud.activeBoss.maxHp) * 100))}%`,
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Live Toast Banner with smooth spring pop (offsets cleanly below Boss Bar when active!) */}
      <AnimatePresence>
        {hud.toast && (
          <motion.div
            key={hud.toast.id}
            initial={{ opacity: 0, y: -12, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className={`fixed left-1/2 -translate-x-1/2 z-30 pointer-events-none ${
              hud.activeBoss ? 'top-[148px]' : 'top-20'
            }`}
          >
            <div
              className="px-4 py-2 pixel-panel text-xs sm:text-sm font-extrabold text-[#FBF6EA] whitespace-nowrap"
              style={{ borderColor: hud.toast.accent }}
            >
              {hud.toast.text}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* BOTTOM PERIMETER: Survival Hotbar+Vitals OR Creative Worldbuilder Dock + Minimap */}
      <div className="flex items-end justify-between gap-3">
        <div className="hidden lg:block w-36 shrink-0" />

        {isSurvival ? (
          /* === SURVIVAL VITALS + 9-SLOT PIXEL HOTBAR === */
          <div className="mx-auto flex flex-col items-center gap-1.5 max-w-full">
            {/* Active Item Name + Quick Eat / Station Hint */}
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#FBF6EA] hud-text-shadow">
              <span>{heldDef ? pickText(heldDef.name, lang) : ''}</span>
              {heldDef?.category === 'food' && (
                <button
                  type="button"
                  onClick={onEatFood}
                  className="pointer-events-auto px-2 py-0.5 pixel-btn bg-[#22C55E] text-[#0B0F0D] text-[11px] font-extrabold cursor-pointer"
                >
                  {t(UI_STRINGS.eatAction)}
                </button>
              )}
            </div>

            {/* Pixel Vitals Strip (Hearts · Armor · Level · Hunger) */}
            <div
              data-testid="survival-vitals"
              className="pointer-events-auto w-full max-w-[492px] px-2.5 py-1.5 pixel-panel flex flex-wrap items-center justify-between gap-2"
            >
              {/* 10 Hearts (20 HP) */}
              <div className="flex items-center gap-0.5" aria-label={`${t(UI_STRINGS.healthLabel)} ${hud.hp}/${hud.maxHp}`}>
                {Array.from({ length: 10 }).map((_, i) => {
                  const fullVal = (i + 1) * 2;
                  const state =
                    hud.hp >= fullVal ? 'full' : hud.hp === fullVal - 1 ? 'half' : 'empty';
                  return <PixelHeart key={i} state={state} className="w-3.5 h-3.5 sm:w-4 sm:h-4" />;
                })}
              </div>

              {/* Armor & Level */}
              <div className="flex items-center gap-2.5 text-[11px] font-mono-num font-bold">
                <span className="inline-flex items-center gap-1 text-[#CBD5E1]">
                  <PixelArmorShield filled={hud.armorDefense > 0} className="w-3.5 h-3.5" />
                  {hud.armorDefense}
                </span>
                <span className="text-[#FDE047]">
                  {t(UI_STRINGS.levelLabel)} {hud.level}
                </span>
              </div>

              {/* 10 Hunger Pips (20 Food) */}
              <div className="flex items-center gap-0.5" aria-label={`${t(UI_STRINGS.hungerLabel)} ${hud.hunger}/${hud.maxHunger}`}>
                {Array.from({ length: 10 }).map((_, i) => {
                  const fullVal = (i + 1) * 2;
                  const state =
                    hud.hunger >= fullVal ? 'full' : hud.hunger === fullVal - 1 ? 'half' : 'empty';
                  return <PixelHunger key={i} state={state} className="w-3.5 h-3.5 sm:w-4 sm:h-4" />;
                })}
              </div>
            </div>

            {/* 9-Slot Pixel Hotbar */}
            <div
              role="toolbar"
              aria-label={t(UI_STRINGS.hotbarLabel)}
              data-testid="survival-hotbar"
              className="pointer-events-auto p-1.5 pixel-panel-gold grid grid-cols-9 gap-1.5"
            >
              {hud.inventory.slice(0, HOTBAR_SIZE).map((slot, idx) => {
                const def = slot ? getItemDef(slot.itemId) : undefined;
                const active = idx === hud.hotbarIndex;
                const durPct =
                  slot && slot.durability !== undefined && def?.maxDurability
                    ? Math.max(0, Math.min(100, (slot.durability / def.maxDurability) * 100))
                    : null;
                return (
                  <button
                    key={idx}
                    type="button"
                    data-hotbar-slot={idx}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectHotbarSlot(idx);
                    }}
                    title={def ? pickText(def.name, lang) : undefined}
                    className={`relative w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center cursor-pointer ${
                      active ? 'pixel-slot-active' : 'pixel-slot hover:border-[#D4A455]'
                    }`}
                  >
                    <span className="absolute top-0.5 start-1 text-[9px] font-mono-num text-[#9A9080]">
                      {idx + 1}
                    </span>
                    {slot && <PixelItemIcon itemId={slot.itemId} className="w-7 h-7 sm:w-8 sm:h-8" />}
                    {slot && slot.count > 1 && (
                      <span className="absolute bottom-0.5 end-1 text-[10px] font-extrabold font-mono-num text-[#FBF6EA] hud-text-shadow">
                        {slot.count}
                      </span>
                    )}
                    {durPct !== null && durPct < 100 && (
                      <div className="absolute bottom-0.5 inset-x-1.5 h-1 bg-[#0A0D0B]">
                        <div
                          className="h-full"
                          style={{
                            width: `${durPct}%`,
                            backgroundColor: durPct > 35 ? '#4ADE80' : '#EF4444',
                          }}
                        />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          /* === CREATIVE WORLDBUILDER DOCK + DIMENSION SWITCHER === */
          <div className="mx-auto flex flex-col items-center gap-2 max-w-full">
            {/* Dimension Quick Switcher in Creative Mode */}
            <div className="pointer-events-auto flex items-center gap-1 p-1 pixel-panel">
              {DIMENSIONS.map((dimId) => {
                const meta = DIMENSION_META[dimId];
                const active = hud.dimension === dimId;
                return (
                  <button
                    key={dimId}
                    type="button"
                    data-creative-dim={dimId}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onTravelDimension(dimId);
                    }}
                    className={`px-2.5 py-1 text-[11px] font-extrabold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#D48A2B] text-[#121614]'
                        : 'text-[#DDD5C4] hover:bg-[#232D28]'
                    }`}
                  >
                    {pickText(meta.name, lang)}
                  </button>
                );
              })}
            </div>

            {hud.tool === 'terrain' && (
              <div className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-2 pixel-panel max-w-[92vw] overflow-x-auto sandbox-scroll">
                <div className="flex items-center gap-1 pe-2 border-e border-[#D4A455]/25 shrink-0">
                  {([1, 2, 3] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => onSelectBrushSize(sz)}
                      className={`px-2 py-1 text-[11px] font-mono-num font-bold cursor-pointer ${
                        hud.brushSize === sz
                          ? 'bg-[#D48A2B] text-[#121614]'
                          : 'bg-[#1F2723] text-[#D8D0C0] hover:text-white'
                      }`}
                    >
                      {sz}x{sz}
                    </button>
                  ))}
                </div>
                {ALL_TERRAIN_TYPES.map((ter) => {
                  const active = hud.selectedTerrain === ter;
                  const sw = TERRAIN_COLORS[ter]?.fill ?? '#6EA85C';
                  return (
                    <button
                      key={ter}
                      type="button"
                      onClick={() => onSelectTerrain(ter)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold border-2 cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#2A241A] border-[#FDE047] text-[#FDE047]'
                          : 'bg-[#1B221F] border-transparent text-[#DDD5C4] hover:border-[#D4A455]/45'
                      }`}
                    >
                      <span
                        className="w-3 h-3 border border-black/40 shrink-0"
                        style={{ backgroundColor: sw }}
                      />
                      <span>{t(TERRAIN_LABEL[ter])}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {hud.tool === 'place' && (
              <div className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-2 pixel-panel max-w-[92vw] overflow-x-auto sandbox-scroll">
                {placeableElements.map((el) => {
                  const active = hud.selectedElementId === el.id;
                  return (
                    <button
                      key={el.id}
                      type="button"
                      onClick={() => onSelectElement(el.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold border-2 cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#2A241A] border-[#FDE047] text-[#FDE047]'
                          : 'bg-[#1B221F] border-transparent text-[#DDD5C4] hover:border-[#D4A455]/45'
                      }`}
                    >
                      <span
                        className="w-3 h-3 border border-black/40 shrink-0"
                        style={{ backgroundColor: el.color }}
                      />
                      <span>{pickText(el.name, lang)}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {hud.tool === 'stamp' && (
              <div className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-2 pixel-panel max-w-[92vw] overflow-x-auto sandbox-scroll">
                {STAMPS.map((st) => {
                  const active = hud.selectedStamp === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => onSelectStamp(st.id)}
                      className={`px-3 py-1.5 text-xs font-bold border-2 cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#1A4D49] border-[#2DD4BF] text-[#CCFBF1]'
                          : 'bg-[#1B221F] border-transparent text-[#DDD5C4] hover:border-[#D4A455]/45'
                      }`}
                    >
                      {t(st.label)}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Primary 6-Tool Dock */}
            <div
              role="toolbar"
              aria-label={lang === 'ar' ? 'أدوات البناء' : 'Worldbuilder tools'}
              data-testid="creative-toolbar"
              className="pointer-events-auto flex items-center gap-1 p-1.5 pixel-panel-gold"
            >
              {tools.map((tool) => {
                const active = hud.tool === tool.id;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    data-tool={tool.id}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectTool(tool.id);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#D48A2B] text-[#121614]'
                        : 'text-[#DDD5C4] hover:bg-[#232D28] hover:text-white'
                    }`}
                  >
                    {tool.icon}
                    <span className="hidden sm:inline">{tool.label}</span>
                    <span
                      className={`text-[10px] font-mono-num ${
                        active ? 'text-[#121614]/75' : 'text-[#A69C8A]'
                      }`}
                    >
                      {tool.keyNum}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Bottom-End: Circular Brass Compass World Minimap */}
        <div className="pointer-events-auto hidden md:flex flex-col items-end gap-1 shrink-0">
          {showMinimap ? (
            <div className="relative p-1.5 rounded-full bg-gradient-to-b from-[#2A2216] to-[#121714] border-2 border-[#C89444] shadow-[0_8px_24px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(254,240,138,0.3)]">
              <span
                aria-hidden="true"
                className="absolute -top-2 left-1/2 -translate-x-1/2 px-1.5 py-0.2 rounded-full bg-[#161C19] border border-[#C89444] text-[9px] font-extrabold text-[#FDE68A] leading-tight"
              >
                {lang === 'ar' ? 'ش' : 'N'}
              </span>
              <canvas
                ref={minimapRef}
                width={136}
                height={136}
                onClick={handleMinimapClick}
                title={lang === 'ar' ? 'انقر للانتقال السريع' : 'Click to travel anywhere'}
                className="block w-[132px] h-[132px] rounded-full cursor-pointer"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={onToggleMinimap}
              className="px-2.5 py-1.5 pixel-btn bg-[#161C19] text-xs font-extrabold text-[#F5EFE2] cursor-pointer"
            >
              M
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
