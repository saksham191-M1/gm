import { useState } from 'react';
import { BookOpen, CalendarDays, Check, Crown, Droplets, Gift, Lock, Play, ShieldCheck, Sparkles, X } from 'lucide-react';
import { DIORAMA_THEMES, RIPPLE_SKINS } from '../game/themes';
import {
  LOGIN_REWARD_AMOUNTS,
  ZEN_PASS_24H_ADS,
  ZEN_PASS_PERM_ADS,
  canClaimDailyLogin,
  hasActiveZenPass,
  type PlayerProgress,
} from '../state/progression';

export type SanctuaryTab = 'themes' | 'skins' | 'daily' | 'zenpass' | 'journal';

interface SanctuaryModalProps {
  progress: PlayerProgress;
  adAvailable: boolean;
  initialTab?: SanctuaryTab;
  onClose: () => void;
  onSelectTheme: (id: string) => void;
  onUnlockTheme: (id: string, cost: number) => void;
  onSelectSkin: (id: string) => void;
  onUnlockSkin: (id: string, cost: number) => void;
  onWatchZenPassAd: () => void;
  onInstantBuyZenPass: () => void;
  onBuyStarterPack: () => void;
  onClaimDailyLogin: () => void;
  onDoubleDailyLoginAd: () => void;
  onClaimMission: (mission: 'swallow' | 'levels' | 'tier3') => void;
}

