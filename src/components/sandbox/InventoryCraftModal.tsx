import React, { useEffect, useMemo, useState } from 'react';
import { Flame, Hammer, Shield, X } from 'lucide-react';
import { pickText, UI_STRINGS, type Language } from '../../i18n/translations';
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

  const recipesForStation = useMemo(() => {
    return CRAFTING_RECIPES.filter((r) => r.station === stationTab);
  }, [stationTab]);

  if (!open) return null;

  const totalDefense = computeArmorDefense(equipment);
  const activeSlot = inventory[hotbarIndex];
  const inspectedDef = getItemDef(inspectedItemId ?? activeSlot?.itemId ?? '');
  const stationReady = isStationAvailable(stationTab, nearWorkbench, nearFurnace);

  const armorSlots: Array<{ key: ArmorSlotType; label: { en: string; ar: string } }> = [
    { key: 'helmet', label: UI_STRINGS.helmetSlot },
    { key: 'chestplate', label: UI_STRINGS.chestSlot },
    { key: 'boots', label: UI_STRINGS.bootsSlot },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t(UI_STRINGS.inventoryTitle)}
      data-testid="inventory-craft-modal"
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-black/75"
    >
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col pixel-panel-gold overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b-2 border-[#0B0F0D] bg-[#121715] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Hammer className="w-5 h-5 text-[#F59E0B]" aria-hidden="true" />
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#FBF6EA]">
              {t(UI_STRINGS.inventoryTitle)}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(UI_STRINGS.close)}
            className="p-1.5 pixel-btn bg-[#242C28] hover:bg-[#313D37] text-[#F5EFE2] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 2-Column Body */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] overflow-y-auto lg:overflow-hidden">
          {/* LEFT COLUMN: Armor + Hotbar + Backpack */}
          <div className="p-4 border-b-2 lg:border-b-0 lg:border-e-2 border-[#0B0F0D] space-y-4 overflow-y-auto sandbox-scroll">
            {/* Armor Equipment Bar */}
            <div className="p-3 bg-[#111614] border-2 border-[#252E29] rounded-[2px] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#E5DEC9] inline-flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-[#CBD5E1]" aria-hidden="true" />
                  {t(UI_STRINGS.armorLabel)}
                </span>
                <span className="text-xs font-bold text-[#E2E8F0] inline-flex items-center gap-1 font-mono-num">
                  <PixelArmorShield filled={totalDefense > 0} className="w-3.5 h-3.5" />
                  {t(UI_STRINGS.defenseLabel)}: {totalDefense}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {armorSlots.map((as) => {
                  const eqId = equipment[as.key];
                  const eqDef = eqId ? getItemDef(eqId) : undefined;
                  return (
                    <button
                      key={as.key}
                      type="button"
                      onClick={() => eqId && onUnequipArmor(as.key)}
                      onMouseEnter={() => eqId && setInspectedItemId(eqId)}
                      className="h-14 px-2 pixel-slot hover:border-[#D4A455] flex items-center gap-2 cursor-pointer text-start"
                    >
                      {eqId ? (
                        <>
                          <PixelItemIcon itemId={eqId} className="w-7 h-7 shrink-0" />
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-[#FBF6EA] truncate">
                              {eqDef ? pickText(eqDef.name, lang) : eqId}
                            </div>
                            <div className="text-[10px] font-mono-num text-[#94A3B8]">
                              +{eqDef?.defense ?? 0} DEF
                            </div>
                          </div>
                        </>
                      ) : (
                        <span className="mx-auto text-[11px] font-semibold text-[#7A7467]">
                          {t(as.label)}
                        </span>
                      )}
                    </button>
                  );
                })}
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
                        active ? 'pixel-slot-active' : 'pixel-slot hover:border-[#D4A455]'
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
                      className="relative aspect-square pixel-slot hover:border-[#D4A455] flex items-center justify-center cursor-pointer"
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
            <div className="p-2.5 bg-[#111614] border-2 border-[#252E29] rounded-[2px] min-h-[60px]">
              {inspectedDef ? (
                <div className="flex items-start gap-2.5">
                  <PixelItemIcon itemId={inspectedDef.id} className="w-8 h-8 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-[#FDE68A]">
                      {pickText(inspectedDef.name, lang)}
                      {inspectedDef.damage ? (
                        <span className="ms-2 font-mono-num text-[#FCA5A5]">
                          {inspectedDef.damage} DMG
                        </span>
                      ) : null}
                      {inspectedDef.defense ? (
                        <span className="ms-2 font-mono-num text-[#93C5FD]">
                          +{inspectedDef.defense} DEF
                        </span>
                      ) : null}
                    </div>
                    <p className="text-[11px] text-[#CFC7B6] mt-0.5">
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
          <div className="flex flex-col min-h-0 bg-[#131816]">
            {/* Station Filter Tabs */}
            <div className="p-3 border-b-2 border-[#0B0F0D] flex items-center gap-1.5">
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
                    className={`flex-1 py-2 px-2 text-xs font-extrabold pixel-btn cursor-pointer flex items-center justify-center gap-1.5 ${
                      active
                        ? 'bg-[#D48A2B] text-[#121614]'
                        : 'bg-[#1D2521] text-[#DDD5C4] hover:bg-[#27312C]'
                    }`}
                  >
                    {st.id === 'furnace' && <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                    <span className="truncate">{t(st.label)}</span>
                    {st.id !== 'hand' && (
                      <span
                        className={`w-2 h-2 shrink-0 ${
                          st.ready ? 'bg-[#4ADE80]' : 'bg-[#64748B]'
                        }`}
                        title={st.ready ? t(UI_STRINGS.stationNearby) : t(UI_STRINGS.stationNeeded)}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {!stationReady && (
              <div className="px-3.5 py-2 bg-[#2B1D14] border-b border-[#D97706]/40 text-[11px] font-bold text-[#FDE68A]">
                {t(UI_STRINGS.stationNeeded)} ({stationTab === 'workbench' ? t(UI_STRINGS.stationWorkbench) : t(UI_STRINGS.stationFurnace)})
              </div>
            )}

            {/* Recipes List */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2 sandbox-scroll">
              {recipesForStation.map((recipe) => {
                const outDef = getItemDef(recipe.outputItemId);
                if (!outDef) return null;
                const craftable = canCraftRecipe(inventory, recipe, nearWorkbench, nearFurnace);
                return (
                  <div
                    key={recipe.id}
                    onMouseEnter={() => setInspectedItemId(outDef.id)}
                    className={`p-2.5 border-2 rounded-[2px] flex items-center justify-between gap-2.5 ${
                      craftable
                        ? 'bg-[#1A231E] border-[#C89444]/65'
                        : 'bg-[#141A17] border-[#242D28] opacity-80'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 pixel-slot flex items-center justify-center shrink-0">
                        <PixelItemIcon itemId={outDef.id} className="w-7 h-7" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-[#FBF6EA] truncate">
                          {pickText(outDef.name, lang)}{' '}
                          {recipe.outputCount > 1 && (
                            <span className="font-mono-num text-[#FDE68A]">×{recipe.outputCount}</span>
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
                      className={`px-3 py-2 text-xs font-extrabold pixel-btn shrink-0 cursor-pointer ${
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
      </div>
    </div>
  );
};
