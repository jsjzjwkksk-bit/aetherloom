import React, { useEffect, useState } from 'react';
import { Compass, Dices, FolderOpen, Hammer, Plus, Trash2, Users, X } from 'lucide-react';
import { pickText, UI_STRINGS, type Language } from '../../i18n/translations';
import {
  createServerWorld,
  deleteServerWorld,
  fetchSavedWorlds,
  lookupRoomByCode,
} from '../../sandbox/multiplayerClient';
import type { GameMode, WorldData, WorldPreset, WorldSummary } from '../../sandbox/types';

interface WorldHubModalProps {
  open: boolean;
  initialTab?: 'saved' | 'create' | 'join';
  lang: Language;
  currentWorldId: string;
  onClose: () => void;
  onSelectWorldId: (worldId: string) => void;
  onWorldCreated: (world: WorldData) => void;
  onJoinRoomCode: (code: string) => void;
}

const PRESETS: Array<{ id: WorldPreset; label: { en: string; ar: string } }> = [
  { id: 'balanced', label: UI_STRINGS.presetBalanced },
  { id: 'archipelago', label: UI_STRINGS.presetArchipelago },
  { id: 'crystal', label: UI_STRINGS.presetCrystal },
  { id: 'volcanic', label: UI_STRINGS.presetVolcanic },
  { id: 'frost', label: UI_STRINGS.presetFrost },
  { id: 'flat', label: UI_STRINGS.presetFlat },
];

