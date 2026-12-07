import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Backpack, CheckCircle2, Flame, Hammer, Lock, Shield, Sparkles, X } from 'lucide-react';
import { pickText, UI_STRINGS, type Language } from '../../i18n/translations';
import { getHeroSpriteKey, getSpriteUrl } from '../../sandbox/spriteAtlas';
import {
  canCraftRecipe,
  computeArmorDefense,
  countItemInInventory,
  CRAFTING_RECIPES,
  getItemDef,
  HOTBAR_SIZE,
  isStationAvailable,
} from '../../sandbox/survivalData';
import type {
  ArmorSlotType,
  CraftingStation,
  EquipmentState,
  InventorySlot,
} from '../../sandbox/types';
import { PixelArmorShield, PixelItemIcon } from './PixelIcons';

interface InventoryCraftModalProps {
  open: boolean;
  initialStation?: CraftingStation;
  lang: Language;
  inventory: Array<InventorySlot | null>;
  equipment: EquipmentState;
  hotbarIndex: number;
  nearWorkbench: boolean;
  nearFurnace: boolean;
  onClose: () => void;
  onEquipOrUseSlot: (index: number) => void;
  onUnequipArmor: (slot: ArmorSlotType) => void;
  onCraftRecipe: (recipeId: string) => void;
}

function getArmorTierLabel(defense: number, lang: Language): string {
  if (defense >= 14) return lang === 'ar' ? 'درع الجمر الأسطوري' : 'Emberite Guard';
  if (defense >= 10) return lang === 'ar' ? 'درع البلّور' : 'Crystal Guard';
  if (defense >= 6) return lang === 'ar' ? 'درع الحديد' : 'Iron Vanguard';
  if (defense >= 1) return lang === 'ar' ? 'درع جلدي' : 'Leather Scout';
  return lang === 'ar' ? 'مغامر مبتدئ' : 'Starter Tunic';
}

