import React from 'react';
import { ACHIEVEMENTS } from '../game/achievements';
import { DIFFICULTY_CONFIG } from '../game/constants';
import type { GamePhase, RunSnapshot, UpgradeIconKind, UpgradeOption, UpgradeRarity } from '../game/types';

interface StatusModalsProps {
  phase: GamePhase;
  wave: number;
  upgradeChoices: UpgradeOption[];
  runSnapshot: RunSnapshot | null;
  showAchievements: boolean;
  unlockedAchievementIds: string[];
  onCloseAchievements: () => void;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
  onSelectUpgrade: (id: string) => void;
}

const RARITY_STYLE: Record<UpgradeRarity, { label: string; border: string; text: string }> = {
  common: {
    label: 'شائع',
    border: 'border-[#C89B54]/45 hover:border-[#F59E0B]',
    text: 'text-[#DFC597]',
  },
  rare: {
    label: 'نادر',
    border: 'border-[#14B8A6]/65 hover:border-[#2DD4BF]',
    text: 'text-[#5EEAD4]',
  },
  legendary: {
    label: 'أسطوري',
    border: 'border-[#F59E0B]/85 hover:border-[#FDE68A]',
    text: 'text-[#FDE68A]',
  },
};

const UpgradeIcon: React.FC<{ kind: UpgradeIconKind }> = ({ kind }) => {
  switch (kind) {
    case 'sun':
      return (
        <svg viewBox="0 0 28 28" className="w-8 h-8 text-[#F59E0B]" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="14" cy="14" r="5" fill="#F59E0B" />
          <path d="M14 2v4M14 22v4M2 14h4M22 14h4M5.5 5.5l2.8 2.8M19.7 19.7l2.8 2.8M22.5 5.5l-2.8 2.8M8.3 19.7l-2.8 2.8" />
        </svg>
      );
    case 'blade':
      return (
        <svg viewBox="0 0 28 28" className="w-8 h-8 text-[#FDE68A]" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M23 5C14 5 7 12 7 21" />
          <path d="M5 23l5-5" />
          <circle cx="9" cy="19" r="2" fill="#F59E0B" />
        </svg>
      );
    case 'wind':
      return (
        <svg viewBox="0 0 28 28" className="w-8 h-8 text-[#2DD4BF]" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M4 11h14a3 3 0 1 0-3-3" />
          <path d="M4 16h18a3 3 0 1 1-3 3" />
          <path d="M6 21h9" />
        </svg>
      );
    case 'heart':
      return (
        <svg viewBox="0 0 28 28" className="w-8 h-8 text-[#14B8A6]" fill="currentColor">
          <polygon points="14,3 25,11 21,25 7,25 3,11" />
        </svg>
      );
    case 'twin':
      return (
        <svg viewBox="0 0 28 28" className="w-8 h-8 text-[#F59E0B]" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M5 10h16M16 6l5 4-5 4" />
          <path d="M5 18h16M16 14l5 4-5 4" />
        </svg>
      );
    case 'storm':
      return (
        <svg viewBox="0 0 28 28" className="w-8 h-8 text-[#67E8F9]" fill="none" stroke="currentColor" strokeWidth="2.2">
          <circle cx="14" cy="14" r="9" strokeDasharray="5 4" />
          <circle cx="14" cy="14" r="4" fill="#2DD4BF" />
        </svg>
      );
    case 'pierce':
      return (
        <svg viewBox="0 0 28 28" className="w-8 h-8 text-[#5EEAD4]" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M3 14h22M19 9l6 5-6 5" />
          <circle cx="12" cy="14" r="3" />
        </svg>
      );
    case 'crit':
      return (
        <svg viewBox="0 0 28 28" className="w-8 h-8 text-[#FEF08A]" fill="none" stroke="currentColor" strokeWidth="2.2">
          <polygon points="14,3 17,11 25,14 17,17 14,25 11,17 3,14 11,11" fill="#F59E0B" />
        </svg>
      );
    case 'siphon':
      return (
        <svg viewBox="0 0 28 28" className="w-8 h-8 text-[#2DD4BF]" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M14 4c5 6 7 10 7 14a7 7 0 1 1-14 0c0-4 2-8 7-14z" fill="#0F766E" />
          <path d="M14 12v8M10 16h8" stroke="#FDE68A" />
        </svg>
      );
    case 'magnet':
      return (
        <svg viewBox="0 0 28 28" className="w-8 h-8 text-[#C084FC]" fill="none" stroke="currentColor" strokeWidth="2.4">
          <path d="M7 7v9a7 7 0 0 0 14 0V7" />
          <path d="M5 7h4M19 7h4" stroke="#FDE68A" />
        </svg>
      );
    case 'shield':
      return (
        <svg viewBox="0 0 28 28" className="w-8 h-8 text-[#67E8F9]" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M14 3l9 4v7c0 5-3.8 8.8-9 11-5.2-2.2-9-6-9-11V7l9-4z" fill="#155E75" />
          <path d="M14 8v10" stroke="#FDE68A" />
        </svg>
      );
    case 'ricochet':
      return (
        <svg viewBox="0 0 28 28" className="w-8 h-8 text-[#FDE68A]" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M4 20l9-12 10 12" />
          <path d="M19 20h4v-4" />
          <path d="M9 5h10" stroke="#C89B54" />
        </svg>
      );
    case 'vessel':
      return (
        <svg viewBox="0 0 28 28" className="w-8 h-8 text-[#F59E0B]" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M9 5h10l-1 4c3 2 4 6 3 10-1 3-3 5-7 5s-6-2-7-5c-1-4 0-8 3-10L9 5z" fill="#78350F" />
          <circle cx="14" cy="15" r="3" fill="#2DD4BF" />
        </svg>
      );
    case 'flame':
      return (
        <svg viewBox="0 0 28 28" className="w-8 h-8 text-[#FB923C]" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M14 3c4 5 7 9 7 14a7 7 0 1 1-14 0c0-3 1.5-6 3.5-8.5 0 2.5 1.5 3.5 2.5 3.5 0-3.5 1-6.5 1-9z" fill="#EA580C" />
        </svg>
      );
    case 'trail':
      return (
        <svg viewBox="0 0 28 28" className="w-8 h-8 text-[#F97316]" fill="none" stroke="currentColor" strokeWidth="2.2">
          <circle cx="7" cy="18" r="3" fill="#F97316" />
          <circle cx="14" cy="14" r="3.5" fill="#F59E0B" />
          <circle cx="21" cy="10" r="4" fill="#FDE68A" />
        </svg>
      );
    case 'split':
      return (
        <svg viewBox="0 0 28 28" className="w-8 h-8 text-[#FDE68A]" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M4 14h9l8-7M13 14l8 7" />
          <path d="M17 7h4v4M17 21h4v-4" />
        </svg>
      );
    case 'tempo':
      return (
        <svg viewBox="0 0 28 28" className="w-8 h-8 text-[#F59E0B]" fill="none" stroke="currentColor" strokeWidth="2.2">
          <circle cx="14" cy="14" r="9" />
          <path d="M14 9v5l4 3" />
        </svg>
      );
    case 'bounty':
      return (
        <svg viewBox="0 0 28 28" className="w-8 h-8 text-[#FDE68A]" fill="none" stroke="currentColor" strokeWidth="2.2">
          <polygon points="14,4 23,14 14,24 5,14" fill="#D97706" />
          <polygon points="14,9 18,14 14,19 10,14" fill="#FEF3C7" />
        </svg>
      );
  }
};

