import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { FlaskConical, Hammer, Search, Sparkles, X } from 'lucide-react';
import { pickText, UI_STRINGS, type Language } from '../../i18n/translations';
import { getElementDef } from '../../sandbox/elements';
import type { DiscoveryRecipeLog, ElementCategory, ElementDef } from '../../sandbox/types';

interface CruciblePanelProps {
  open: boolean;
  lang: Language;
  discoveredIds: string[];
  customElements: Record<string, ElementDef>;
  recipeLog: DiscoveryRecipeLog[];
  onClose: () => void;
  onCombine: (idA: string, idB: string) => { element: ElementDef; isNew: boolean } | null;
  onPlaceElement: (id: string) => void;
}

const CATEGORIES: Array<{ id: 'all' | ElementCategory; label: { en: string; ar: string } }> = [
  { id: 'all', label: UI_STRINGS.catAll },
  { id: 'element', label: UI_STRINGS.catElement },
  { id: 'material', label: UI_STRINGS.catMaterial },
  { id: 'nature', label: UI_STRINGS.catNature },
  { id: 'structure', label: UI_STRINGS.catStructure },
  { id: 'creature', label: UI_STRINGS.catCreature },
  { id: 'wonder', label: UI_STRINGS.catWonder },
];

export const CruciblePanel: React.FC<CruciblePanelProps> = ({
  open,
  lang,
  discoveredIds,
  customElements,
  recipeLog,
  onClose,
  onCombine,
  onPlaceElement,
}) => {
  const [slotA, setSlotA] = useState<string | null>(null);
  const [slotB, setSlotB] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'all' | ElementCategory>('all');
  const [lastResult, setLastResult] = useState<{ element: ElementDef; isNew: boolean } | null>(null);

  const t = (entry: { en: string; ar: string }) => pickText(entry, lang);

  const allDiscovered = useMemo(() => {
    return discoveredIds
      .map((id) => getElementDef(id, customElements))
      .filter((d): d is ElementDef => Boolean(d));
  }, [discoveredIds, customElements]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allDiscovered.filter((el) => {
      if (category !== 'all' && el.category !== category) return false;
      if (!q) return true;
      return (
        el.name.en.toLowerCase().includes(q) ||
        el.name.ar.toLowerCase().includes(q) ||
        el.id.toLowerCase().includes(q)
      );
    });
  }, [allDiscovered, category, search]);

  const defA = slotA ? getElementDef(slotA, customElements) : null;
  const defB = slotB ? getElementDef(slotB, customElements) : null;

  const categoryLabel = (cat: ElementCategory) => {
    const found = CATEGORIES.find((c) => c.id === cat);
    return found ? t(found.label) : cat;
  };

  const handleElementClick = (id: string) => {
    if (!slotA) {
      setSlotA(id);
    } else if (!slotB) {
      setSlotB(id);
    } else {
      setSlotA(id);
      setSlotB(null);
    }
  };

  const handleCombine = () => {
    if (!slotA || !slotB) return;
    const outcome = onCombine(slotA, slotB);
    if (outcome) {
      setLastResult(outcome);
      setSlotA(null);
      setSlotB(null);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          aria-label={t(UI_STRINGS.crucibleTitle)}
          data-testid="crucible-panel"
          initial={{ opacity: 0, x: lang === 'ar' ? 24 : -24, scale: 0.97 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: lang === 'ar' ? 20 : -20, scale: 0.97 }}
          transition={{ type: 'spring', stiffness: 400, damping: 30 }}
          className="fixed top-20 bottom-32 start-4 z-30 w-[min(400px,calc(100vw-2rem))] flex flex-col pixel-panel-gold overflow-hidden"
        >
      {/* Header */}
      <div className="px-4 py-3 border-b-2 border-[#0B0F0D] bg-[#121715] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <FlaskConical className="w-5 h-5 text-[#F59E0B] shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-[#FBF6EA] truncate">
              {t(UI_STRINGS.crucibleTitle)}
            </h2>
            <p className="text-[11px] text-[#BFB6A4]">
              {t(UI_STRINGS.discoveriesCount)}:{' '}
              <strong className="font-mono-num text-[#FDE68A]">{allDiscovered.length}</strong>
            </p>
          </div>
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

      {/* Fusion Basin */}
      <div className="p-3.5 border-b-2 border-[#0B0F0D] bg-[#101513] space-y-3">
        <p className="text-xs text-[#CFC7B6]">{t(UI_STRINGS.crucibleSubtitle)}</p>

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <button
            type="button"
            data-testid="crucible-slot-a"
            onClick={() => setSlotA(null)}
            className={`h-14 px-3 flex items-center justify-center gap-2 text-xs font-bold text-[#F5EFE2] cursor-pointer ${
              defA ? 'pixel-slot-active' : 'pixel-slot hover:border-[#D4A455]'
            }`}
          >
            {defA ? (
              <>
                <span className="w-3.5 h-3.5 rounded-[2px] border border-black/40 shrink-0" style={{ backgroundColor: defA.color }} />
                <span className="truncate">{pickText(defA.name, lang)}</span>
              </>
            ) : (
              <span className="text-[#8E8677]">{t(UI_STRINGS.slotA)}</span>
            )}
          </button>

          <span className="text-base font-bold text-[#F59E0B]" aria-hidden="true">+</span>

          <button
            type="button"
            data-testid="crucible-slot-b"
            onClick={() => setSlotB(null)}
            className={`h-14 px-3 flex items-center justify-center gap-2 text-xs font-bold text-[#F5EFE2] cursor-pointer ${
              defB ? 'pixel-slot-active' : 'pixel-slot hover:border-[#D4A455]'
            }`}
          >
            {defB ? (
              <>
                <span className="w-3.5 h-3.5 rounded-[2px] border border-black/40 shrink-0" style={{ backgroundColor: defB.color }} />
                <span className="truncate">{pickText(defB.name, lang)}</span>
              </>
            ) : (
              <span className="text-[#8E8677]">{t(UI_STRINGS.slotB)}</span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="crucible-fuse-btn"
            disabled={!slotA || !slotB}
            onClick={handleCombine}
            className="flex-1 py-2.5 px-4 pixel-btn bg-[#D48A2B] hover:bg-[#E59E3E] disabled:opacity-40 disabled:cursor-not-allowed text-[#121614] text-xs font-extrabold cursor-pointer transition-colors"
          >
            {t(UI_STRINGS.fuseButton)}
          </button>
          <button
            type="button"
            onClick={() => {
              setSlotA(null);
              setSlotB(null);
            }}
            className="py-2.5 px-3 pixel-btn bg-[#1E2622] hover:bg-[#28332E] text-[#DDD5C4] text-xs font-bold cursor-pointer"
          >
            {t(UI_STRINGS.clearSlots)}
          </button>
        </div>

        {/* Result Spotlight */}
        {lastResult && (
          <div
            data-testid="crucible-result"
            className="p-3 bg-[#1A231F] border-2 border-[#D4A455]/70 rounded-[2px] flex items-center justify-between gap-3"
          >
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#FDE68A]">
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{lastResult.isNew ? t(UI_STRINGS.newDiscovery) : t(UI_STRINGS.alreadyKnown)}</span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="w-3.5 h-3.5 rounded-[2px] border border-black/40 shrink-0"
                  style={{ backgroundColor: lastResult.element.color }}
                />
                <span className="text-sm font-extrabold text-[#FBF6EA] truncate">
                  {pickText(lastResult.element.name, lang)}
                </span>
              </div>
              <p className="text-[11px] text-[#CFC7B6] line-clamp-2">
                {pickText(lastResult.element.description, lang)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onPlaceElement(lastResult.element.id);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 pixel-btn bg-[#1A4D49] hover:bg-[#22625D] text-[#CCFBF1] text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Hammer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t(UI_STRINGS.placeInWorld)}</span>
            </button>
          </div>
        )}
      </div>

      {/* Filter & Search */}
      <div className="p-3 space-y-2 border-b-2 border-[#0B0F0D]">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#9C9485] absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(UI_STRINGS.searchDiscoveries)}
            className="w-full ps-8 pe-3 py-1.5 pixel-slot text-xs text-[#F5EFE2] placeholder-[#8E8677] focus:outline-none focus:border-[#FDE68A]"
          />
        </div>
        <div className="flex items-center gap-1 overflow-x-auto sandbox-scroll pb-0.5">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`px-2.5 py-1 pixel-btn text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                category === c.id
                  ? 'bg-[#D48A2B] text-[#121614]'
                  : 'bg-[#1B221F] text-[#CFC7B6] hover:text-white'
              }`}
            >
              {t(c.label)}
            </button>
          ))}
        </div>
      </div>

      {/* Discovered Creations Grid */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 sandbox-scroll">
        <div className="grid grid-cols-2 gap-2">
          {filtered.map((el) => {
            const selected = slotA === el.id || slotB === el.id;
            return (
              <div
                key={el.id}
                className={`p-2 border-2 rounded-[2px] transition-colors flex flex-col justify-between gap-1.5 ${
                  selected
                    ? 'bg-[#2B2418] border-[#FDE68A]'
                    : 'bg-[#19201D] border-[#2C3631] hover:border-[#D4A455]/75'
                }`}
              >
                <button
                  type="button"
                  data-element-id={el.id}
                  onClick={() => handleElementClick(el.id)}
                  className="text-start flex items-center gap-2 cursor-pointer min-w-0"
                >
                  <span
                    className="w-4 h-4 rounded-[2px] border border-black/40 shrink-0"
                    style={{ backgroundColor: el.color }}
                  />
                  <span className="text-xs font-bold text-[#F5EFE2] truncate">
                    {pickText(el.name, lang)}
                  </span>
                </button>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] text-[#A69C8A] truncate">
                    {el.isSynthesized ? (lang === 'ar' ? 'توليفة مبتكرة' : 'Unique') : categoryLabel(el.category)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onPlaceElement(el.id);
                      onClose();
                    }}
                    className="text-[10px] font-bold text-[#5EEAD4] hover:text-[#CCFBF1] cursor-pointer whitespace-nowrap"
                  >
                    {t(UI_STRINGS.placeInWorld)}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Recent Discovery Log */}
        {recipeLog.length > 0 && (
          <div className="pt-2 border-t border-[#D4A455]/20 space-y-1.5">
            <h3 className="text-[11px] font-bold text-[#D4A455]">{t(UI_STRINGS.recentRecipes)}</h3>
            <div className="space-y-1">
              {recipeLog.slice(0, 6).map((rec, idx) => {
                const aDef = getElementDef(rec.a, customElements);
                const bDef = getElementDef(rec.b, customElements);
                const rDef = getElementDef(rec.result, customElements);
                if (!aDef || !bDef || !rDef) return null;
                return (
                  <div
                    key={`${rec.result}-${idx}`}
                    className="text-[11px] text-[#CFC7B6] flex items-center justify-between gap-2"
                  >
                    <span className="truncate">
                      {pickText(aDef.name, lang)} + {pickText(bDef.name, lang)} →{' '}
                      <strong className="text-[#FDE68A]">{pickText(rDef.name, lang)}</strong>
                    </span>
                    <span className="text-[10px] text-[#8E8677] shrink-0">{rec.discoveredBy}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
