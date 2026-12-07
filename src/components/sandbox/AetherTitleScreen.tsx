import React from 'react';
import { motion } from 'motion/react';
import { Compass, Globe, Hammer, Map, Swords, Users, Volume2, VolumeX } from 'lucide-react';
import { localizeWorldName, pickText, UI_STRINGS, type Language } from '../../i18n/translations';

interface AetherTitleScreenProps {
  lang: Language;
  muted: boolean;
  worldName: string;
  roomCode: string;
  onPlaySurvival: () => void;
  onPlayCreative: () => void;
  onOpenWorlds: () => void;
  onOpenJoinRoom: () => void;
  onOpenClassicArena: () => void;
  onToggleLanguage: () => void;
  onToggleMute: () => void;
}

export const AetherTitleScreen: React.FC<AetherTitleScreenProps> = ({
  lang,
  muted,
  worldName,
  roomCode,
  onPlaySurvival,
  onPlayCreative,
  onOpenWorlds,
  onOpenJoinRoom,
  onOpenClassicArena,
  onToggleLanguage,
  onToggleMute,
}) => {
  const t = (entry: { en: string; ar: string }) => pickText(entry, lang);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-5 sm:p-8">
      {/* Directional scrim keeping the live living world brightly visible */}
      <div
        className={`fixed inset-0 -z-10 pointer-events-none ${
          lang === 'ar'
            ? 'bg-gradient-to-l from-[#0E1311]/82 via-[#0E1311]/38 to-transparent'
            : 'bg-gradient-to-r from-[#0E1311]/82 via-[#0E1311]/38 to-transparent'
        }`}
      />

      {/* Top utility corner */}
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          data-testid="title-lang-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleLanguage();
          }}
          className="pointer-events-auto inline-flex items-center gap-2 px-3.5 py-2 pixel-btn bg-[#181F1C] hover:bg-[#232D28] text-xs font-extrabold text-[#F5EFE2] cursor-pointer whitespace-nowrap shrink-0"
        >
          <Globe className="w-4 h-4 text-[#D4A455]" aria-hidden="true" />
          <span>{t(UI_STRINGS.languageToggle)}</span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={muted ? t(UI_STRINGS.soundOff) : t(UI_STRINGS.soundOn)}
          className="pointer-events-auto p-2.5 pixel-btn bg-[#181F1C] hover:bg-[#232D28] text-[#F5EFE2] cursor-pointer"
        >
          {muted ? (
            <VolumeX className="w-4 h-4 text-[#F87171]" />
          ) : (
            <Volume2 className="w-4 h-4 text-[#D4A455]" />
          )}
        </button>
      </div>

      {/* Main Focal Lockup */}
      <motion.div
        initial={{ opacity: 0.92, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: 'easeOut' }}
        className="my-auto max-w-xl space-y-6"
      >
        {/* Custom Pixel-Craft Crest & Active Realm Info */}
        <div className="flex items-center gap-3">
          <svg
            viewBox="0 0 24 24"
            shapeRendering="crispEdges"
            className="w-10 h-10 shrink-0"
            aria-hidden="true"
          >
            <rect x="2" y="2" width="20" height="20" fill="#181E1B" />
            <rect x="2" y="2" width="20" height="2" fill="#D4A455" />
            <rect x="2" y="20" width="20" height="2" fill="#8C5B20" />
            <rect x="2" y="2" width="2" height="20" fill="#D4A455" />
            <rect x="20" y="2" width="2" height="20" fill="#8C5B20" />
            <path d="M12 5h2v2h2v2h2v4h-2v2h-2v2h-4v-2H8v-2H6V9h2V7h2V5h2z" fill="#2DD4BF" />
            <rect x="10" y="9" width="4" height="4" fill="#FEF08A" />
          </svg>
          <div className="text-xs font-bold text-[#D4A455] tracking-wide">
            {t(UI_STRINGS.appSubtitle)} ·{' '}
            <span className="text-[#F5EFE2]">{localizeWorldName(worldName, lang)}</span> ·{' '}
            <span className="font-mono-num text-[#FDE68A]">
              {lang === 'ar' ? `غرفة ${roomCode}` : roomCode}
            </span>
          </div>
        </div>

        <div className="space-y-3">
          <h1 className="font-display text-4xl sm:text-6xl font-bold text-[#FBF6EA] tracking-tight leading-[1.08] hud-text-shadow">
            {t(UI_STRINGS.appName)}
          </h1>
          <p className="text-sm sm:text-base text-[#DDD5C4] leading-relaxed max-w-lg hud-text-shadow">
            {t(UI_STRINGS.appTagline)}
          </p>
        </div>

        {/* Clean Balanced 2-Row Mode & Utility Actions (zero awkward single-button wrap!) */}
        <div className="space-y-2.5 pt-1 max-w-md">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              data-start="true"
              data-testid="start-survival-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onPlaySurvival();
              }}
              className="pointer-events-auto inline-flex items-center justify-center gap-2.5 px-5 py-3.5 pixel-btn bg-[#D48A2B] hover:bg-[#E59E3E] text-[#121614] font-extrabold text-base cursor-pointer whitespace-nowrap"
            >
              <Compass className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{t(UI_STRINGS.playSurvival)}</span>
            </button>

            <button
              type="button"
              data-testid="start-creative-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onPlayCreative();
              }}
              className="pointer-events-auto inline-flex items-center justify-center gap-2 px-5 py-3.5 pixel-btn bg-[#1A4D49] hover:bg-[#22635E] text-[#CCFBF1] font-extrabold text-sm cursor-pointer whitespace-nowrap"
            >
              <Hammer className="w-4 h-4 text-[#5EEAD4] shrink-0" aria-hidden="true" />
              <span>{t(UI_STRINGS.playCreative)}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenWorlds();
              }}
              className="pointer-events-auto inline-flex items-center justify-center gap-2 px-4 py-3 pixel-btn bg-[#1A221E] hover:bg-[#242F2A] text-[#F5EFE2] font-bold text-sm cursor-pointer whitespace-nowrap"
            >
              <Map className="w-4 h-4 text-[#D4A455] shrink-0" aria-hidden="true" />
              <span>{t(UI_STRINGS.worldsHub)}</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenJoinRoom();
              }}
              className="pointer-events-auto inline-flex items-center justify-center gap-2 px-4 py-3 pixel-btn bg-[#1A221E] hover:bg-[#242F2A] text-[#CCFBF1] font-bold text-sm cursor-pointer whitespace-nowrap"
            >
              <Users className="w-4 h-4 text-[#2DD4BF] shrink-0" aria-hidden="true" />
              <span>{t(UI_STRINGS.joinRoom)}</span>
            </button>
          </div>
        </div>

        {/* Preserved Classic Arena Mode Link */}
        <div>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenClassicArena();
            }}
            className="pointer-events-auto inline-flex items-center gap-1.5 text-xs font-semibold text-[#C9B99B] hover:text-[#FDE68A] transition-colors cursor-pointer"
          >
            <Swords className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t(UI_STRINGS.classicArena)}</span>
          </button>
        </div>
      </motion.div>

      {/* Flat borderless bottom control hint */}
      <div className="text-center">
        <p className="inline-block text-xs text-[#E4DCCB]/92 hud-text-shadow">
          {t(UI_STRINGS.controlsHint)}
        </p>
      </div>
    </div>
  );
};