function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export const StatusModals: React.FC<StatusModalsProps> = ({
  phase,
  wave,
  upgradeChoices,
  runSnapshot,
  showAchievements,
  unlockedAchievementIds,
  onCloseAchievements,
  onResume,
  onRestart,
  onReturnTitle,
  onSelectUpgrade,
}) => {
  if (showAchievements) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ach-modal-title"
        className="fixed inset-0 z-40 flex items-center justify-center bg-[#120D0A]/80 p-4"
      >
        <div className="w-full max-w-lg rounded-xl bg-[#1E1712] border-2 border-[#C89B54]/65 shadow-[0_24px_64px_rgba(0,0,0,0.8)] p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 id="ach-modal-title" className="font-display text-3xl font-bold text-[#FDE68A]">
                الإنجازات
              </h2>
              <p className="text-xs text-[#DFC597] mt-0.5">
                مكتمل {unlockedAchievementIds.length} من {ACHIEVEMENTS.length}
              </p>
            </div>
            <button
              type="button"
              onClick={onCloseAchievements}
              className="px-4 py-2 rounded-lg bg-[#2B211A] hover:bg-[#3A2C22] border border-[#C89B54]/45 text-xs font-bold text-[#FDF6E3] cursor-pointer"
            >
              إغلاق
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[60vh] overflow-y-auto">
            {ACHIEVEMENTS.map((ach) => {
              const unlocked = unlockedAchievementIds.includes(ach.id);
              return (
                <div
                  key={ach.id}
                  className={`p-3 rounded-lg border text-right ${
                    unlocked
                      ? 'bg-[#2A2116] border-[#F59E0B]/70'
                      : 'bg-[#17120E] border-[#C89B54]/20 opacity-65'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
                    <span className={unlocked ? 'text-[#FDE68A]' : 'text-[#DFC597]'}>{ach.title}</span>
                    <span className={unlocked ? 'text-[#2DD4BF]' : 'text-[#8C7154]'}>
                      {unlocked ? 'مفتوح' : 'مقفل'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#EBD7B4]/85 mt-1">{ach.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'paused') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-modal-title"
        className="fixed inset-0 z-30 flex items-center justify-center bg-[#120D0A]/75 p-4"
      >
        <div className="w-full max-w-sm rounded-xl bg-[#1E1712] border-2 border-[#C89B54]/60 shadow-[0_24px_60px_rgba(0,0,0,0.72)] p-7 text-center space-y-6">
          <div className="space-y-1.5">
            <h2 id="pause-modal-title" className="font-display text-3xl font-bold text-[#FDF6E3]">
              إيقاف مؤقت
            </h2>
            <p className="text-sm text-[#DFC597]">فناء الواحة بانتظار عودتك</p>
          </div>

          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={onResume}
              className="w-full py-3 px-6 rounded-lg bg-[#D97706] hover:bg-[#F59E0B] text-[#1C1612] font-extrabold border-2 border-[#FDE68A] transition-colors cursor-pointer"
            >
              متابعة اللعب
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="w-full py-2.5 px-6 rounded-lg bg-[#2B211A] hover:bg-[#3A2C22] text-[#FDF6E3] font-bold border border-[#C89B54]/45 transition-colors cursor-pointer"
            >
              إعادة اللعب
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="w-full py-2.5 px-6 rounded-lg bg-transparent hover:bg-[#2B211A]/60 text-[#DFC597] font-medium transition-colors cursor-pointer"
            >
              القائمة الرئيسية
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'upgrade') {
    const isWorldClear = wave % 5 === 0;
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="upgrade-modal-title"
        className="fixed inset-0 z-30 flex items-center justify-center bg-[#120D0A]/78 p-4"
      >
        <div className="w-full max-w-2xl rounded-xl bg-[#1E1712] border-2 border-[#C89B54]/65 shadow-[0_24px_64px_rgba(0,0,0,0.78)] p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-1.5">
            <h2 id="upgrade-modal-title" className="font-display text-3xl sm:text-4xl font-bold text-[#FDE68A]">
              {isWorldClear ? 'نصر العالم · بركة الواحة' : 'بركة الواحة'}
            </h2>
            <p className="text-sm text-[#DFC597]">
              {isWorldClear
                ? 'هزمت زعيم العالم! ستستعيد +2 صحة وتنتقل للعالم التالي بعد اختيارك.'
                : 'اكتملت الموجة بنجاح — اختر تطويراً لقواك قبل الموجة التالية'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {upgradeChoices.map((u, idx) => {
              const rStyle = RARITY_STYLE[u.rarity];
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => onSelectUpgrade(u.id)}
                  className={`group flex flex-col items-start text-right gap-3 p-4 rounded-lg bg-[#2A2018] hover:bg-[#36281D] border transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F59E0B] ${rStyle.border}`}
                >
                  <div className="w-full flex items-center justify-between">
                    <UpgradeIcon kind={u.icon} />
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <span className={rStyle.text}>{rStyle.label}</span>
                      <span className="font-mono-num text-[#C89B54]">[{idx + 1}]</span>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-base font-extrabold text-[#FDF6E3] group-hover:text-[#FDE68A]">
                      {u.title}
                    </div>
                    <div className="text-xs text-[#DFC597]">{u.subtitle}</div>
                  </div>
                  <div className="text-xs font-bold text-[#2DD4BF] pt-1 border-t border-[#C89B54]/20 w-full">
                    {u.effectText}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if ((phase === 'victory' || phase === 'defeat') && runSnapshot) {
    const isVictory = runSnapshot.outcome === 'victory';
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="end-modal-title"
        className="fixed inset-0 z-30 flex items-center justify-center bg-[#120D0A]/80 p-4"
      >
        <div className="w-full max-w-md rounded-xl bg-[#1E1712] border-2 border-[#C89B54]/65 shadow-[0_24px_64px_rgba(0,0,0,0.8)] p-7 sm:p-8 text-center space-y-6">
          <div className="space-y-2">
            <h2
              id="end-modal-title"
              className={`font-display text-4xl font-bold ${
                isVictory ? 'text-[#FDE68A]' : 'text-[#FCA5A5]'
              }`}
            >
              {isVictory ? 'نصر الواحة الأعظم' : 'انتهت المعركة'}
            </h2>
            <p className="text-sm text-[#DFC597]">
              {isVictory
                ? 'حرّرت العوالم الخمسة كلها وأنقذت نبع الواحة المقدس!'
                : `توقفت رحلتك في ${runSnapshot.worldName} — جرّب جولة جديدة وتصدَّ لقذائفهم بالسيف.`}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-lg bg-[#291F18] border border-[#C89B54]/30">
              <div className="text-[11px] text-[#C89B54] mb-1">النقاط</div>
              <div className="font-mono-num text-xl font-bold text-[#FDF6E3]">
                {runSnapshot.score.toLocaleString('en-US')}
              </div>
              {runSnapshot.isNewBest && (
                <div className="text-[11px] font-bold text-[#2DD4BF] mt-0.5">رقم قياسي</div>
              )}
            </div>

            <div className="p-3 rounded-lg bg-[#291F18] border border-[#C89B54]/30">
              <div className="text-[11px] text-[#C89B54] mb-1">
                {isVictory ? 'الزمن' : 'الموجة'}
              </div>
              <div className="font-mono-num text-xl font-bold text-[#FDE68A]">
                {isVictory
                  ? formatTime(runSnapshot.elapsedSeconds)
                  : `${runSnapshot.waveReached}/${runSnapshot.totalWaves}`}
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#291F18] border border-[#C89B54]/30">
              <div className="text-[11px] text-[#C89B54] mb-1">
                {isVictory ? 'الضرر المتلقى' : 'المهزومون'}
              </div>
              <div className="font-mono-num text-xl font-bold text-[#FDF6E3]">
                {isVictory ? runSnapshot.damageTaken : runSnapshot.enemiesDefeated}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-[#DFC597]">
            <span>أفضل نتيجة · {runSnapshot.bestScore.toLocaleString('en-US')}</span>
            <span aria-hidden="true">·</span>
            <span>الصعوبة · {DIFFICULTY_CONFIG[runSnapshot.difficulty].label}</span>
            <span aria-hidden="true">·</span>
            <span>صدّ · {runSnapshot.deflections}</span>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="w-full sm:flex-1 py-3 px-6 rounded-lg bg-[#D97706] hover:bg-[#F59E0B] text-[#1C1612] font-extrabold border-2 border-[#FDE68A] transition-colors cursor-pointer whitespace-nowrap"
            >
              العب مجدداً
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="w-full sm:w-auto py-3 px-5 rounded-lg bg-[#2B211A] hover:bg-[#3A2C22] text-[#FDF6E3] font-bold border border-[#C89B54]/45 transition-colors cursor-pointer whitespace-nowrap"
            >
              القائمة
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
