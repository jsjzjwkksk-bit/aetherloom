import React, { useState } from 'react';
import { ENEMY_CATALOG_META, UPGRADE_CATALOG } from '../game/constants';
import type { EnemyArchetype, SandboxState, SandboxTool, WorldId } from '../game/types';
import { WORLD_ORDER, WORLD_THEMES } from '../game/worlds';

interface SandboxPanelProps {
  sandbox: SandboxState;
  worldId: WorldId;
  onSelectWorld: (id: WorldId) => void;
  onSelectTool: (tool: SandboxTool) => void;
  onSelectEnemy: (arch: EnemyArchetype) => void;
  onQuickSpawn: (arch: EnemyArchetype) => void;
  onToggleGodMode: (on: boolean) => void;
  onChangeTimeScale: (scale: number) => void;
  onToggleFreeze: (frozen: boolean) => void;
  onToggleUpgrade: (id: string) => void;
  onClearEnemies: () => void;
  onClearPillars: () => void;
}

type SandboxTab = 'enemies' | 'worlds' | 'upgrades' | 'controls';

const RARITY_LABEL: Record<string, string> = {
  common: 'شائع',
  rare: 'نادر',
  legendary: 'أسطوري',
};

export const SandboxPanel: React.FC<SandboxPanelProps> = ({
  sandbox,
  worldId,
  onSelectWorld,
  onSelectTool,
  onSelectEnemy,
  onQuickSpawn,
  onToggleGodMode,
  onChangeTimeScale,
  onToggleFreeze,
  onToggleUpgrade,
  onClearEnemies,
  onClearPillars,
}) => {
  const [open, setOpen] = useState(true);
  const [tab, setTab] = useState<SandboxTab>('enemies');

  if (!sandbox.active) return null;

  const regulars = ENEMY_CATALOG_META.filter((e) => !e.isBoss);
  const bosses = ENEMY_CATALOG_META.filter((e) => e.isBoss);

  return (
    <aside
      aria-label="أدوات وضع الحرية"
      className="fixed left-3 top-20 bottom-4 z-20 pointer-events-none flex items-start gap-2"
    >
      {/* Toggle button always reachable */}
      <button
        type="button"
        onClick={(e) => {
          e.currentTarget.blur();
          setOpen((v) => !v);
        }}
        className="pointer-events-auto px-3 py-2 rounded-lg bg-[#1C1612]/94 border border-[#C89B54]/60 text-xs font-bold text-[#FDE68A] hover:border-[#F59E0B] cursor-pointer whitespace-nowrap shadow-[0_6px_18px_rgba(0,0,0,0.55)]"
      >
        {open ? 'إخفاء القائمة' : 'أدوات الحرية'}
      </button>

      {open && (
        <div className="pointer-events-auto w-72 sm:w-80 max-h-full flex flex-col rounded-xl bg-[#1C1612]/95 border-2 border-[#C89B54]/55 shadow-[0_18px_48px_rgba(0,0,0,0.72)] overflow-hidden">
          {/* Header + Quick Tool Bar */}
          <div className="p-3 border-b border-[#C89B54]/25 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#FDE68A]">وضع الحرية</h2>
              <span className="text-[11px] text-[#DFC597]">بدون تسجيل نقاط</span>
            </div>

            {/* Active canvas click tool selector */}
            <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#120D0A]">
              {(
                [
                  { id: 'play', label: 'لعب' },
                  { id: 'spawn_enemy', label: 'عدو' },
                  { id: 'place_pillar', label: 'عمود' },
                  { id: 'erase_pillar', label: 'مسح' },
                ] as Array<{ id: SandboxTool; label: string }>
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTool(t.id)}
                  className={`py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    sandbox.tool === t.id
                      ? 'bg-[#D97706] text-[#1C1612]'
                      : 'text-[#DFC597] hover:text-[#FDF6E3]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Section Tabs */}
            <div className="grid grid-cols-4 gap-1 text-xs">
              {(
                [
                  { id: 'enemies', label: 'الأعداء' },
                  { id: 'worlds', label: 'العوالم' },
                  { id: 'upgrades', label: 'الترقيات' },
                  { id: 'controls', label: 'التحكم' },
                ] as Array<{ id: SandboxTab; label: string }>
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`py-1.5 rounded-md font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    tab === t.id
                      ? 'bg-[#2F231A] text-[#FDE68A] border border-[#C89B54]/50'
                      : 'text-[#C89B54] hover:text-[#FDF6E3]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-3 space-y-3 text-right">
            {tab === 'enemies' && (
              <>
                <p className="text-[11px] text-[#DFC597]">
                  اختر عدواً ثم انقر في أي مكان بالساحة لإنشائه، أو استخدم الإنشاء السريع.
                </p>

                <button
                  type="button"
                  onClick={() => onQuickSpawn(sandbox.selectedEnemy)}
                  className="w-full py-2 px-3 rounded-lg bg-[#D97706] hover:bg-[#F59E0B] text-[#1C1612] text-xs font-extrabold cursor-pointer"
                >
                  إنشاء العدو المحدد فوراً
                </button>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-[#C89B54]">الأعداء (14)</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {regulars.map((item) => (
                      <button
                        key={item.archetype}
                        type="button"
                        onClick={() => onSelectEnemy(item.archetype)}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-bold text-right border transition-colors cursor-pointer truncate ${
                          sandbox.selectedEnemy === item.archetype
                            ? 'bg-[#3A291B] border-[#F59E0B] text-[#FDE68A]'
                            : 'bg-[#261D16] border-[#C89B54]/25 text-[#EBD7B4] hover:border-[#C89B54]/60'
                        }`}
                      >
                        {item.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5 pt-1">
                  <div className="text-[11px] font-bold text-[#FCA5A5]">الزعماء (5)</div>
                  <div className="flex flex-col gap-1.5">
                    {bosses.map((item) => (
                      <button
                        key={item.archetype}
                        type="button"
                        onClick={() => onSelectEnemy(item.archetype)}
                        className={`px-3 py-2 rounded-md text-xs font-bold text-right border transition-colors cursor-pointer ${
                          sandbox.selectedEnemy === item.archetype
                            ? 'bg-[#451A1A] border-[#F87171] text-[#FEF08A]'
                            : 'bg-[#291918] border-[#DC2626]/35 text-[#FCA5A5] hover:border-[#F87171]'
                        }`}
                      >
                        {item.name}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {tab === 'worlds' && (
              <div className="space-y-2">
                <p className="text-[11px] text-[#DFC597]">
                  بدّل بين العوالم الخمسة فوراً مع تغيير الإضاءة والموسيقى والأعمدة.
                </p>
                {WORLD_ORDER.map((wid, idx) => {
                  const theme = WORLD_THEMES[wid];
                  const active = worldId === wid;
                  return (
                    <button
                      key={wid}
                      type="button"
                      onClick={() => onSelectWorld(wid)}
                      className={`w-full p-2.5 rounded-lg border text-right transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#36271A] border-[#F59E0B] text-[#FDE68A]'
                          : 'bg-[#261D16] border-[#C89B54]/25 text-[#EBD7B4] hover:border-[#C89B54]/60'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-extrabold">
                        <span>{theme.name}</span>
                        <span className="font-mono-num text-[#C89B54]">0{idx + 1}</span>
                      </div>
                      <div className="text-[11px] text-[#DFC597]/85 mt-0.5">{theme.subtitle}</div>
                    </button>
                  );
                })}
              </div>
            )}

            {tab === 'upgrades' && (
              <div className="space-y-2">
                <p className="text-[11px] text-[#DFC597]">
                  فعّل أو أزل أي ترقية مباشرة ({sandbox.activeUpgradeIds.length}/{UPGRADE_CATALOG.length}).
                </p>
                <div className="space-y-1.5">
                  {UPGRADE_CATALOG.map((u) => {
                    const active = sandbox.activeUpgradeIds.includes(u.id);
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => onToggleUpgrade(u.id)}
                        className={`w-full p-2 rounded-lg border text-right transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#12383B] border-[#2DD4BF] text-[#FDF6E3]'
                            : 'bg-[#261D16] border-[#C89B54]/25 text-[#DFC597] hover:border-[#C89B54]/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-bold">
                          <span className="truncate">{u.title}</span>
                          <span className="text-[10px] text-[#C89B54] shrink-0">
                            {RARITY_LABEL[u.rarity]} · {active ? 'مفعّل' : 'إضافة'}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#EBD7B4]/80 mt-0.5">{u.effectText}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === 'controls' && (
              <div className="space-y-3.5">
                {/* Simulation Toggles */}
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => onToggleGodMode(!sandbox.godMode)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-xs font-bold cursor-pointer ${
                      sandbox.godMode
                        ? 'bg-[#12383B] border-[#2DD4BF] text-[#99F6E4]'
                        : 'bg-[#261D16] border-[#C89B54]/30 text-[#EBD7B4]'
                    }`}
                  >
                    <span>صحة لا نهائية</span>
                    <span>{sandbox.godMode ? 'مفعّل' : 'متوقف'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleFreeze(!sandbox.freezeEnemies)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-xs font-bold cursor-pointer ${
                      sandbox.freezeEnemies
                        ? 'bg-[#3A291B] border-[#F59E0B] text-[#FDE68A]'
                        : 'bg-[#261D16] border-[#C89B54]/30 text-[#EBD7B4]'
                    }`}
                  >
                    <span>تجميد الأعداء</span>
                    <span>{sandbox.freezeEnemies ? 'مجمّد' : 'نشط'}</span>
                  </button>
                </div>

                {/* Time Scale Slider */}
                <div className="p-2.5 rounded-lg bg-[#261D16] border border-[#C89B54]/25 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-[#EBD7B4]">
                    <span>سرعة اللعب</span>
                    <span className="font-mono-num text-[#FDE68A]">{sandbox.timeScale.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.25}
                    max={3}
                    step={0.25}
                    value={sandbox.timeScale}
                    aria-label="سرعة اللعب"
                    onChange={(e) => onChangeTimeScale(Number(e.target.value))}
                    className="w-full accent-[#F59E0B] cursor-pointer"
                  />
                  <div className="flex items-center justify-between gap-1">
                    {[0.25, 0.5, 1, 2, 3].map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => onChangeTimeScale(spd)}
                        className={`flex-1 py-1 rounded text-[11px] font-mono-num font-bold cursor-pointer ${
                          Math.abs(sandbox.timeScale - spd) < 0.01
                            ? 'bg-[#D97706] text-[#1C1612]'
                            : 'bg-[#1A130E] text-[#DFC597]'
                        }`}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>
                </div>

                {/* Builder & Arena Cleanup */}
                <div className="space-y-2 pt-1 border-t border-[#C89B54]/20">
                  <div className="text-[11px] text-[#DFC597]">
                    الأعمدة المضافة: <span className="font-mono-num text-[#FDE68A]">{sandbox.customPillarCount}</span>
                  </div>
                  <button
                    type="button"
                    onClick={onClearEnemies}
                    className="w-full py-2 px-3 rounded-lg bg-[#7F1D1D] hover:bg-[#991B1B] text-[#FDF6E3] text-xs font-bold cursor-pointer"
                  >
                    حذف كل الأعداء
                  </button>
                  <button
                    type="button"
                    onClick={onClearPillars}
                    className="w-full py-2 px-3 rounded-lg bg-[#2B211A] hover:bg-[#3A2C22] border border-[#C89B54]/40 text-[#EBD7B4] text-xs font-bold cursor-pointer"
                  >
                    مسح الأعمدة المضافة
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </aside>
  );
};
