export interface PlayerProgress {
  dewdrops: number;
  unlockedThemes: string[];
  unlockedSkins: string[];
  activeThemeId: string;
  activeSkinId: string;
  discoveredItems: string[];
  dailyStreak: number;
  lastDailyDate: string | null;
  boardsCleared: number;
  zenPassAdsWatched: number;
  zenPassExpiresAt: number | null;
  zenPassPermanent: boolean;
  sfxVolume: number;
  ambientEnabled: boolean;
  bgmEnabled: boolean;
}

const STORAGE_KEY = 'zen-ripple-progress-v3';

export const ZEN_PASS_24H_ADS = 5;
export const ZEN_PASS_PERM_ADS = 15;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export function getDefaultProgress(): PlayerProgress {
  return {
    dewdrops: 30,
    unlockedThemes: ['hathi-feast'],
    unlockedSkins: ['classic-hole'],
    activeThemeId: 'hathi-feast',
    activeSkinId: 'classic-hole',
    discoveredItems: [],
    dailyStreak: 0,
    lastDailyDate: null,
    boardsCleared: 0,
    zenPassAdsWatched: 0,
    zenPassExpiresAt: null,
    zenPassPermanent: false,
    sfxVolume: 0.75,
    ambientEnabled: false,
    bgmEnabled: true,
  };
}

export function loadProgress(): PlayerProgress {
  if (typeof window === 'undefined') return getDefaultProgress();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultProgress();
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const merged = { ...getDefaultProgress(), ...parsed };
    if (!merged.unlockedThemes.includes('hathi-feast')) {
      merged.unlockedThemes = ['hathi-feast', ...merged.unlockedThemes];
    }
    if (!merged.unlockedSkins.includes('classic-hole')) {
      merged.unlockedSkins = ['classic-hole', ...merged.unlockedSkins];
    }
    return merged;
  } catch {
    return getDefaultProgress();
  }
}

export function saveProgress(progress: PlayerProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export function hasActiveZenPass(progress: PlayerProgress, now = Date.now()): boolean {
  if (progress.zenPassPermanent) return true;
  if (progress.zenPassExpiresAt && progress.zenPassExpiresAt > now) return true;
  return false;
}

export function recordZenPassAdWatch(progress: PlayerProgress, now = Date.now()): PlayerProgress {
  const nextCount = progress.zenPassAdsWatched + 1;
  let expiresAt = progress.zenPassExpiresAt;
  let permanent = progress.zenPassPermanent;

  if (nextCount >= ZEN_PASS_PERM_ADS) {
    permanent = true;
  } else if (nextCount === ZEN_PASS_24H_ADS || (nextCount > ZEN_PASS_24H_ADS && nextCount % ZEN_PASS_24H_ADS === 0)) {
    const base = expiresAt && expiresAt > now ? expiresAt : now;
    expiresAt = base + ONE_DAY_MS;
  }

  return {
    ...progress,
    zenPassAdsWatched: nextCount,
    zenPassExpiresAt: expiresAt,
    zenPassPermanent: permanent,
  };
}

export function shouldShowInterstitial(progress: PlayerProgress, now = Date.now()): boolean {
  if (hasActiveZenPass(progress, now)) return false;
  if (progress.boardsCleared < 3) return false;
  return progress.boardsCleared % 3 === 0;
}

export function getTodayDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function applyBoardCompletion(
  progress: PlayerProgress,
  opts: { baseDewdrops: number; isDaily: boolean; todayKey: string; now?: number }
): { next: PlayerProgress; awarded: number } {
  const now = opts.now ?? Date.now();
  const multiplier = hasActiveZenPass(progress, now) ? 2 : 1;
  const awarded = opts.baseDewdrops * multiplier;

  let dailyStreak = progress.dailyStreak;
  let lastDailyDate = progress.lastDailyDate;
  if (opts.isDaily && lastDailyDate !== opts.todayKey) {
    dailyStreak += 1;
    lastDailyDate = opts.todayKey;
  }

  return {
    awarded,
    next: {
      ...progress,
      dewdrops: progress.dewdrops + awarded,
      boardsCleared: progress.boardsCleared + 1,
      dailyStreak,
      lastDailyDate,
    },
  };
}
