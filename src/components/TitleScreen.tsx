import React from 'react';
import { ACHIEVEMENTS } from '../game/achievements';
import { DIFFICULTY_CONFIG } from '../game/constants';
import type { DifficultyId } from '../game/types';

interface TitleScreenProps {
  bestScore: number;
  muted: boolean;
  difficulty: DifficultyId;
  unlockedAchievementsCount: number;
  onStart: () => void;
  onStartSandbox: () => void;
  onChangeDifficulty: (d: DifficultyId) => void;
  onOpenAchievements: () => void;
  onToggleMute: () => void;
}

const DIFFICULTIES: DifficultyId[] = ['easy', 'normal', 'nightmare'];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  bestScore,
  muted,
  difficulty,
  unlockedAchievementsCount,
  onStart,
  onStartSandbox,
  onChangeDifficulty,
  onOpenAchievements,
  onToggleMute,
}) => {
  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-6 sm:p-10 md:p-14">
      {/* Top utility row: Achievements trigger + Sound toggle */}
      <div className="flex items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenAchievements();
          }}
          className="pointer-events-auto flex items-center gap-2 px-3.5 h-11 rounded-lg bg-[#1C1612]/90 border border-[#C89B54]/50 text-sm font-bold text-[#FDF6E3] hover:border-[#F59E0B] hover:text-[#FDE68A] transition-colors cursor-pointer whitespace-nowrap"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#F59E0B]" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M12 2l3 6 6.5 1-4.8 4.6 1.2 6.4L12 17l-5.9 3 1.2-6.4L2.5 9 9 8l3-6z" />
          </svg>
          <span>الإنجازات</span>
          <span className="font-mono-num text-xs text-[#C89B54]">
            {unlockedAchievementsCount}/{ACHIEVEMENTS.length}
          </span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
          className="pointer-events-auto flex items-center justify-center w-11 h-11 rounded-lg bg-[#1C1612]/90 border border-[#C89B54]/50 text-[#FDF6E3] hover:border-[#F59E0B] hover:text-[#FDE68A] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B]"
        >
          {muted ? (
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <path d="M23 9l-6 6M17 9l6 6" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
            </svg>
          )}
        </button>
      </div>

      {/* Main focal lockup anchored in RTL right-third negative space */}
      <div className="flex flex-1 items-center justify-start">
        <div className="pointer-events-auto max-w-md w-full flex flex-col items-start text-right gap-5">
          {/* Bespoke inline SVG Arabian Sun & Crescent Crest Emblem */}
          <svg viewBox="0 0 160 72" className="w-36 h-16 shrink-0" aria-hidden="true">
            <path d="M12 36 H54 M106 36 H148" stroke="#C89B54" strokeWidth="2" strokeLinecap="round" />
            <circle cx="12" cy="36" r="3" fill="#F59E0B" />
            <circle cx="148" cy="36" r="3" fill="#F59E0B" />
            <g transform="translate(80 36)">
              <rect x="-19" y="-19" width="38" height="38" fill="#1C1612" stroke="#C89B54" strokeWidth="2.4" />
              <rect
                x="-19"
                y="-19"
                width="38"
                height="38"
                transform="rotate(45)"
                fill="#1C1612"
                stroke="#F59E0B"
                strokeWidth="2.4"
              />
              <polygon points="0,-13 13,0 0,13 -13,0" fill="#158B94" stroke="#67E8F9" strokeWidth="1.5" />
              <path d="M-3 -7 A7 7 0 1 0 7 3 A5.5 5.5 0 1 1 -3 -7 Z" fill="#FDE68A" />
            </g>
          </svg>

          {/* Title & concise framing line */}
          <div className="space-y-2.5">
            <h1 className="font-display text-5xl sm:text-6xl font-bold tracking-tight text-[#FDF6E3] leading-tight hud-text-shadow">
              حارس الواحة
            </h1>
            <p className="text-base sm:text-lg text-[#EBD7B4] leading-relaxed max-w-sm hud-text-shadow">
              خُض 5 عوالم و25 موجة ضد أرواح الرمال والزعماء بسيف الهلال وأسلحة الصحراء.
            </p>
          </div>

          {/* Segmented Difficulty Selector */}
          <div
            role="group"
            aria-label="مستوى الصعوبة"
            className="flex items-center gap-1 p-1 rounded-lg bg-[#1C1612]/92 border border-[#C89B54]/45"
          >
            {DIFFICULTIES.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onChangeDifficulty(d)}
                className={`px-4 py-1.5 rounded-md text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  difficulty === d
                    ? 'bg-[#D97706] text-[#1C1612]'
                    : 'text-[#DFC597] hover:text-[#FDF6E3]'
                }`}
              >
                {DIFFICULTY_CONFIG[d].label}
              </button>
            ))}
          </div>

          {/* Primary Start CTA + Sandbox Mode CTA */}
          <div className="flex flex-col items-start gap-4 pt-1">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                data-start="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onStart();
                }}
                className="px-9 py-3.5 rounded-lg bg-[#D97706] hover:bg-[#F59E0B] active:translate-y-0.5 text-[#1C1612] text-lg font-extrabold border-2 border-[#FDE68A] shadow-[0_5px_0_#78350F,0_12px_28px_rgba(0,0,0,0.45)] transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FDE68A]"
              >
                ابدأ اللعب
              </button>

              <button
                type="button"
                data-sandbox="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onStartSandbox();
                }}
                className="px-6 py-3.5 rounded-lg bg-[#1C1612]/92 hover:bg-[#2B211A] text-[#FDE68A] text-base font-bold border-2 border-[#C89B54]/65 hover:border-[#F59E0B] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                وضع الحرية
              </button>
            </div>

            {bestScore > 0 && (
              <div className="flex items-center gap-2 text-sm text-[#DFC597] hud-text-shadow">
                <span>أفضل نتيجة</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num font-bold text-[#FDE68A] text-base">
                  {bestScore.toLocaleString('en-US')}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Flat borderless control hint line in bottom safe margin */}
      <div className="flex items-center justify-center">
        <p className="text-xs sm:text-sm text-[#EBD7B4]/90 text-center hud-text-shadow tracking-wide">
          WASD للحركة · النقر أو J للرمي · E أو كليك يمين لسيف الصدّ · Space للاندفاع · Q لتبديل السلاح · P للإيقاف
        </p>
      </div>
    </div>
  );
};
