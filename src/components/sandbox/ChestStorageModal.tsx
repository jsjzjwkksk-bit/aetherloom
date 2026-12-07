import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowDownToLine, Archive, Package, X } from 'lucide-react';
import { pickText, type Language } from '../../i18n/translations';
import { getItemDef } from '../../sandbox/survivalData';
import type { InventorySlot } from '../../sandbox/types';
import { PixelItemIcon } from './PixelIcons';

interface ChestStorageModalProps {
  open: boolean;
  lang: Language;
  chestStorage: Array<InventorySlot | null>;
  inventory: Array<InventorySlot | null>;
  onClose: () => void;
  onDeposit: (invIndex: number, moveAll: boolean) => void;
  onWithdraw: (chestIndex: number, moveAll: boolean) => void;
  onTakeAll: () => void;
}

export const ChestStorageModal: React.FC<ChestStorageModalProps> = ({
  open,
  lang,
  chestStorage,
  inventory,
  onClose,
  onDeposit,
  onWithdraw,
  onTakeAll,
}) => {
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const isAr = lang === 'ar';
  const inspected = hoveredItemId ? getItemDef(hoveredItemId) : undefined;
  const usedSlots = chestStorage.filter((s) => s && s.count > 0).length;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={isAr ? 'صندوق التخزين' : 'Storage Chest'}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-black/70 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: 'spring', stiffness: 390, damping: 28 }}
            className="w-full max-w-3xl max-h-[88vh] flex flex-col pixel-panel-gold overflow-hidden"
          >
        {/* Header */}
        <div className="px-4 py-3 border-b-2 border-[#0B0F0D] bg-[#121715] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Archive className="w-5 h-5 text-[#F59E0B]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-base font-bold text-[#FBF6EA]">
                {isAr ? 'صندوق التخزين المشترك' : 'Shared Storage Chest'}
              </h2>
              <p className="text-[11px] text-[#A8B8B2]">
                {isAr
                  ? 'اضغط على أي غرض لنقله • Shift+ضغط أو كليك يمين لنقل قطعة واحدة'
                  : 'Click an item to move stack • Shift+click or right-click to move 1'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {usedSlots > 0 && (
              <button
                type="button"
                onClick={onTakeAll}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 pixel-btn bg-[#1E4638] hover:bg-[#275A48] text-[#D1FAE5] text-xs font-extrabold cursor-pointer"
              >
                <ArrowDownToLine className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isAr ? 'سحب الكل' : 'Take All'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={isAr ? 'إغلاق' : 'Close'}
              className="p-1.5 pixel-btn bg-[#242C28] hover:bg-[#313D37] text-[#F5EFE2] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto space-y-4 bg-[#171D1A]">
          {/* Chest Slots (18) */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#FDE68A]">
                <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isAr ? 'داخل الصندوق' : 'Inside Chest'}</span>
              </div>
              <span className="font-mono-num text-[11px] text-[#9BB3AE]">{usedSlots} / 18</span>
            </div>
            <div className="grid grid-cols-6 sm:grid-cols-9 gap-2">
              {chestStorage.slice(0, 18).map((slot, idx) => {
                const def = slot ? getItemDef(slot.itemId) : undefined;
                return (
                  <button
                    key={`chest-${idx}`}
                    type="button"
                    disabled={!slot}
                    onMouseEnter={() => setHoveredItemId(slot?.itemId ?? null)}
                    onClick={(e) => slot && onWithdraw(idx, !e.shiftKey)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      if (slot) onWithdraw(idx, false);
                    }}
                    title={def ? pickText(def.name, lang) : undefined}
                    className={`relative aspect-square pixel-slot flex items-center justify-center transition ${
                      slot
                        ? 'cursor-pointer hover:border-[#FDE047] hover:bg-[#27332C]'
                        : 'opacity-55 cursor-default'
                    }`}
                  >
                    {slot && (
                      <>
                        <PixelItemIcon itemId={slot.itemId} className="w-7 h-7" />
                        <span className="absolute bottom-0.5 end-1 font-mono-num text-[11px] font-extrabold text-[#FBF6EA] drop-shadow-[0_1px_1px_#000]">
                          {slot.count}
                        </span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Player Inventory (Deposit into Chest) */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#93C5FD]">
                <Package className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isAr ? 'حقيبتك (اضغط للتخزين في الصندوق)' : 'Your Inventory (Click to Store)'}</span>
              </div>
            </div>
            <div className="grid grid-cols-6 sm:grid-cols-8 gap-2">
              {inventory.map((slot, idx) => {
                const def = slot ? getItemDef(slot.itemId) : undefined;
                return (
                  <button
                    key={`inv-${idx}`}
                    type="button"
                    disabled={!slot}
                    onMouseEnter={() => setHoveredItemId(slot?.itemId ?? null)}
                    onClick={(e) => slot && onDeposit(idx, !e.shiftKey)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      if (slot) onDeposit(idx, false);
                    }}
                    title={def ? pickText(def.name, lang) : undefined}
                    className={`relative aspect-square pixel-slot flex items-center justify-center transition ${
                      slot
                        ? 'cursor-pointer hover:border-[#38BDF8] hover:bg-[#1E2E35]'
                        : 'opacity-45 cursor-default'
                    }`}
                  >
                    {slot && (
                      <>
                        <PixelItemIcon itemId={slot.itemId} className="w-7 h-7" />
                        <span className="absolute bottom-0.5 end-1 font-mono-num text-[11px] font-extrabold text-[#FBF6EA] drop-shadow-[0_1px_1px_#000]">
                          {slot.count}
                        </span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Inspected Item Footer */}
          <div className="px-3 py-2 rounded-lg bg-[#111614] border border-[#2A3530] min-h-[42px] flex items-center justify-between gap-2 text-xs">
            {inspected ? (
              <>
                <span className="font-bold text-[#FDE68A]">{pickText(inspected.name, lang)}</span>
                <span className="text-[#9BB3AE] truncate">{pickText(inspected.description, lang)}</span>
              </>
            ) : (
              <span className="text-[#7F948D]">
                {isAr
                  ? 'ضع الصندوق داخل بيتك لحفظ مواردك ومشاركتها مع أصدقائك أونلاين.'
                  : 'Place chests inside your cottage to store & share gear with friends online.'}
              </span>
            )}
          </div>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
