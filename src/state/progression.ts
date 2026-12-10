export interface DailyMissionsState {
  dateKey: string;
  swallowedToday: number;
  levelsClearedToday: number;
  reachedTier3Today: boolean;
  claimedSwallow: boolean;
  claimedLevels: boolean;
  claimedTier3: boolean;
}

export interface PlayerProgress {
  dewdrops: number;
  unlockedThemes: string[];
  unlockedSkins: string[];
  activeThemeId: string;
  activeSkinId: string;
  discoveredItems: string[];
  dailyStreak: number;
  lastDailyDate: string | null;
  loginDayIndex: number;
  lastLoginRewardDate: string | null;
  boardsCleared: number;
  zenPassAdsWatched: number;
  zenPassExpiresAt: number | null;
  zenPassPermanent: boolean;
  starterPackOwned: boolean;
  adConsentGiven: boolean | null;
  sfxVolume: number;
  ambientEnabled: boolean;
  bgmEnabled: boolean;
  failSoundEnabled: boolean;
  lastInterstitialAt: number;
  dailyMissions: DailyMissionsState;
}

const STORAGE_KEY = 'zen-ripple-progress-v4';

export const ZEN_PASS_24H_ADS = 5;
export const ZEN_PASS_PERM_ADS = 50;
export const LOGIN_REWARD_AMOUNTS = [20, 30, 40, 50, 65, 80, 120] as const;

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const INTERSTITIAL_COOLDOWN_MS = 3 * 60 * 1000;

export function getTodayDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateKey(now = new Date()): string {
  const prev = new Date(now.getTime() - ONE_DAY_MS);
  return getTodayDateKey(prev);
}

export function createEmptyMissions(dateKey: string): DailyMissionsState {
  return {
    dateKey,
    swallowedToday: 0,
    levelsClearedToday: 0,
    reachedTier3Today: false,
    claimedSwallow: false,
    claimedLevels: false,
    claimedTier3: false,
  };
}

export function getDefaultProgress(): PlayerProgress {
  return {
    dewdrops: 30,
    unlockedThemes: ['street-feast'],
    unlockedSkins: ['classic-hole'],
    activeThemeId: 'street-feast',
    activeSkinId: 'classic-hole',
    discoveredItems: [],
    dailyStreak: 0,
    lastDailyDate: null,
    loginDayIndex: 0,
    lastLoginRewardDate: null,
    boardsCleared: 0,
    zenPassAdsWatched: 0,
    zenPassExpiresAt: null,
    zenPassPermanent: false,
    starterPackOwned: false,
    adConsentGiven: null,
    sfxVolume: 0.75,
    ambientEnabled: false,
    bgmEnabled: true,
    failSoundEnabled: true,
    lastInterstitialAt: 0,
    dailyMissions: createEmptyMissions(getTodayDateKey()),
  };
}

export function ensureDailyMissions(progress: PlayerProgress, todayKey = getTodayDateKey()): PlayerProgress {
  if (progress.dailyMissions?.dateKey === todayKey) return progress;
  return {
    ...progress,
    dailyMissions: createEmptyMissions(todayKey),
  };
}

export function loadProgress(): PlayerProgress {
  if (typeof window === 'undefined') return getDefaultProgress();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultProgress();
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const merged = ensureDailyMissions({ ...getDefaultProgress(), ...parsed });
    if (!merged.unlockedThemes.includes('street-feast')) {
      merged.unlockedThemes = ['street-feast', ...merged.unlockedThemes];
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

export function canClaimDailyLogin(progress: PlayerProgress, todayKey = getTodayDateKey()): boolean {
  return progress.lastLoginRewardDate !== todayKey;
}

export function claimDailyLogin(
  progress: PlayerProgress,
  opts: { todayKey?: string; yesterdayKey?: string; bonusThemeId?: string } = {}
): { next: PlayerProgress; awarded: number; dayNumber: number; unlockedThemeId: string | null } {
  const todayKey = opts.todayKey ?? getTodayDateKey();
  const yesterdayKey = opts.yesterdayKey ?? getYesterdayDateKey();
  if (!canClaimDailyLogin(progress, todayKey)) {
    return { next: progress, awarded: 0, dayNumber: progress.loginDayIndex + 1, unlockedThemeId: null };
  }

  const continued = progress.lastLoginRewardDate === yesterdayKey;
  const nextIndex = progress.lastLoginRewardDate === null ? 0 : continued ? (progress.loginDayIndex + 1) % 7 : 0;
  const nextStreak = continued ? progress.dailyStreak + 1 : 1;
  const awarded = LOGIN_REWARD_AMOUNTS[nextIndex];

  let unlockedThemeId: string | null = null;
  let unlockedThemes = progress.unlockedThemes;
  if (nextIndex === 6 && opts.bonusThemeId && !unlockedThemes.includes(opts.bonusThemeId)) {
    unlockedThemeId = opts.bonusThemeId;
    unlockedThemes = [...unlockedThemes, opts.bonusThemeId];
  }

  return {
    awarded,
    dayNumber: nextIndex + 1,
    unlockedThemeId,
    next: {
      ...progress,
      dewdrops: progress.dewdrops + awarded,
      dailyStreak: nextStreak,
      loginDayIndex: nextIndex,
      lastLoginRewardDate: todayKey,
      unlockedThemes,
    },
  };
}

export function shouldShowInterstitial(progress: PlayerProgress, now = Date.now()): boolean {
  if (hasActiveZenPass(progress, now)) return false;
  if (progress.boardsCleared < 3) return false;
  if (progress.boardsCleared % 3 !== 0) return false;
  if (progress.lastInterstitialAt > 0 && now - progress.lastInterstitialAt < INTERSTITIAL_COOLDOWN_MS) {
    return false;
  }
  return true;
}

export function applyBoardCompletion(
  progress: PlayerProgress,
  opts: { baseDewdrops: number; isDaily: boolean; todayKey: string; now?: number }
): { next: PlayerProgress; awarded: number } {
  const now = opts.now ?? Date.now();
  const synced = ensureDailyMissions(progress, opts.todayKey);
  const multiplier = hasActiveZenPass(synced, now) ? 1.5 : 1;
  const awarded = Math.round(opts.baseDewdrops * multiplier);

  let dailyStreak = synced.dailyStreak;
  let lastDailyDate = synced.lastDailyDate;
  if (opts.isDaily && lastDailyDate !== opts.todayKey) {
    dailyStreak += 1;
    lastDailyDate = opts.todayKey;
  }

  return {
    awarded,
    next: {
      ...synced,
      dewdrops: synced.dewdrops + awarded,
      boardsCleared: synced.boardsCleared + 1,
      dailyStreak,
      lastDailyDate,
      dailyMissions: {
        ...synced.dailyMissions,
        levelsClearedToday: synced.dailyMissions.levelsClearedToday + 1,
      },
    },
  };
}
