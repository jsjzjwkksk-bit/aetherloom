import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Compass, Crown, X } from 'lucide-react';
import { pickText, UI_STRINGS, type Language } from '../../i18n/translations';
import { DIMENSION_META } from '../../sandbox/survivalData';
import type { DimensionId, GameMode, ProgressionGoal } from '../../sandbox/types';

interface ProgressionModalProps {
  open: boolean;
  lang: Language;
  mode: GameMode;
  activeDimension: DimensionId;
  goals: ProgressionGoal[];
  defeatedBosses: string[];
  onClose: () => void;
  onTravelDimension: (dim: DimensionId) => void;
}

const DIMENSIONS_ORDER: DimensionId[] = ['overworld', 'cavern', 'hell', 'aether'];

export const ProgressionModal: React.FC<ProgressionModalProps> = ({
  open,
  lang,
  mode,
  activeDimension,
  goals,
  defeatedBosses,
  onClose,
  onTravelDimension,
}) => {
  const t = (entry: { en: string; ar: string }) => pickText(entry, lang);
  const completed = goals.filter((g) => g.completed).length;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={t(UI_STRINGS.goalsTitle)}
          data-testid="progression-modal"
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
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: 'spring', stiffness: 390, damping: 28 }}
            className="w-full max-w-3xl max-h-[86vh] flex flex-col pixel-panel-gold overflow-hidden"
          >
        {/* Header */}
        <div className="px-4 py-3 border-b-2 border-[#0B0F0D] bg-[#121715] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Crown className="w-5 h-5 text-[#FDE047]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#FBF6EA]">
                {t(UI_STRINGS.goalsTitle)}
              </h2>
              <p className="text-[11px] text-[#BFB6A4] font-mono-num">
                {completed}/{goals.length} · {t(UI_STRINGS.bossesLabel)}: {defeatedBosses.length}/2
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

        <div className="flex-1 overflow-y-auto p-4 space-y-5 sandbox-scroll">
          {/* 4 Explorable Dimensions */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#D4A455] flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5" aria-hidden="true" />
              {t(UI_STRINGS.dimensionsLabel)}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {DIMENSIONS_ORDER.map((dimId) => {
                const meta = DIMENSION_META[dimId];
                const isHere = activeDimension === dimId;
                const bossDefeated =
                  (dimId === 'hell' && defeatedBosses.includes('boss_ashen_overlord')) ||
                  (dimId === 'aether' && defeatedBosses.includes('boss_aether_leviathan'));
                return (
                  <div
                    key={dimId}
                    className={`p-3 border-2 rounded-[2px] flex items-center justify-between gap-3 ${
                      isHere
                        ? 'bg-[#1D2722] border-[#FDE047]'
                        : 'bg-[#121815] border-[#26302B]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 shrink-0"
                          style={{ backgroundColor: meta.accent }}
                        />
                        <span className="font-display text-sm font-bold text-[#FBF6EA] truncate">
                          {pickText(meta.name, lang)}
                        </span>
                        {bossDefeated && (
                          <Crown className="w-3.5 h-3.5 text-[#FDE047] shrink-0" aria-hidden="true" />
                        )}
                      </div>
                      <p className="text-[11px] text-[#BFB6A4] mt-0.5">
                        {pickText(meta.subtitle, lang)}
                      </p>
                    </div>

                    {isHere ? (
                      <span className="text-[11px] font-extrabold text-[#FDE047] shrink-0">
                        {t(UI_STRINGS.currentRealm)}
                      </span>
                    ) : mode === 'creative' ? (
                      <button
                        type="button"
                        onClick={() => {
                          onTravelDimension(dimId);
                          onClose();
                        }}
                        className="px-2.5 py-1.5 text-xs font-extrabold pixel-btn bg-[#1A4D49] hover:bg-[#22635E] text-[#CCFBF1] cursor-pointer shrink-0"
                      >
                        {t(UI_STRINGS.travelAction)}
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Progression Milestones */}
          <section className="space-y-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#D4A455]">
              {t(UI_STRINGS.goalsShort)}
            </h3>
            <div className="space-y-2">
              {goals.map((g) => {
                const dimMeta = DIMENSION_META[g.dimension];
                return (
                  <div
                    key={g.id}
                    className={`p-3 border-2 rounded-[2px] flex items-start gap-3 ${
                      g.completed
                        ? 'bg-[#17261E] border-[#4ADE80]/60'
                        : 'bg-[#121815] border-[#26302B]'
                    }`}
                  >
                    <div
                      className={`w-6 h-6 mt-0.5 border-2 flex items-center justify-center shrink-0 ${
                        g.completed
                          ? 'bg-[#22C55E] border-[#0B0F0D] text-[#0B0F0D]'
                          : 'bg-[#1B221F] border-[#38443D] text-transparent'
                      }`}
                    >
                      <Check className="w-4 h-4" strokeWidth={3} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs sm:text-sm font-extrabold ${
                            g.completed ? 'text-[#BBF7D0]' : 'text-[#FBF6EA]'
                          }`}
                        >
                          {pickText(g.title, lang)}
                        </span>
                        <span
                          className="text-[10px] font-bold shrink-0"
                          style={{ color: dimMeta.accent }}
                        >
                          {pickText(dimMeta.name, lang)}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#BFB6A4] mt-0.5">
                        {pickText(g.description, lang)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