export const InventoryCraftModal: React.FC<InventoryCraftModalProps> = ({
  open,
  initialStation = 'hand',
  lang,
  inventory,
  equipment,
  hotbarIndex,
  nearWorkbench,
  nearFurnace,
  onClose,
  onEquipOrUseSlot,
  onUnequipArmor,
  onCraftRecipe,
}) => {
  const [stationTab, setStationTab] = useState<CraftingStation>(initialStation);
  const [inspectedItemId, setInspectedItemId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setStationTab(initialStation);
    }
  }, [open, initialStation]);

  const t = (entry: { en: string; ar: string }) => pickText(entry, lang);

  // Sort craftable recipes first so players immediately see what they can build right now!
  const recipesForStation = useMemo(() => {
    const base = CRAFTING_RECIPES.filter((r) => r.station === stationTab);
    return [...base].sort((a, b) => {
      const ca = canCraftRecipe(inventory, a, nearWorkbench, nearFurnace) ? 1 : 0;
      const cb = canCraftRecipe(inventory, b, nearWorkbench, nearFurnace) ? 1 : 0;
      return cb - ca;
    });
  }, [stationTab, inventory, nearWorkbench, nearFurnace]);

  const totalDefense = computeArmorDefense(equipment);
  const activeSlot = inventory[hotbarIndex];
  const inspectedDef = getItemDef(inspectedItemId ?? activeSlot?.itemId ?? '');
  const stationReady = isStationAvailable(stationTab, nearWorkbench, nearFurnace);
  const heroSpriteUrl = getSpriteUrl(getHeroSpriteKey(totalDefense));

  const armorSlots: Array<{ key: ArmorSlotType; label: { en: string; ar: string } }> = [
    { key: 'helmet', label: UI_STRINGS.helmetSlot },
    { key: 'chestplate', label: UI_STRINGS.chestSlot },
    { key: 'boots', label: UI_STRINGS.bootsSlot },
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={t(UI_STRINGS.inventoryTitle)}
          data-testid="inventory-craft-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-black/70 backdrop-blur-[2px]"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 14 }}
            transition={{ type: 'spring', stiffness: 390, damping: 28 }}
            className="w-full max-w-4xl max-h-[88vh] flex flex-col pixel-panel-gold overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-[#C89444]/30 bg-[#121815] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-md bg-[#2A2114] border border-[#C89444]/60 flex items-center justify-center">
                  <Backpack className="w-4 h-4 text-[#FDE68A]" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-[#FBF6EA] leading-tight">
                    {t(UI_STRINGS.inventoryTitle)}
                  </h2>
                  <p className="text-[11px] text-[#BFB6A4]">{t(UI_STRINGS.equipHint)}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={t(UI_STRINGS.close)}
                className="p-2 pixel-btn bg-[#242C28] hover:bg-[#313D37] text-[#F5EFE2] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 2-Column Body */}
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-[1.08fr_1fr] overflow-y-auto lg:overflow-hidden">
              {/* LEFT COLUMN: Hero Paper-Doll Preview + Armor + Hotbar + Backpack */}
              <div className="p-4 border-b lg:border-b-0 lg:border-e border-[#2B3630] space-y-4 overflow-y-auto sandbox-scroll">
                {/* Live Hero Preview & Armor Equipment Card */}
                <div className="p-3 bg-[#101613] border border-[#2C3831] rounded-lg grid grid-cols-[96px_1fr] gap-3 items-center">
                  {/* Live Hero Pedestal */}
                  <div className="relative h-[108px] rounded-lg bg-gradient-to-b from-[#1D2823] via-[#141C18] to-[#0D1310] border border-[#C89444]/40 flex flex-col items-center justify-center overflow-hidden">
                    <div className="absolute bottom-2.5 w-14 h-3 rounded-full bg-[#C89444]/25 blur-[2px]" />
                    <img
                      src={heroSpriteUrl}
                      alt=""
                      draggable={false}
                      style={{ imageRendering: 'pixelated' }}
                      className="relative w-16 h-16 object-contain drop-shadow-[0_4px_6px_rgba(0,0,0,0.65)]"
                    />
                    <span className="mt-0.5 text-[10px] font-bold text-[#FDE68A] truncate max-w-[88px] px-1">
                      {getArmorTierLabel(totalDefense, lang)}
                    </span>
                  </div>

                  {/* Armor Slots + Defense Summary */}
                  <div className="space-y-2 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#FBF6EA] inline-flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5 text-[#D4A455]" aria-hidden="true" />
                        {t(UI_STRINGS.armorLabel)}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[#1B2420] border border-[#324038] text-[11px] font-bold text-[#E2E8F0] inline-flex items-center gap-1 font-mono-num">
                        <PixelArmorShield filled={totalDefense > 0} className="w-3.5 h-3.5" />
                        {t(UI_STRINGS.defenseLabel)}: {totalDefense}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      {armorSlots.map((as) => {
                        const eqId = equipment[as.key];
                        const eqDef = eqId ? getItemDef(eqId) : undefined;
                        return (
                          <button
                            key={as.key}
                            type="button"
                            onClick={() => eqId && onUnequipArmor(as.key)}
                            onMouseEnter={() => eqId && setInspectedItemId(eqId)}
                            className="h-14 px-2 pixel-slot flex flex-col items-center justify-center gap-0.5 cursor-pointer text-center"
                          >
                            {eqId ? (
                              <>
                                <PixelItemIcon itemId={eqId} className="w-6 h-6 shrink-0" />
                                <span className="text-[10px] font-bold font-mono-num text-[#93C5FD] truncate max-w-full">
                                  +{eqDef?.defense ?? 0} {t(UI_STRINGS.defShort)}
                                </span>
                              </>
                            ) : (
                              <span className="text-[11px] font-semibold text-[#7A7467]">
                                {t(as.label)}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* 9-Slot Hotbar */}
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-[#FDE68A]">{t(UI_STRINGS.hotbarLabel)}</div>
                  <div className="grid grid-cols-9 gap-1.5">
                    {inventory.slice(0, HOTBAR_SIZE).map((slot, idx) => {
                      const def = slot ? getItemDef(slot.itemId) : undefined;
                      const active = idx === hotbarIndex;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => onEquipOrUseSlot(idx)}
                          onMouseEnter={() => slot && setInspectedItemId(slot.itemId)}
                          title={def ? pickText(def.name, lang) : undefined}
                          className={`relative aspect-square flex items-center justify-center cursor-pointer ${
                            active ? 'pixel-slot-active' : 'pixel-slot'
                          }`}
                        >
                          <span className="absolute top-0.5 start-1 text-[9px] font-mono-num text-[#8B8373]">
                            {idx + 1}
                          </span>
                          {slot && <PixelItemIcon itemId={slot.itemId} className="w-6 h-6 sm:w-7 sm:h-7" />}
                          {slot && slot.count > 1 && (
                            <span className="absolute bottom-0.5 end-1 text-[10px] font-extrabold font-mono-num text-[#FBF6EA] hud-text-shadow">
                              {slot.count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 18-Slot Backpack */}
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-[#D8D0C0]">{t(UI_STRINGS.backpackLabel)}</div>
                  <div className="grid grid-cols-9 gap-1.5">
                    {inventory.slice(HOTBAR_SIZE).map((slot, relIdx) => {
                      const idx = HOTBAR_SIZE + relIdx;
                      const def = slot ? getItemDef(slot.itemId) : undefined;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => onEquipOrUseSlot(idx)}
                          onMouseEnter={() => slot && setInspectedItemId(slot.itemId)}
                          title={def ? pickText(def.name, lang) : undefined}
                          className="relative aspect-square pixel-slot flex items-center justify-center cursor-pointer"
                        >
                          {slot && <PixelItemIcon itemId={slot.itemId} className="w-6 h-6 sm:w-7 sm:h-7" />}
                          {slot && slot.count > 1 && (
                            <span className="absolute bottom-0.5 end-1 text-[10px] font-extrabold font-mono-num text-[#FBF6EA] hud-text-shadow">
                              {slot.count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Item Inspector */}
                <div className="p-3 bg-[#101613] border border-[#2C3831] rounded-lg min-h-[64px] flex items-center">
                  {inspectedDef ? (
                    <div className="flex items-center gap-3 w-full">
                      <div className="w-10 h-10 pixel-slot flex items-center justify-center shrink-0">
                        <PixelItemIcon itemId={inspectedDef.id} className="w-7 h-7" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-[#FDE68A]">
                          <span>{pickText(inspectedDef.name, lang)}</span>
                          {inspectedDef.damage ? (
                            <span className="px-1.5 py-0.5 rounded bg-[#3B1818] text-[10px] font-mono-num text-[#FCA5A5]">
                              {inspectedDef.damage} {t(UI_STRINGS.dmgShort)}
                            </span>
                          ) : null}
                          {inspectedDef.defense ? (
                            <span className="px-1.5 py-0.5 rounded bg-[#17283D] text-[10px] font-mono-num text-[#93C5FD]">
                              +{inspectedDef.defense} {t(UI_STRINGS.defShort)}
                            </span>
                          ) : null}
                        </div>
                        <p className="text-[11px] text-[#CFC7B6] mt-0.5 leading-snug">
                          {pickText(inspectedDef.description, lang)}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#9A9182]">{t(UI_STRINGS.equipHint)}</p>
                  )}
                </div>
              </div>

              {/* RIGHT COLUMN: Station Tabs & Crafting Recipes */}
              <div className="flex flex-col min-h-0 bg-[#121815]">
                {/* Station Filter Tabs with genuine Check / Lock icons */}
                <div className="p-3 border-b border-[#2B3630] flex items-center gap-2">
                  {(
                    [
                      { id: 'hand', label: UI_STRINGS.stationHand, ready: true },
                      { id: 'workbench', label: UI_STRINGS.stationWorkbench, ready: nearWorkbench },
                      { id: 'furnace', label: UI_STRINGS.stationFurnace, ready: nearFurnace },
                    ] as const
                  ).map((st) => {
                    const active = stationTab === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        data-station-tab={st.id}
                        onClick={() => setStationTab(st.id)}
                        className={`flex-1 py-2 px-2.5 text-xs font-extrabold pixel-btn cursor-pointer flex items-center justify-center gap-1.5 ${
                          active
                            ? 'bg-[#D48A2B] text-[#121614]'
                            : 'bg-[#1D2622] text-[#DDD5C4] hover:bg-[#27332D]'
                        }`}
                      >
                        {st.id === 'furnace' ? (
                          <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        ) : st.id === 'workbench' ? (
                          <Hammer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span className="truncate">{t(st.label)}</span>
                        {st.id !== 'hand' &&
                          (st.ready ? (
                            <CheckCircle2
                              className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#0D3B20]' : 'text-[#4ADE80]'}`}
                              aria-label={t(UI_STRINGS.stationNearby)}
                            />
                          ) : (
                            <Lock
                              className={`w-3 h-3 shrink-0 ${active ? 'text-[#45230A]' : 'text-[#94A3B8]'}`}
                              aria-label={t(UI_STRINGS.stationNeeded)}
                            />
                          ))}
                      </button>
                    );
                  })}
                </div>

                {!stationReady && (
                  <div className="px-3.5 py-2 bg-[#2B1D14] border-b border-[#D97706]/40 text-[11px] font-bold text-[#FDE68A] flex items-center gap-2">
                    <Lock className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" aria-hidden="true" />
                    <span>
                      {t(UI_STRINGS.stationNeeded)} ({stationTab === 'workbench' ? t(UI_STRINGS.stationWorkbench) : t(UI_STRINGS.stationFurnace)})
                    </span>
                  </div>
                )}

                {/* Recipes List (Craftable-First!) */}
                <div className="flex-1 overflow-y-auto p-3 space-y-2 sandbox-scroll">
                  {recipesForStation.map((recipe) => {
                    const outDef = getItemDef(recipe.outputItemId);
                    if (!outDef) return null;
                    const craftable = canCraftRecipe(inventory, recipe, nearWorkbench, nearFurnace);
                    return (
                      <div
                        key={recipe.id}
                        onMouseEnter={() => setInspectedItemId(outDef.id)}
                        className={`p-2.5 border rounded-lg flex items-center justify-between gap-2.5 transition-colors ${
                          craftable
                            ? 'bg-[#1A241E] border-[#C89444]/75 shadow-[inset_0_1px_0_rgba(254,240,138,0.14)]'
                            : 'bg-[#141A17] border-[#242E29] opacity-80'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-10 h-10 pixel-slot flex items-center justify-center shrink-0">
                            <PixelItemIcon itemId={outDef.id} className="w-7 h-7" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#FBF6EA]">
                              <span className="truncate">{pickText(outDef.name, lang)}</span>
                              {recipe.outputCount > 1 && (
                                <span className="font-mono-num text-[#FDE68A]">×{recipe.outputCount}</span>
                              )}
                              {craftable && (
                                <span className="px-1.5 py-0.5 rounded bg-[#143D28] text-[9px] font-bold text-[#86EFAC] shrink-0">
                                  {t(UI_STRINGS.readyToCraft)}
                                </span>
                              )}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px]">
                              {recipe.ingredients.map((ing) => {
                                const ingDef = getItemDef(ing.itemId);
                                const have = countItemInInventory(inventory, ing.itemId);
                                const enough = have >= ing.count;
                                return (
                                  <span
                                    key={ing.itemId}
                                    className={`font-mono-num ${
                                      enough ? 'text-[#86EFAC]' : 'text-[#FCA5A5]'
                                    }`}
                                  >
                                    {ingDef ? pickText(ingDef.name, lang) : ing.itemId} {have}/{ing.count}
                                  </span>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          data-craft-recipe={recipe.id}
                          disabled={!craftable}
                          onClick={() => onCraftRecipe(recipe.id)}
                          className={`px-3.5 py-2 text-xs font-extrabold pixel-btn shrink-0 cursor-pointer ${
                            craftable
                              ? 'bg-[#D48A2B] hover:bg-[#E59E3E] text-[#121614]'
                              : 'bg-[#222A26] text-[#7E786B] cursor-not-allowed'
                          }`}
                        >
                          {stationTab === 'furnace' ? t(UI_STRINGS.smeltAction) : t(UI_STRINGS.craftAction)}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