export const WorldHubModal: React.FC<WorldHubModalProps> = ({
  open,
  initialTab = 'saved',
  lang,
  currentWorldId,
  onClose,
  onSelectWorldId,
  onWorldCreated,
  onJoinRoomCode,
}) => {
  const [tab, setTab] = useState<'saved' | 'create' | 'join'>(initialTab);
  const [worlds, setWorlds] = useState<WorldSummary[]>([]);
  const [loading, setLoading] = useState(false);

  // Create form
  const [newName, setNewName] = useState('');
  const [newSeed, setNewSeed] = useState(() => String(Math.floor(10000 + Math.random() * 89999)));
  const [newPreset, setNewPreset] = useState<WorldPreset>('balanced');
  const [newMode, setNewMode] = useState<GameMode>('survival');
  const [creating, setCreating] = useState(false);

  // Join room form
  const [roomInput, setRoomInput] = useState('');
  const [joinError, setJoinError] = useState('');
  const [joining, setJoining] = useState(false);

  const t = (entry: { en: string; ar: string }) => pickText(entry, lang);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setJoinError('');
    setLoading(true);
    fetchSavedWorlds().then((list) => {
      setWorlds(list);
      setLoading(false);
    });
  }, [open, initialTab]);

  if (!open) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creating) return;
    setCreating(true);
    const seedNum = Number(newSeed) || Math.floor(10000 + Math.random() * 89999);
    const created = await createServerWorld({
      name: newName.trim() || (lang === 'ar' ? 'عالم جديد' : 'New Realm'),
      seed: seedNum,
      preset: newPreset,
      mode: newMode,
    });
    setCreating(false);
    if (created) {
      setNewName('');
      onWorldCreated(created);
      onClose();
    }
  };

  const handleDelete = async (id: string) => {
    const nextList = await deleteServerWorld(id);
    if (nextList) setWorlds(nextList);
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = roomInput.trim().toUpperCase();
    if (clean.length < 4) {
      setJoinError(lang === 'ar' ? 'أدخل رمز غرفة صحيح' : 'Enter a valid room code');
      return;
    }
    setJoining(true);
    setJoinError('');
    const found = await lookupRoomByCode(clean);
    setJoining(false);
    if (!found) {
      setJoinError(lang === 'ar' ? 'لم يتم العثور على غرفة بهذا الرمز' : 'No world found with that room code');
      return;
    }
    onJoinRoomCode(found.roomCode);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t(UI_STRINGS.worldManager)}
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75"
    >
      <div className="w-full max-w-xl pixel-panel-gold overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b-2 border-[#0B0F0D] bg-[#121715] flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-[#FBF6EA]">
            {t(UI_STRINGS.worldManager)}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(UI_STRINGS.close)}
            className="p-1.5 pixel-btn bg-[#242C28] hover:bg-[#313D37] text-[#F5EFE2] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 py-3 flex items-center gap-2 border-b-2 border-[#0B0F0D] bg-[#141A17]">
          <button
            type="button"
            onClick={() => setTab('saved')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold pixel-btn cursor-pointer ${
              tab === 'saved' ? 'bg-[#D48A2B] text-[#121614]' : 'bg-[#1D2521] text-[#DDD5C4]'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t(UI_STRINGS.savedWorlds)}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('create')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold pixel-btn cursor-pointer ${
              tab === 'create' ? 'bg-[#D48A2B] text-[#121614]' : 'bg-[#1D2521] text-[#DDD5C4]'
            }`}
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t(UI_STRINGS.createNewWorld)}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('join')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold pixel-btn cursor-pointer ${
              tab === 'join' ? 'bg-[#1A4D49] text-[#CCFBF1]' : 'bg-[#1D2521] text-[#DDD5C4]'
            }`}
          >
            <Users className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t(UI_STRINGS.joinByCode)}</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 max-h-[64vh] overflow-y-auto sandbox-scroll">
          {tab === 'saved' && (
            <div className="space-y-2.5">
              {loading && (
                <p className="text-xs text-[#BFB6A4] py-4 text-center">
                  {lang === 'ar' ? 'جارٍ تحميل العوالم...' : 'Loading saved worlds...'}
                </p>
              )}
              {!loading && worlds.length === 0 && (
                <p className="text-sm text-[#CFC7B6] py-6 text-center">{t(UI_STRINGS.noSavedWorlds)}</p>
              )}
              {worlds.map((w) => {
                const isCurrent = w.id === currentWorldId;
                return (
                  <div
                    key={w.id}
                    className={`p-3.5 border-2 rounded-[2px] flex items-center justify-between gap-3 ${
                      isCurrent
                        ? 'bg-[#1D2722] border-[#FDE047]'
                        : 'bg-[#121815] border-[#26302B]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-base font-bold text-[#FBF6EA] truncate">
                          {w.name}
                        </span>
                        <span className="text-xs font-mono-num text-[#FDE68A]">{w.roomCode}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-[#BFB6A4]">
                        <span
                          className={`font-bold ${
                            w.mode === 'creative' ? 'text-[#5EEAD4]' : 'text-[#F59E0B]'
                          }`}
                        >
                          {w.mode === 'creative' ? t(UI_STRINGS.modeCreative) : t(UI_STRINGS.modeSurvival)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{t(UI_STRINGS.bossesLabel)}: {w.bossesDefeated}/2</span>
                        <span aria-hidden="true">·</span>
                        <span>{t(UI_STRINGS.discoveriesCount)}: {w.discoveryCount}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectWorldId(w.id);
                          onClose();
                        }}
                        className="px-3.5 py-2 pixel-btn bg-[#D48A2B] hover:bg-[#E59E3E] text-[#121614] text-xs font-extrabold cursor-pointer whitespace-nowrap"
                      >
                        {t(UI_STRINGS.loadWorld)}
                      </button>
                      {worlds.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDelete(w.id)}
                          aria-label={`${t(UI_STRINGS.deleteWorld)} ${w.name}`}
                          className="p-2 pixel-btn bg-[#3B1919] hover:bg-[#522121] text-[#FCA5A5] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'create' && (
            <form onSubmit={handleCreate} className="space-y-4">
              {/* Survival / Creative Mode Toggle */}
              <div className="space-y-1.5">
                <span className="block text-xs font-extrabold text-[#E5DEC9]">
                  {t(UI_STRINGS.gameModeLabel)}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewMode('survival')}
                    className={`py-2.5 px-3 pixel-btn flex items-center justify-center gap-2 text-xs font-extrabold cursor-pointer ${
                      newMode === 'survival'
                        ? 'bg-[#D48A2B] text-[#121614]'
                        : 'bg-[#1B221F] text-[#DDD5C4]'
                    }`}
                  >
                    <Compass className="w-4 h-4" aria-hidden="true" />
                    <span>{t(UI_STRINGS.modeSurvival)}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewMode('creative')}
                    className={`py-2.5 px-3 pixel-btn flex items-center justify-center gap-2 text-xs font-extrabold cursor-pointer ${
                      newMode === 'creative'
                        ? 'bg-[#1A4D49] text-[#CCFBF1]'
                        : 'bg-[#1B221F] text-[#DDD5C4]'
                    }`}
                  >
                    <Hammer className="w-4 h-4" aria-hidden="true" />
                    <span>{t(UI_STRINGS.modeCreative)}</span>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="world-name-input" className="block text-xs font-bold text-[#E5DEC9]">
                  {t(UI_STRINGS.worldNameLabel)}
                </label>
                <input
                  id="world-name-input"
                  type="text"
                  maxLength={48}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={lang === 'ar' ? 'مثال: مملكة النور' : 'e.g. Emerald Frontier'}
                  className="w-full px-3.5 py-2.5 pixel-slot text-sm text-[#F5EFE2] placeholder-[#7C7567] focus:outline-none focus:border-[#FDE047]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="world-seed-input" className="block text-xs font-bold text-[#E5DEC9]">
                  {t(UI_STRINGS.worldSeedLabel)}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="world-seed-input"
                    type="number"
                    value={newSeed}
                    onChange={(e) => setNewSeed(e.target.value)}
                    className="flex-1 px-3.5 py-2.5 pixel-slot text-sm font-mono-num text-[#F5EFE2] focus:outline-none focus:border-[#FDE047]"
                  />
                  <button
                    type="button"
                    onClick={() => setNewSeed(String(Math.floor(10000 + Math.random() * 89999)))}
                    aria-label="Randomize seed"
                    className="p-2.5 pixel-btn bg-[#1E2622] hover:bg-[#28332E] text-[#FDE68A] cursor-pointer"
                  >
                    <Dices className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-bold text-[#E5DEC9]">
                  {t(UI_STRINGS.worldPresetLabel)}
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setNewPreset(p.id)}
                      className={`px-3 py-2 border-2 text-xs font-bold cursor-pointer ${
                        newPreset === p.id
                          ? 'bg-[#2B2418] border-[#FDE047] text-[#FDE047]'
                          : 'bg-[#18201C] border-[#26302B] text-[#DDD5C4] hover:border-[#D4A455]/50'
                      }`}
                    >
                      {t(p.label)}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={creating}
                className="w-full py-3 pixel-btn bg-[#D48A2B] hover:bg-[#E59E3E] text-[#121614] text-sm font-extrabold cursor-pointer"
              >
                {t(UI_STRINGS.createAndEnter)}
              </button>
            </form>
          )}

          {tab === 'join' && (
            <form onSubmit={handleJoin} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="join-room-code" className="block text-xs font-bold text-[#E5DEC9]">
                  {t(UI_STRINGS.roomCodeLabel)}
                </label>
                <input
                  id="join-room-code"
                  type="text"
                  maxLength={10}
                  value={roomInput}
                  onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                  placeholder="AETHER"
                  className="w-full px-3.5 py-3 pixel-slot text-base font-mono-num tracking-widest uppercase text-[#CCFBF1] placeholder-[#6B7E7B] focus:outline-none focus:border-[#2DD4BF]"
                />
              </div>
              {joinError && <p className="text-xs font-semibold text-[#FCA5A5]">{joinError}</p>}
              <button
                type="submit"
                disabled={joining}
                className="w-full py-3 pixel-btn bg-[#1A4D49] hover:bg-[#22635E] text-[#CCFBF1] text-sm font-extrabold cursor-pointer"
              >
                {t(UI_STRINGS.joinByCode)}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