export function SanctuaryModal({
  progress,
  adAvailable,
  initialTab = 'themes',
  onClose,
  onSelectTheme,
  onUnlockTheme,
  onSelectSkin,
  onUnlockSkin,
  onWatchZenPassAd,
  onInstantBuyZenPass,
  onBuyStarterPack,
  onClaimDailyLogin,
  onDoubleDailyLoginAd,
  onClaimMission,
}: SanctuaryModalProps) {
  const [tab, setTab] = useState<SanctuaryTab>(initialTab);
  const zenPassActive = hasActiveZenPass(progress);
  const canClaimToday = canClaimDailyLogin(progress);

  const allItems = DIORAMA_THEMES.flatMap((t) =>
    t.items.map((item) => ({ ...item, themeName: t.name }))
  );

  const m = progress.dailyMissions;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-3xl bg-white/94 backdrop-blur-xl shadow-2xl border border-white overflow-hidden text-slate-800">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/70">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-semibold text-slate-900">Sanctuary</h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
              <Droplets className="w-3.5 h-3.5 text-amber-600" />
              {progress.dewdrops} Treats
            </span>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition"
            aria-label="Close Sanctuary"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1.5 px-6 pt-3 pb-2 bg-slate-50/70 border-b border-slate-200/60 overflow-x-auto">
          {[
            { id: 'daily', label: canClaimToday ? 'Daily & Missions •' : 'Daily & Missions' },
            { id: 'themes', label: 'Dioramas' },
            { id: 'skins', label: 'Cursors & Skins' },
            ...(adAvailable || import.meta.env.VITE_ENABLE_REAL_BILLING === 'true'
              ? [{ id: 'zenpass', label: 'Zen Pass & Shop' }]
              : []),
            { id: 'journal', label: `Journal (${progress.discoveredItems.length}/${allItems.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as SanctuaryTab)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                tab === t.id
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {tab === 'daily' && (
            <div className="space-y-5">
              {/* 7-Day Login Calendar */}
              <div className="rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50 p-4 border border-amber-200/70">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="w-4 h-4 text-amber-600" />
                    <h3 className="text-sm font-bold text-slate-900">7-Day Login Calendar</h3>
                  </div>
                  <span className="text-xs font-semibold text-amber-800">
                    Streak: {progress.dailyStreak}d
                  </span>
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                  {LOGIN_REWARD_AMOUNTS.map((amt, idx) => {
                    const isClaimed = !canClaimToday && idx <= progress.loginDayIndex;
                    const isPast = canClaimToday && progress.lastLoginRewardDate !== null && idx <= progress.loginDayIndex;
                    const isToday = canClaimToday && ((progress.lastLoginRewardDate === null && idx === 0) || (progress.lastLoginRewardDate !== null && idx === (progress.loginDayIndex + 1) % 7));
                    return (
                      <div
                        key={idx}
                        className={`rounded-xl p-2 text-center border text-xs ${
                          isToday
                            ? 'bg-amber-500 text-white border-amber-600 shadow-sm'
                            : isClaimed || isPast
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-white/85 text-slate-600 border-slate-200'
                        }`}
                      >
                        <div className="font-bold">Day {idx + 1}</div>
                        <div className="mt-1 font-semibold">+{amt}</div>
                        {idx === 6 && <div className="text-[10px]">+Theme</div>}
                      </div>
                    );
                  })}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {canClaimToday ? (
                    <button
                      onClick={onClaimDailyLogin}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-white hover:bg-amber-600 transition"
                    >
                      <Gift className="w-3.5 h-3.5" />
                      Claim Today&apos;s Reward
                    </button>
                  ) : (
                    <>
                      <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-100 px-3 py-2 text-xs font-semibold text-emerald-800">
                        <Check className="w-3.5 h-3.5" />
                        Today Claimed
                      </span>
                      {adAvailable && (
                        <button
                          onClick={onDoubleDailyLoginAd}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 transition"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          Double Today&apos;s Reward (Ad)
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Daily Missions */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-bold text-slate-900">Daily Missions</h3>
                {[
                  {
                    id: 'swallow' as const,
                    title: 'Swallow 20 Food Items',
                    current: Math.min(20, m.swallowedToday),
                    target: 20,
                    reward: 35,
                    claimed: m.claimedSwallow,
                  },
                  {
                    id: 'levels' as const,
                    title: 'Clear 2 Feast Levels',
                    current: Math.min(2, m.levelsClearedToday),
                    target: 2,
                    reward: 50,
                    claimed: m.claimedLevels,
                  },
                  {
                    id: 'tier3' as const,
                    title: 'Reach Size Tier 3',
                    current: m.reachedTier3Today ? 1 : 0,
                    target: 1,
                    reward: 40,
                    claimed: m.claimedTier3,
                  },
                ].map((mission) => {
                  const ready = mission.current >= mission.target && !mission.claimed;
                  return (
                    <div
                      key={mission.id}
                      className="rounded-2xl border border-slate-200 bg-white p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
                          <span>{mission.title}</span>
                          <span>
                            {mission.current}/{mission.target}
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full bg-teal-500 transition-all"
                            style={{ width: `${(mission.current / mission.target) * 100}%` }}
                          />
                        </div>
                      </div>
                      {mission.claimed ? (
                        <span className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-500">
                          Claimed
                        </span>
                      ) : (
                        <button
                          disabled={!ready}
                          onClick={() => onClaimMission(mission.id)}
                          className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                            ready
                              ? 'bg-amber-500 text-white hover:bg-amber-600'
                              : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          +{mission.reward} Treats
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'themes' && (
            <div className="grid sm:grid-cols-2 gap-3">
              {DIORAMA_THEMES.map((theme) => {
                const unlocked = progress.unlockedThemes.includes(theme.id);
                const active = progress.activeThemeId === theme.id;
                const canAfford = progress.dewdrops >= theme.unlockCost;
                return (
                  <div
                    key={theme.id}
                    className={`rounded-2xl p-4 border transition ${
                      active ? 'border-teal-500 bg-teal-50/50' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div
                      className="h-14 rounded-xl mb-3 border border-black/5"
                      style={{
                        background: `radial-gradient(circle at 40% 40%, ${theme.bgInner}, ${theme.bgOuter})`,
                      }}
                    />
                    <h3 className="font-semibold text-sm text-slate-900">{theme.name}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">{theme.subtitle}</p>
                    <div className="mt-3">
                      {unlocked ? (
                        <button
                          onClick={() => onSelectTheme(theme.id)}
                          className={`w-full py-2 rounded-xl text-xs font-semibold transition ${
                            active
                              ? 'bg-teal-600 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {active ? 'Active Diorama' : 'Enter Diorama'}
                        </button>
                      ) : (
                        <button
                          disabled={!canAfford}
                          onClick={() => onUnlockTheme(theme.id, theme.unlockCost)}
                          className={`w-full py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition ${
                            canAfford
                              ? 'bg-amber-500 text-white hover:bg-amber-600'
                              : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          <Lock className="w-3.5 h-3.5" />
                          Unlock · {theme.unlockCost} Treats
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'skins' && (
            <div className="grid sm:grid-cols-2 gap-3">
              {RIPPLE_SKINS.map((skin) => {
                const unlocked = progress.unlockedSkins.includes(skin.id);
                const active = progress.activeSkinId === skin.id;
                const canAfford = progress.dewdrops >= skin.unlockCost;
                return (
                  <div
                    key={skin.id}
                    className={`rounded-2xl p-4 border flex items-center justify-between gap-3 ${
                      active ? 'border-teal-500 bg-teal-50/50' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-11 h-11 rounded-full shrink-0 shadow-inner border border-white"
                        style={{
                          background: `radial-gradient(circle, ${skin.coreColor}, ${skin.midColor}, ${skin.glowColor})`,
                        }}
                      />
                      <div>
                        <h3 className="font-semibold text-sm text-slate-900">{skin.name}</h3>
                        <p className="text-xs text-slate-500">
                          {unlocked ? 'Owned' : `${skin.unlockCost} Treats`}
                        </p>
                      </div>
                    </div>
                    {unlocked ? (
                      <button
                        onClick={() => onSelectSkin(skin.id)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold ${
                          active
                            ? 'bg-teal-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {active ? 'Equipped' : 'Equip'}
                      </button>
                    ) : (
                      <button
                        disabled={!canAfford}
                        onClick={() => onUnlockSkin(skin.id, skin.unlockCost)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold ${
                          canAfford
                            ? 'bg-amber-500 text-white hover:bg-amber-600'
                            : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        Unlock
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'zenpass' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-gradient-to-br from-teal-50 via-emerald-50 to-amber-50 p-5 border border-teal-200/70">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Crown className="w-5 h-5 text-amber-500" />
                    <h3 className="font-semibold text-slate-900">Zen Pass &amp; Remove Ads</h3>
                  </div>
                  <span
                    className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                      zenPassActive
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white text-slate-600 border border-slate-200'
                    }`}
                  >
                    {progress.zenPassPermanent
                      ? 'Permanent Active'
                      : zenPassActive
                      ? '24h Pass Active'
                      : 'Not Active'}
                  </span>
                </div>

                <p className="mt-2 text-sm text-slate-600">
                  Enjoy <strong>Zero Forced Ads</strong> and <strong>Permanent 1.5× Treats</strong>.
                  Optional rewarded ads stay available whenever you want extra boosts.
                </p>

                {adAvailable && (
                  <div className="mt-4 space-y-2">
                    <div className="flex justify-between text-xs font-medium text-slate-700">
                      <span>Ad Credentials Collected</span>
                      <span>
                        {Math.min(progress.zenPassAdsWatched, ZEN_PASS_PERM_ADS)} / {ZEN_PASS_PERM_ADS} Ads
                      </span>
                    </div>
                    <div className="h-3 w-full rounded-full bg-white/80 overflow-hidden border border-teal-200/60">
                      <div
                        className="h-full bg-gradient-to-r from-teal-500 to-emerald-500 transition-all"
                        style={{
                          width: `${Math.min(
                            100,
                            (progress.zenPassAdsWatched / ZEN_PASS_PERM_ADS) * 100
                          )}%`,
                        }}
                      />
                    </div>
                    <div className="flex justify-between text-[11px] text-slate-500">
                      <span>{ZEN_PASS_24H_ADS} Ads → 24-Hour Zen Pass</span>
                      <span>{ZEN_PASS_PERM_ADS} Ads → Permanent Zen Pass</span>
                    </div>
                  </div>
                )}

                {!progress.zenPassPermanent && (
                  <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
                    {adAvailable && (
                      <button
                        onClick={onWatchZenPassAd}
                        className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 transition shadow-sm"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        Watch Ad (+1 Credential)
                      </button>
                    )}
                    {import.meta.env.VITE_ENABLE_REAL_BILLING === 'true' && (
                      <button
                        onClick={onInstantBuyZenPass}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 transition"
                      >
                        <Sparkles className="w-4 h-4 text-amber-500" />
                        Remove Ads (₹49 / $1.99)
                      </button>
                    )}
                  </div>
                )}
              </div>

              {import.meta.env.VITE_ENABLE_REAL_BILLING === 'true' && !progress.starterPackOwned && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="font-semibold text-sm text-slate-900">Starter Pack Bundle</h4>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Unlocks all Diorama themes + Permanent Remove Ads + 150 Bonus Treats.
                    </p>
                  </div>
                  <button
                    onClick={onBuyStarterPack}
                    className="shrink-0 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-white hover:bg-amber-600 transition"
                  >
                    Starter Pack (₹99 / $2.99)
                  </button>
                </div>
              )}

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-800">Privacy &amp; Data Notice:</strong> Your game
                  progress, streaks, and sound preferences are saved locally on your device. Rewarded
                  and interstitial ads are only loaded when a real platform SDK is active and consent
                  is provided.{' '}
                  <a
                    href="./privacy.html"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-teal-700 underline hover:text-teal-800"
                  >
                    Read Privacy Policy
                  </a>
                </div>
              </div>
            </div>
          )}

          {tab === 'journal' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {allItems.map((item) => {
                const found = progress.discoveredItems.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl p-3 border flex items-center gap-2.5 ${
                      found ? 'bg-white border-slate-200' : 'bg-slate-50 border-slate-100 opacity-60'
                    }`}
                  >
                    <div
                      className="w-7 h-7 rounded-full shrink-0 border border-black/10 flex items-center justify-center"
                      style={{ backgroundColor: found ? item.color : '#cbd5e1' }}
                    >
                      {found ? (
                        <Check className="w-3.5 h-3.5 text-white drop-shadow" />
                      ) : (
                        <BookOpen className="w-3.5 h-3.5 text-slate-500" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 truncate">
                        {found ? item.label : 'Undiscovered'}
                      </p>
                      <p className="text-[10px] text-slate-500 truncate">{item.themeName}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
