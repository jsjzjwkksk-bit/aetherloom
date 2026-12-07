import { ACHIEVEMENTS_STORAGE_KEY } from './constants';
import type { AchievementDef } from './types';

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_blood',
    title: 'أول نصر في الرمال',
    description: 'اهزم أول 10 أعداء في معركة واحدة',
  },
  {
    id: 'deflect_master',
    title: 'سيد الصدّ',
    description: 'اصدّ 5 قذائف للأعداء بسيف الهلال في جولة واحدة',
  },
  {
    id: 'combo_legend',
    title: 'سلسلة ذهبية',
    description: 'اصل إلى مضاعف نقاط ×10',
  },
  {
    id: 'flawless_wave',
    title: 'بلا خدش',
    description: 'أكمل موجة كاملة دون تلقي أي ضرر',
  },
  {
    id: 'slay_sovereign',
    title: 'قاهر السلطان',
    description: 'اهزم سلطان العاصفة في فناء الواحة',
  },
  {
    id: 'slay_pharaoh',
    title: 'كاسر اللعنة',
    description: 'اهزم فرعون الظلال في مقبرة الفراعنة',
  },
  {
    id: 'slay_crystal',
    title: 'محطّم البلّور',
    description: 'اهزم أمير البلّور في كهف البلّور',
  },
  {
    id: 'grand_champion',
    title: 'حارس الواحة الأعظم',
    description: 'أكمل العوالم الخمسة كلها بنجاح',
  },
];

export function loadUnlockedAchievements(): string[] {
  try {
    const raw = window.localStorage.getItem(ACHIEVEMENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveUnlockedAchievements(ids: string[]): void {
  try {
    window.localStorage.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage issues
  }
}
