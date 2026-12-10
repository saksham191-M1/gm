import { useState } from 'react';
import { BookOpen, Check, Crown, Droplets, Lock, Play, Sparkles, X } from 'lucide-react';
import { DIORAMA_THEMES, RIPPLE_SKINS } from '../game/themes';
import {
  ZEN_PASS_24H_ADS,
  ZEN_PASS_PERM_ADS,
  hasActiveZenPass,
  type PlayerProgress,
} from '../state/progression';

interface SanctuaryModalProps {
  progress: PlayerProgress;
  initialTab?: 'themes' | 'skins' | 'zenpass' | 'journal';
  onClose: () => void;
  onSelectTheme: (id: string) => void;
  onUnlockTheme: (id: string, cost: number) => void;
  onSelectSkin: (id: string) => void;
  onUnlockSkin: (id: string, cost: number) => void;
  onWatchZenPassAd: () => void;
  onInstantBuyZenPass: () => void;
}

export function SanctuaryModal({
  progress,
  initialTab = 'themes',
  onClose,
  onSelectTheme,
  onUnlockTheme,
  onSelectSkin,
  onUnlockSkin,
  onWatchZenPassAd,
  onInstantBuyZenPass,
}: SanctuaryModalProps) {
  const [tab, setTab] = useState<'themes' | 'skins' | 'zenpass' | 'journal'>(initialTab);
  const zenPassActive = hasActiveZenPass(progress);

  const allItems = DIORAMA_THEMES.flatMap((t) =>
    t.items.map((item) => ({ ...item, themeName: t.name }))
  );

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl max-h-[86vh] flex flex-col rounded-3xl bg-white/92 backdrop-blur-xl shadow-2xl border border-white overflow-hidden text-slate-800">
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
            { id: 'themes', label: 'Dioramas' },
            { id: 'skins', label: 'Ripple Skins' },
            { id: 'zenpass', label: 'Zen Pass (Free via Ads)' },
            { id: 'journal', label: `Journal (${progress.discoveredItems.length}/${allItems.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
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
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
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
                      active
                        ? 'border-teal-500 bg-teal-50/50'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div
                      className="h-14 rounded-xl mb-3 border border-black/5"
                      style={{
                        background: `radial-gradient(circle at 40% 40%, ${theme.bgInner}, ${theme.bgOuter})`,
                      }}
                    />
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-sm text-slate-900">{theme.name}</h3>
                        <p className="text-xs text-slate-500 mt-0.5">{theme.subtitle}</p>
                      </div>
                    </div>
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
                    <h3 className="font-semibold text-slate-900">Zen Pass Credentials</h3>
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
                  Unlock it without paying by watching short rewarded ads!
                </p>

                {/* Progress toward 24h & Permanent */}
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

                {!progress.zenPassPermanent && (
                  <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
                    <button
                      onClick={onWatchZenPassAd}
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 transition shadow-sm"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      Watch Ad for +1 Credential
                    </button>
                    <button
                      onClick={onInstantBuyZenPass}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 transition"
                    >
                      <Sparkles className="w-4 h-4 text-amber-500" />
                      Remove Ads (₹49 / $1.99)
                    </button>
                  </div>
                )}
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
