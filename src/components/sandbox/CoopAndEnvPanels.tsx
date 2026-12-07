import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, CloudSun, Copy, Send, Skull, Users, X } from 'lucide-react';
import { localizeWorldName, pickText, UI_STRINGS, type Language } from '../../i18n/translations';
import { DIMENSION_META } from '../../sandbox/survivalData';
import type {
  ChatMessage,
  ConnectionState,
  DimensionId,
  RemotePlayer,
  WeatherType,
  WorldEnvironment,
} from '../../sandbox/types';

interface CoopPanelProps {
  open: boolean;
  lang: Language;
  roomCode: string;
  connection: ConnectionState;
  playerName: string;
  activeDimension: DimensionId;
  remotePlayers: RemotePlayer[];
  chat: ChatMessage[];
  onClose: () => void;
  onChangePlayerName: (name: string) => void;
  onSendChat: (text: string) => void;
  onJoinCode: (code: string) => void;
}

export const CoopPanel: React.FC<CoopPanelProps> = ({
  open,
  lang,
  roomCode,
  connection,
  playerName,
  activeDimension,
  remotePlayers,
  chat,
  onClose,
  onChangePlayerName,
  onSendChat,
  onJoinCode,
}) => {
  const [nameDraft, setNameDraft] = useState(playerName);
  const [chatInput, setChatInput] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const t = (entry: { en: string; ar: string }) => pickText(entry, lang);

  if (!open) return null;

  const statusText =
    connection === 'connected'
      ? t(UI_STRINGS.connectedStatus)
      : connection === 'connecting'
        ? t(UI_STRINGS.connectingStatus)
        : t(UI_STRINGS.offlineStatus);

  const handleCopyInvite = () => {
    const url = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(roomCode)}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSendChat(chatInput);
    setChatInput('');
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = joinCode.trim().toUpperCase();
    if (clean.length < 4) return;
    onJoinCode(clean);
    setJoinCode('');
  };

  return (
    <aside
      aria-label={t(UI_STRINGS.coopTitle)}
      className="fixed top-20 bottom-20 md:bottom-44 end-4 z-30 w-[min(350px,calc(100vw-2rem))] flex flex-col pixel-panel-gold overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b-2 border-[#0B0F0D] bg-[#121715] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-[#2DD4BF]" aria-hidden="true" />
          <h2 className="font-display text-base font-bold text-[#FBF6EA]">{t(UI_STRINGS.coopTitle)}</h2>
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

      {/* Room Code & Invite */}
      <div className="p-3.5 border-b-2 border-[#0B0F0D] bg-[#111614] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] text-[#9BB3AE]">{t(UI_STRINGS.roomCodeLabel)}</div>
            <div className="font-mono-num text-xl font-bold tracking-widest text-[#FDE68A]">
              {roomCode}
            </div>
          </div>
          <button
            type="button"
            onClick={handleCopyInvite}
            className="inline-flex items-center gap-1.5 px-3 py-2 pixel-btn bg-[#1A4D49] hover:bg-[#22635E] text-[#CCFBF1] text-xs font-extrabold cursor-pointer whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? t(UI_STRINGS.copiedInvite) : t(UI_STRINGS.copyInvite)}</span>
          </button>
        </div>

        <div className="text-[11px] text-[#BFB6A4] flex items-center justify-between">
          <span>{statusText}</span>
          <span className="font-mono-num text-[#CCFBF1]">
            {remotePlayers.length + 1} {t(UI_STRINGS.playersOnline)}
          </span>
        </div>

        {/* Explorer Name */}
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            maxLength={24}
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onBlur={() => onChangePlayerName(nameDraft)}
            aria-label={t(UI_STRINGS.yourNameLabel)}
            placeholder={t(UI_STRINGS.yourNameLabel)}
            className="flex-1 px-2.5 py-1.5 pixel-slot text-xs text-[#F5EFE2] focus:outline-none focus:border-[#FDE047]"
          />
          <button
            type="button"
            onClick={() => onChangePlayerName(nameDraft)}
            className="px-2.5 py-1.5 pixel-btn bg-[#242E29] hover:bg-[#2F3D36] text-xs font-extrabold text-[#FDE68A] cursor-pointer"
          >
            {t(UI_STRINGS.saveWorld)}
          </button>
        </div>

        {/* Quick Join Another Room */}
        <form onSubmit={handleJoinSubmit} className="flex items-center gap-1.5">
          <input
            type="text"
            maxLength={10}
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder={t(UI_STRINGS.roomCodeLabel)}
            className="flex-1 px-2.5 py-1.5 pixel-slot text-xs font-mono-num uppercase text-[#CCFBF1] placeholder-[#7B908C] focus:outline-none focus:border-[#2DD4BF]"
          />
          <button
            type="submit"
            className="px-3 py-1.5 pixel-btn bg-[#1A4D49] hover:bg-[#22635E] text-xs font-extrabold text-[#CCFBF1] cursor-pointer whitespace-nowrap"
          >
            {t(UI_STRINGS.joinByCode)}
          </button>
        </form>
      </div>

      {/* Connected Explorers & Active Dimensions */}
      <div className="px-3.5 py-2.5 border-b-2 border-[#0B0F0D] space-y-1.5 bg-[#151B18]">
        <div className="text-[11px] font-bold text-[#9BB3AE]">{t(UI_STRINGS.playersOnline)}</div>
        <div className="space-y-1 text-xs text-[#F5EFE2]">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 truncate">
              <span className="w-2.5 h-2.5 bg-[#F59E0B] shrink-0" />
              <span className="truncate font-bold">{playerName}</span>
            </span>
            <span className="text-[10px] font-bold shrink-0" style={{ color: DIMENSION_META[activeDimension].accent }}>
              {pickText(DIMENSION_META[activeDimension].name, lang)}
            </span>
          </div>
          {remotePlayers.map((rp) => {
            const rDim = DIMENSION_META[rp.dimension ?? 'overworld'];
            return (
              <div key={rp.id} className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 truncate">
                  <span className="w-2.5 h-2.5 shrink-0" style={{ backgroundColor: rp.color }} />
                  <span className="truncate">{rp.name}</span>
                </span>
                <span className="text-[10px] font-bold shrink-0" style={{ color: rDim.accent }}>
                  {pickText(rDim.name, lang)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Real-Time Chat & Discovery Feed */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-2 sandbox-scroll">
        {chat.length === 0 && (
          <p className="text-xs text-[#8E8677] text-center py-4">
            {lang === 'ar'
              ? 'شارك رمز الغرفة مع صديق للبقاء والبناء والاكتشاف معاً في الوقت الفعلي.'
              : 'Share your room code with a friend to survive, build, and explore together live.'}
          </p>
        )}
        {chat.map((m) => (
          <div key={m.id} className="text-xs leading-relaxed">
            {m.kind === 'chat' ? (
              <div>
                <strong style={{ color: m.color }}>{m.sender}: </strong>
                <span className="text-[#F5EFE2]">{m.text}</span>
              </div>
            ) : (
              <div className="text-[11px] font-bold" style={{ color: m.color }}>
                {m.text}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Chat Input */}
      <form onSubmit={handleChatSubmit} className="p-2.5 border-t-2 border-[#0B0F0D] flex items-center gap-1.5">
        <input
          type="text"
          maxLength={240}
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          placeholder={t(UI_STRINGS.chatPlaceholder)}
          className="flex-1 px-3 py-2 pixel-slot text-xs text-[#F5EFE2] placeholder-[#8E8677] focus:outline-none focus:border-[#2DD4BF]"
        />
        <button
          type="submit"
          aria-label={t(UI_STRINGS.sendButton)}
          className="p-2 pixel-btn bg-[#D48A2B] hover:bg-[#E59E3E] text-[#121614] cursor-pointer"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </aside>
  );
};

interface EnvPanelProps {
  open: boolean;
  lang: Language;
  env: WorldEnvironment;
  onClose: () => void;
  onSetTime: (t: number) => void;
  onSetAutoCycle: (auto: boolean) => void;
  onSetWeather: (w: WeatherType) => void;
}

const WEATHERS: Array<{ id: WeatherType; label: { en: string; ar: string } }> = [
  { id: 'clear', label: UI_STRINGS.weatherClear },
  { id: 'rain', label: UI_STRINGS.weatherRain },
  { id: 'sand', label: UI_STRINGS.weatherSand },
  { id: 'snow', label: UI_STRINGS.weatherSnow },
  { id: 'fireflies', label: UI_STRINGS.weatherFireflies },
];

export const EnvPanel: React.FC<EnvPanelProps> = ({
  open,
  lang,
  env,
  onClose,
  onSetTime,
  onSetAutoCycle,
  onSetWeather,
}) => {
  const t = (entry: { en: string; ar: string }) => pickText(entry, lang);
  if (!open) return null;

  const hours = Math.floor(env.timeOfDay * 24);
  const mins = Math.floor((env.timeOfDay * 24 - hours) * 60);
  const timeStr = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;

  return (
    <aside
      aria-label={t(UI_STRINGS.envTitle)}
      className="fixed top-20 end-4 z-30 w-72 pixel-panel-gold p-4 space-y-4"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CloudSun className="w-4 h-4 text-[#D4A455]" aria-hidden="true" />
          <h2 className="font-display text-base font-bold text-[#FBF6EA]">{t(UI_STRINGS.envTitle)}</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t(UI_STRINGS.close)}
          className="p-1 pixel-btn bg-[#242C28] text-[#F5EFE2] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Time of Day */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-[#E5DEC9]">{t(UI_STRINGS.timeLabel)}</span>
          <span className="font-mono-num text-[#FDE68A]">{timeStr}</span>
        </div>
        <input
          type="range"
          min={0}
          max={0.99}
          step={0.01}
          value={env.timeOfDay}
          onChange={(e) => onSetTime(Number(e.target.value))}
          aria-label={t(UI_STRINGS.timeLabel)}
          className="w-full accent-[#D48A2B] cursor-pointer"
        />
        <div className="grid grid-cols-4 gap-1">
          {[
            { v: 0.26, label: UI_STRINGS.timeDawn },
            { v: 0.5, label: UI_STRINGS.timeDay },
            { v: 0.76, label: UI_STRINGS.timeDusk },
            { v: 0.96, label: UI_STRINGS.timeNight },
          ].map((preset) => (
            <button
              key={preset.v}
              type="button"
              onClick={() => onSetTime(preset.v)}
              className="py-1.5 bg-[#1C2420] hover:bg-[#27332D] border border-[#2C3630] text-[11px] font-bold text-[#E5DEC9] cursor-pointer"
            >
              {t(preset.label)}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => onSetAutoCycle(!env.autoCycle)}
          className={`w-full py-1.5 px-3 pixel-btn text-xs font-extrabold flex items-center justify-between cursor-pointer ${
            env.autoCycle
              ? 'bg-[#1A4D49] text-[#CCFBF1]'
              : 'bg-[#1B221F] text-[#CFC7B6]'
          }`}
        >
          <span>{t(UI_STRINGS.timeCycleAuto)}</span>
          <span>{env.autoCycle ? t(UI_STRINGS.onLabel) : t(UI_STRINGS.offLabel)}</span>
        </button>
      </div>

      {/* Weather */}
      <div className="space-y-2 pt-2 border-t-2 border-[#0B0F0D]">
        <div className="text-xs font-bold text-[#E5DEC9]">{t(UI_STRINGS.weatherLabel)}</div>
        <div className="grid grid-cols-2 gap-1.5">
          {WEATHERS.map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => onSetWeather(w.id)}
              className={`py-2 px-2.5 border-2 text-xs font-bold cursor-pointer ${
                env.weather === w.id
                  ? 'bg-[#2B2418] border-[#FDE047] text-[#FDE047]'
                  : 'bg-[#1B221F] border-[#26302B] text-[#DDD5C4] hover:border-[#D4A455]/50'
              }`}
            >
              {t(w.label)}
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
};

interface PauseModalProps {
  open: boolean;
  lang: Language;
  worldName: string;
  roomCode: string;
  onResume: () => void;
  onSave: () => void;
  onOpenWorlds: () => void;
  onReturnTitle: () => void;
}

export const SandboxPauseModal: React.FC<PauseModalProps> = ({
  open,
  lang,
  worldName,
  roomCode,
  onResume,
  onSave,
  onOpenWorlds,
  onReturnTitle,
}) => {
  const t = (entry: { en: string; ar: string }) => pickText(entry, lang);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={t(UI_STRINGS.pause)}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/70 backdrop-blur-[2px]"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', stiffness: 400, damping: 28 }}
            className="w-full max-w-sm pixel-panel-gold p-6 space-y-5 text-center"
          >
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-bold text-[#FBF6EA]">{t(UI_STRINGS.pause)}</h2>
              <p className="text-xs text-[#CFC7B6]">
                {localizeWorldName(worldName, lang)} ·{' '}
                <span className="font-mono-num text-[#FDE68A]">{roomCode}</span>
              </p>
            </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 pixel-btn bg-[#D48A2B] hover:bg-[#E59E3E] text-[#121614] text-sm font-extrabold cursor-pointer"
          >
            {t(UI_STRINGS.resume)}
          </button>
          <button
            type="button"
            onClick={() => {
              onSave();
              onResume();
            }}
            className="w-full py-2.5 pixel-btn bg-[#1A4D49] hover:bg-[#22635E] text-[#CCFBF1] text-xs font-extrabold cursor-pointer"
          >
            {t(UI_STRINGS.saveWorld)}
          </button>
          <button
            type="button"
            onClick={() => {
              onResume();
              onOpenWorlds();
            }}
            className="w-full py-2.5 pixel-btn bg-[#1C2420] hover:bg-[#26312C] text-[#F5EFE2] text-xs font-extrabold cursor-pointer"
          >
            {t(UI_STRINGS.worldManager)}
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="w-full py-2.5 pixel-btn bg-[#351B19] hover:bg-[#492421] text-[#FCA5A5] text-xs font-extrabold cursor-pointer"
          >
            {t(UI_STRINGS.backToTitle)}
          </button>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface SurvivalDeathModalProps {
  open: boolean;
  lang: Language;
  dimension: DimensionId;
  onRespawn: () => void;
  onReturnTitle: () => void;
}

export const SurvivalDeathModal: React.FC<SurvivalDeathModalProps> = ({
  open,
  lang,
  dimension,
  onRespawn,
  onReturnTitle,
}) => {
  const t = (entry: { en: string; ar: string }) => pickText(entry, lang);
  const dimMeta = DIMENSION_META[dimension];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={t(UI_STRINGS.youFellTitle)}
          data-testid="survival-death-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A0808]/80 backdrop-blur-[2px]"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 360, damping: 26 }}
            className="w-full max-w-sm pixel-panel border-[#DC2626] p-6 space-y-5 text-center"
          >
        <div className="flex flex-col items-center gap-2">
          <Skull className="w-10 h-10 text-[#EF4444]" aria-hidden="true" />
          <h2 className="font-display text-2xl font-bold text-[#FEE2E2]">
            {t(UI_STRINGS.youFellTitle)}
          </h2>
          <p className="text-xs font-bold" style={{ color: dimMeta.accent }}>
            {pickText(dimMeta.name, lang)}
          </p>
          <p className="text-xs text-[#D6C7C7] leading-relaxed">
            {t(UI_STRINGS.youFellSubtitle)}
          </p>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            data-testid="respawn-btn"
            onClick={onRespawn}
            className="w-full py-3 pixel-btn bg-[#D48A2B] hover:bg-[#E59E3E] text-[#121614] text-sm font-extrabold cursor-pointer"
          >
            {t(UI_STRINGS.respawnButton)}
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="w-full py-2.5 pixel-btn bg-[#241B19] hover:bg-[#332421] text-[#E8C5BE] text-xs font-bold cursor-pointer"
          >
            {t(UI_STRINGS.backToTitle)}
          </button>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
