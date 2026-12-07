import React, { useRef } from 'react';
import { WEAPON_DEFS } from '../game/constants';
import type { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  dashBarRef: React.RefObject<HTMLDivElement | null>;
  cleaveBarRef: React.RefObject<HTMLDivElement | null>;
  bossGhostRef: React.RefObject<HTMLDivElement | null>;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onRestart: () => void;
  onCycleWeapon: () => void;
  onVirtualMove: (dx: number, dy: number) => void;
  onVirtualFire: (active: boolean) => void;
  onTriggerDash: () => void;
  onTriggerCleave: () => void;
}

const VitalityGemSocket: React.FC<{ filled: boolean; critical: boolean }> = ({
  filled,
  critical,
}) => (
  <svg
    viewBox="0 0 28 28"
    className={`w-6 h-6 sm:w-7 sm:h-7 transition-transform duration-150 ${critical && filled ? 'scale-110' : ''}`}
    aria-hidden="true"
  >
    <polygon
      points="14,2 25,11 21,25 7,25 3,11"
      fill="#1A130F"
      stroke={filled ? '#C89B54' : '#5C4430'}
      strokeWidth="2"
    />
    {filled ? (
      <>
        <polygon points="14,5 22,12 19,22 9,22 6,12" fill={critical ? '#EF4444' : '#14B8A6'} />
        <polygon points="14,6 19,11 14,14 9,11" fill={critical ? '#FCA5A5' : '#99F6E4'} />
      </>
    ) : (
      <polygon points="14,7 20,12 18,21 10,21 8,12" fill="#2A1F18" stroke="#3F2E21" strokeWidth="1" />
    )}
  </svg>
);

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  dashBarRef,
  cleaveBarRef,
  bossGhostRef,
  onTogglePause,
  onToggleMute,
  onRestart,
  onCycleWeapon,
  onVirtualMove,
  onVirtualFire,
  onTriggerDash,
  onTriggerCleave,
}) => {
  const padOriginRef = useRef<{ x: number; y: number } | null>(null);
  const criticalHp = hud.hp <= 1;
  const activeWeapon = WEAPON_DEFS[hud.weapon];

  const handlePadDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    padOriginRef.current = {
      x: rect.left + rect.width * 0.5,
      y: rect.top + rect.height * 0.5,
    };
    handlePadMove(e);
  };

  const handlePadMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!padOriginRef.current) return;
    const dx = (e.clientX - padOriginRef.current.x) / 36;
    const dy = (e.clientY - padOriginRef.current.y) / 36;
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      onVirtualMove(dx / len, dy / len);
    } else {
      onVirtualMove(dx, dy);
    }
  };

  const handlePadUp = () => {
    padOriginRef.current = null;
    onVirtualMove(0, 0);
  };

  const bossPct = hud.bossMaxHp > 0 ? Math.max(0, Math.min(100, (hud.bossHp / hud.bossMaxHp) * 100)) : 0;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
      {/* Top Perimeter Block */}
      <div className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2 sm:gap-3">
          {/* RTL Top-Right Cluster: Vitality Sockets + Shield/Buffs + Abilities & Weapon */}
          <div className="flex flex-col gap-2 min-w-0">
            <div
              className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg bg-[#1C1612]/90 border border-[#C89B54]/45 shadow-[0_6px_18px_rgba(12,8,5,0.55)]"
              aria-label={`الصحة ${hud.hp} من ${hud.maxHp}`}
            >
              <div className="flex items-center gap-0.5 sm:gap-1">
                {Array.from({ length: hud.maxHp }).map((_, idx) => (
                  <VitalityGemSocket key={idx} filled={idx < hud.hp} critical={criticalHp} />
                ))}
              </div>
              <span className="font-mono-num text-xs font-bold text-[#EBD7B4] pr-0.5 sm:pr-1">
                {hud.hp}/{hud.maxHp}
              </span>
              {hud.shieldCharges > 0 && (
                <span className="text-xs font-bold text-[#67E8F9] pr-1 border-r border-[#C89B54]/30">
                  درع ×{hud.shieldCharges}
                </span>
              )}
            </div>

            {/* Ability & Weapon Slots (desktop/tablet) */}
            <div className="hidden sm:flex items-center gap-2 flex-wrap">
              {/* Dash Slot */}
              <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-[#1C1612]/88 border border-[#C89B54]/35">
                <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#2DD4BF] shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
                <div className="flex flex-col gap-1 min-w-[64px]">
                  <div className="flex items-center justify-between gap-2 text-[11px] leading-none text-[#EBD7B4]">
                    <span>اندفاع</span>
                    <span className="font-mono-num text-[#C89B54]">Space</span>
                  </div>
                  <div className="h-1.5 w-full rounded-sm bg-[#2D221A] overflow-hidden">
                    <div ref={dashBarRef} className="h-full w-full bg-[#14B8A6] origin-right" style={{ transform: 'scaleX(1)' }} />
                  </div>
                </div>
              </div>

              {/* Crescent Cleave Slot */}
              <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-[#1C1612]/88 border border-[#C89B54]/35">
                <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#F59E0B] shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M20 4C12 4 6 10 6 18" />
                  <path d="M4 20l4-4" />
                </svg>
                <div className="flex flex-col gap-1 min-w-[68px]">
                  <div className="flex items-center justify-between gap-2 text-[11px] leading-none text-[#EBD7B4]">
                    <span>سيف الصدّ</span>
                    <span className="font-mono-num text-[#C89B54]">E</span>
                  </div>
                  <div className="h-1.5 w-full rounded-sm bg-[#2D221A] overflow-hidden">
                    <div ref={cleaveBarRef} className="h-full w-full bg-[#F59E0B] origin-right" style={{ transform: 'scaleX(1)' }} />
                  </div>
                </div>
              </div>

              {/* Interactive Weapon Switcher Slot [Q] */}
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onCycleWeapon();
                }}
                aria-label={`تبديل السلاح — الحالي: ${activeWeapon.name}`}
                title="تبديل السلاح [Q]"
                className="pointer-events-auto flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-[#1C1612]/90 border border-[#C89B54]/45 hover:border-[#F59E0B] transition-colors cursor-pointer"
              >
                <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: activeWeapon.color }} />
                <div className="flex flex-col items-start text-right leading-none gap-0.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#FDF6E3] whitespace-nowrap">
                    <span>{activeWeapon.name}</span>
                    <span className="font-mono-num text-[#C89B54]">Q</span>
                  </div>
                  <span className="text-[10px] text-[#DFC597] whitespace-nowrap">{activeWeapon.role}</span>
                </div>
              </button>

              {/* Quiet active temporary buff status text */}
              {(hud.speedBuffActive || hud.magnetBuffActive) && (
                <div className="flex items-center gap-2 text-xs font-bold text-[#99F6E4] hud-text-shadow">
                  {hud.speedBuffActive && <span>ريح السرعة</span>}
                  {hud.speedBuffActive && hud.magnetBuffActive && <span aria-hidden="true">·</span>}
                  {hud.magnetBuffActive && <span>مغناطيس الجواهر</span>}
                </div>
              )}
            </div>
          </div>

          {/* Top-Center Cluster: World Name + Wave Progress or Boss HP Bar */}
          <div className="hidden sm:flex flex-col items-center gap-1.5">
            {hud.bossActive ? (
              <div className="min-w-[270px] px-4 py-2 rounded-lg bg-[#1C1612]/92 border border-[#D97706]/65 shadow-[0_6px_18px_rgba(12,8,5,0.6)]">
                <div className="flex items-center justify-between text-xs font-bold text-[#FDE68A] mb-1.5">
                  <span>{hud.bossName}</span>
                  <span className="font-mono-num">
                    {hud.bossHp} / {hud.bossMaxHp}
                  </span>
                </div>
                <div className="relative h-2.5 w-full rounded-sm bg-[#2C1A17] overflow-hidden border border-[#7F1D1D]/70">
                  <div
                    ref={bossGhostRef}
                    className="absolute inset-y-0 right-0 w-full bg-[#F59E0B] origin-right"
                    style={{ transform: `scaleX(${bossPct / 100})` }}
                  />
                  <div
                    className="absolute inset-y-0 right-0 bg-[#DC2626] transition-transform duration-100 origin-right"
                    style={{ width: `${bossPct}%` }}
                  />
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 px-4 py-2 rounded-lg bg-[#1C1612]/90 border border-[#C89B54]/45 shadow-[0_6px_18px_rgba(12,8,5,0.55)]">
                <span className="text-xs font-bold text-[#FDE68A] whitespace-nowrap">{hud.worldName}</span>
                <span className="text-[#C89B54]/50" aria-hidden="true">
                  ·
                </span>
                {hud.sandbox.active ? (
                  <span className="text-xs font-bold text-[#2DD4BF] whitespace-nowrap">
                    وضع الحرية · الأعداء {hud.enemiesRemaining}
                  </span>
                ) : (
                  <>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xs text-[#C89B54]">الموجة</span>
                      <span className="font-mono-num text-base font-bold text-[#FDF6E3]">
                        {hud.wave}/{hud.totalWaves}
                      </span>
                    </div>
                    <span className="text-[#C89B54]/50" aria-hidden="true">
                      ·
                    </span>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xs text-[#C89B54]">الأعداء</span>
                      <span className="font-mono-num text-base font-bold text-[#FDE68A]">
                        {hud.enemiesRemaining}
                      </span>
                    </div>
                  </>
                )}
              </div>
            )}

            {hud.waveEventLabel && !hud.sandbox.active && (
              <div className="text-xs font-bold text-[#FDE68A] hud-text-shadow">
                حدث الموجة · {hud.waveEventLabel}
              </div>
            )}

            {hud.waveBannerTimer > 0 && hud.waveBannerText && (
              <div className="px-3 py-1 text-sm font-bold text-[#FDE68A] hud-text-shadow">
                {hud.waveBannerText}
              </div>
            )}
          </div>

          {/* RTL Top-Left Cluster: Score (or Sandbox badge) + Utility Icon Buttons */}
          <div className="flex items-start gap-1.5 sm:gap-2.5 shrink-0">
            {hud.sandbox.active ? (
              <div className="flex flex-col items-end px-3 py-2 rounded-lg bg-[#1C1612]/90 border border-[#2DD4BF]/50">
                <span className="text-xs font-extrabold text-[#99F6E4] whitespace-nowrap">وضع الحرية</span>
                <span className="text-[10px] text-[#DFC597] whitespace-nowrap">بلا رقم قياسي</span>
              </div>
            ) : (
              <div className="flex flex-col items-end px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg bg-[#1C1612]/90 border border-[#C89B54]/45 shadow-[0_6px_18px_rgba(12,8,5,0.55)]">
                <div className="flex items-baseline gap-1.5 sm:gap-2">
                  {hud.combo > 1 && (
                    <span className="font-mono-num text-xs sm:text-sm font-bold text-[#2DD4BF]">
                      ×{hud.combo}
                    </span>
                  )}
                  <span
                    className="font-mono-num text-lg sm:text-2xl font-bold leading-none text-[#FDF6E3]"
                    data-testid="hud-score"
                  >
                    {hud.score.toLocaleString('en-US')}
                  </span>
                </div>
                <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-[#C89B54] mt-1">
                  <span>النقاط</span>
                  <span aria-hidden="true">·</span>
                  <span>الأفضل</span>
                  <span className="font-mono-num text-[#EBD7B4]">
                    {hud.bestScore.toLocaleString('en-US')}
                  </span>
                </div>
              </div>
            )}

            {/* Utility Icon Buttons */}
            <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                aria-label={hud.muted ? 'تشغيل الصوت' : 'كتم الصوت'}
                title={hud.muted ? 'تشغيل الصوت [M]' : 'كتم الصوت [M]'}
                className="flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#1C1612]/90 border border-[#C89B54]/45 text-[#EBD7B4] hover:border-[#F59E0B] hover:text-[#FDE68A] transition-colors cursor-pointer"
              >
                {hud.muted ? (
                  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M11 5L6 9H2v6h4l5 4V5z" />
                    <path d="M23 9l-6 6M17 9l6 6" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M11 5L6 9H2v6h4l5 4V5z" />
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  </svg>
                )}
              </button>

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTogglePause();
                }}
                aria-label="إيقاف مؤقت"
                title="إيقاف مؤقت [P]"
                className="flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#1C1612]/90 border border-[#C89B54]/45 text-[#EBD7B4] hover:border-[#F59E0B] hover:text-[#FDE68A] transition-colors cursor-pointer"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                  <rect x="6" y="5" width="4" height="14" rx="1" />
                  <rect x="14" y="5" width="4" height="14" rx="1" />
                </svg>
              </button>

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRestart();
                }}
                aria-label="إعادة اللعب"
                title="إعادة اللعب [R]"
                className="hidden sm:flex items-center justify-center w-10 h-10 rounded-lg bg-[#1C1612]/90 border border-[#C89B54]/45 text-[#EBD7B4] hover:border-[#F59E0B] hover:text-[#FDE68A] transition-colors cursor-pointer"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                  <path d="M3 3v5h5" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* Compact mobile wave & weapon strip */}
        <div className="sm:hidden flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#1C1612]/88 border border-[#C89B54]/35 text-xs text-[#FDE68A]">
          <span className="truncate">
            {hud.bossActive
              ? `${hud.bossName} · ${hud.bossHp}/${hud.bossMaxHp}`
              : hud.sandbox.active
                ? `${hud.worldName} · الأعداء ${hud.enemiesRemaining}`
                : `${hud.worldName} · ${hud.wave}/${hud.totalWaves} · أعداء ${hud.enemiesRemaining}`}
          </span>
          <button
            type="button"
            onClick={() => onCycleWeapon()}
            className="pointer-events-auto text-[11px] font-bold text-[#2DD4BF] whitespace-nowrap"
          >
            {activeWeapon.name}
          </button>
        </div>
      </div>

      {/* Achievement Unlock Notification (non-blocking corner toast) */}
      {hud.recentAchievement && (
        <div className="self-center mb-2 px-4 py-2 rounded-lg bg-[#1C1612]/95 border border-[#F59E0B] shadow-[0_10px_28px_rgba(0,0,0,0.6)] text-center">
          <div className="text-[11px] font-bold text-[#F59E0B]">إنجاز جديد</div>
          <div className="text-sm font-extrabold text-[#FDF6E3]">{hud.recentAchievement.title}</div>
        </div>
      )}

      {/* Responsive Mobile Touch Controls */}
      <div className="md:hidden flex items-end justify-between pb-1">
        <div
          onPointerDown={handlePadDown}
          onPointerMove={handlePadMove}
          onPointerUp={handlePadUp}
          onPointerCancel={handlePadUp}
          aria-label="تحريك الحارس"
          className="pointer-events-auto w-24 h-24 rounded-full bg-[#1C1612]/70 border-2 border-[#C89B54]/55 flex items-center justify-center touch-none"
        >
          <div className="w-9 h-9 rounded-full bg-[#C89B54]/60 border border-[#FDE68A]/70" />
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onPointerDown={() => onTriggerDash()}
            aria-label="اندفاع"
            className="w-12 h-12 rounded-full bg-[#0F5C66]/90 border-2 border-[#2DD4BF] text-[#FDF6E3] text-xs font-bold active:scale-95"
          >
            اندفاع
          </button>
          <button
            type="button"
            onPointerDown={() => onTriggerCleave()}
            aria-label="سيف الصدّ"
            className="w-12 h-12 rounded-full bg-[#78350F]/90 border-2 border-[#F59E0B] text-[#FDE68A] text-xs font-bold active:scale-95"
          >
            سيف
          </button>
          <button
            type="button"
            onPointerDown={() => onVirtualFire(true)}
            onPointerUp={() => onVirtualFire(false)}
            onPointerCancel={() => onVirtualFire(false)}
            aria-label="رمي الشعاع"
            className="w-14 h-14 rounded-full bg-[#D97706]/95 border-2 border-[#FDE68A] text-[#1C1612] text-xs font-extrabold active:scale-95"
          >
            رمي
          </button>
        </div>
      </div>
    </div>
  );
};
