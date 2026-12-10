import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Clock,
  CloudRain,
  Crown,
  Droplets,
  Expand,
  Flame,
  Gift,
  Magnet,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { asmrEngine } from './audio/asmrEngine';
import { AdOverlay } from './components/AdOverlay';
import { SanctuaryModal, type SanctuaryTab } from './components/SanctuaryModal';
import {
  activateDoubleRate,
  activateMagnet,
  addExtraTime,
  boostRippleSize,
  createBoard,
  isNearGoal,
  renderGameScene,
  stepGame,
  type ArcadeGoal,
  type GameMode,
  type GameState,
  type OrderTarget,
} from './game/engine';
import { DIORAMA_THEMES, RIPPLE_SKINS, getLevelCursorSkin, hashDateSeed } from './game/themes';
import {
  initAdSdk,
  isAdProviderAvailable,
  showAd,
  updateAdConsent,
  type AdPlacement,
} from './services/adService';
import { initAnalytics, trackEvent, updateAnalyticsConsent } from './services/analytics';
import {
  applyBoardCompletion,
  canClaimDailyLogin,
  claimDailyLogin,
  ensureDailyMissions,
  getTodayDateKey,
  hasActiveZenPass,
  loadProgress,
  recordZenPassAdWatch,
  saveProgress,
  shouldShowInterstitial,
  type PlayerProgress,
} from './state/progression';

interface HudSnapshot {
  tier: 1 | 2 | 3;
  collected: number;
  total: number;
  orders: OrderTarget[];
  magnetRemainingSec: number;
  doubleRateRemainingSec: number;
  completed: boolean;
  score: number;
  level: number;
  levelTargetScore: number;
  levelGoal: ArcadeGoal;
  timeLeft: number;
  timeUp: boolean;
  nearMiss: boolean;
}

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<GameState | null>(null);
  const keysRef = useRef<Set<string>>(new Set());

  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const progressRef = useRef(progress);
  progressRef.current = progress;
  const [mode, setMode] = useState<GameMode>('arcade');
  const [isDailyBoard, setIsDailyBoard] = useState(false);
  const [bestScore, setBestScore] = useState<number>(() => {
    try {
      return Number(window.localStorage.getItem('zen-ripple-best-score') || '0');
    } catch {
      return 0;
    }
  });

  const [hud, setHud] = useState<HudSnapshot>({
    tier: 1,
    collected: 0,
    total: 34,
    orders: [],
    magnetRemainingSec: 0,
    doubleRateRemainingSec: 0,
    completed: false,
    score: 0,
    level: 1,
    levelTargetScore: 170,
    levelGoal: { kind: 'score' },
    timeLeft: 24,
    timeUp: false,
    nearMiss: false,
  });

  const [consecutiveFails, setConsecutiveFails] = useState(0);
  const consecutiveFailsRef = useRef(0);
  const levelStartScoreRef = useRef(0);

  const [showSoundMenu, setShowSoundMenu] = useState(false);
  const [sanctuaryTab, setSanctuaryTab] = useState<SanctuaryTab | null>(null);
  const [activeAd, setActiveAd] = useState<AdPlacement | null>(null);
  const [lastAwarded, setLastAwarded] = useState(0);
  const [lastLoginAwarded, setLastLoginAwarded] = useState(0);
  const [doubledThisBoard, setDoubledThisBoard] = useState(false);
  const adAvailable = isAdProviderAvailable();

  const activeTheme =
    DIORAMA_THEMES.find((t) => t.id === progress.activeThemeId) ?? DIORAMA_THEMES[0];
  const activeSkin =
    RIPPLE_SKINS.find((s) => s.id === progress.activeSkinId) ?? RIPPLE_SKINS[0];

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    asmrEngine.setSfxVolume(progress.sfxVolume);
    asmrEngine.setAmbient(progress.ambientEnabled);
    asmrEngine.setBgm(progress.bgmEnabled);
    asmrEngine.setFailSoundEnabled(progress.failSoundEnabled);
  }, [progress.sfxVolume, progress.ambientEnabled, progress.bgmEnabled, progress.failSoundEnabled]);

  const syncHudFromState = useCallback((state: GameState) => {
    const now = performance.now();
    const magnetRemainingSec = Math.max(
      0,
      Math.ceil((state.ripple.magnetUntil - now) / 1000)
    );
    const doubleRateRemainingSec = Math.max(
      0,
      Math.ceil((state.doubleRateUntil - now) / 1000)
    );
    setHud({
      tier: state.ripple.tier,
      collected: state.collectedCount,
      total: state.totalCollectible,
      orders: state.orders.map((o) => ({ ...o })),
      magnetRemainingSec,
      doubleRateRemainingSec,
      completed: state.completed,
      score: state.score,
      level: state.level,
      levelTargetScore: state.levelTargetScore,
      levelGoal: { ...state.levelGoal },
      timeLeft: Math.ceil(state.timeLeft),
      timeUp: state.timeUp,
      nearMiss: isNearGoal(state, levelStartScoreRef.current),
    });
  }, []);

  useEffect(() => {
    initAdSdk(progressRef.current.adConsentGiven);
    initAnalytics(progressRef.current.adConsentGiven);
  }, []);

  const startBoard = useCallback(
    (
      nextMode: GameMode,
      daily = false,
      themeOverrideId?: string,
      arcadeOpts?: { level?: number; carryScore?: number; mercyEase?: boolean }
    ) => {
      const canvas = canvasRef.current;
      const w = canvas ? canvas.clientWidth : window.innerWidth;
      const h = canvas ? canvas.clientHeight : window.innerHeight;
      const theme =
        DIORAMA_THEMES.find((t) => t.id === (themeOverrideId ?? progress.activeThemeId)) ??
        DIORAMA_THEMES[0];

      const seed = daily ? hashDateSeed(getTodayDateKey()) : undefined;
      const mercyEase = arcadeOpts?.mercyEase ?? consecutiveFailsRef.current >= 2;
      levelStartScoreRef.current = arcadeOpts?.carryScore ?? 0;
      const board = createBoard(theme, nextMode, w, h, {
        seed,
        isDaily: daily,
        level: arcadeOpts?.level,
        carryScore: arcadeOpts?.carryScore,
        mercyEase,
      });
      gameRef.current = board;
      setMode(nextMode);
      setIsDailyBoard(daily);
      setDoubledThisBoard(false);
      setLastAwarded(0);
      syncHudFromState(board);
      trackEvent('level_start', { mode: nextMode, level: board.level, daily });
    },
    [progress.activeThemeId, syncHudFromState]
  );

  // Initialize board & resize listener
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleResize = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (gameRef.current) {
        gameRef.current.width = w;
        gameRef.current.height = h;
      }
    };

    handleResize();
    startBoard('arcade', false);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard support (WASD / Arrows)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => keysRef.current.add(e.key.toLowerCase());
    const onKeyUp = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Session quit analytics
  useEffect(() => {
    const onQuit = () => {
      const st = gameRef.current;
      trackEvent('session_quit', {
        mode: st?.mode ?? 'arcade',
        level: st?.level ?? 1,
        score: st?.score ?? 0,
      });
    };
    window.addEventListener('beforeunload', onQuit);
    return () => window.removeEventListener('beforeunload', onQuit);
  }, []);

  // Main 60fps loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let hudTick = 0;

    const loop = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      const state = gameRef.current;
      const canvas = canvasRef.current;
      if (state && canvas) {
        // Keyboard target nudging
        const keys = keysRef.current;
        const speed = 340 * Math.min(0.05, dt);
        if (keys.has('arrowup') || keys.has('w')) state.ripple.ty -= speed;
        if (keys.has('arrowdown') || keys.has('s')) state.ripple.ty += speed;
        if (keys.has('arrowleft') || keys.has('a')) state.ripple.tx -= speed;
        if (keys.has('arrowright') || keys.has('d')) state.ripple.tx += speed;

        if (!activeAd && !sanctuaryTab) {
          stepGame(state, dt, now, {
            onCollect: (tpl) => {
              asmrEngine.playCollect(tpl.material);
              setProgress((prev) => {
                const synced = ensureDailyMissions(prev);
                const discoveredItems = synced.discoveredItems.includes(tpl.id)
                  ? synced.discoveredItems
                  : [...synced.discoveredItems, tpl.id];
                return {
                  ...synced,
                  discoveredItems,
                  dailyMissions: {
                    ...synced.dailyMissions,
                    swallowedToday: synced.dailyMissions.swallowedToday + 1,
                  },
                };
              });
              syncHudFromState(state);
            },
            onBounce: () => asmrEngine.playBounce(),
            onHitHazard: () => {
              asmrEngine.playHurt();
              syncHudFromState(state);
            },
            onOutOfChances: () => {
              asmrEngine.playGameOverMeme();
              consecutiveFailsRef.current += 1;
              setConsecutiveFails(consecutiveFailsRef.current);
              trackEvent('level_fail', { mode: state.mode, level: state.level, score: state.score });
              if (state.score > bestScore) {
                setBestScore(state.score);
                try {
                  window.localStorage.setItem('zen-ripple-best-score', String(state.score));
                } catch {
                  // ignore
                }
              }
              const treatsEarned = Math.max(5, Math.floor(state.score / 30));
              setProgress((prev) => ({ ...prev, dewdrops: prev.dewdrops + treatsEarned }));
              setLastAwarded(treatsEarned);
              syncHudFromState(state);
            },
            onLevelUp: (newTier) => {
              asmrEngine.playLevelUp();
              if (newTier >= 3) {
                setProgress((prev) => {
                  const synced = ensureDailyMissions(prev);
                  return {
                    ...synced,
                    dailyMissions: { ...synced.dailyMissions, reachedTier3Today: true },
                  };
                });
              }
              syncHudFromState(state);
            },
            onComplete: () => {
              asmrEngine.playBoardClear();
              consecutiveFailsRef.current = 0;
              setConsecutiveFails(0);
              trackEvent('level_clear', { mode: state.mode, level: state.level, score: state.score });
              const base = state.isDaily ? 45 : state.mode === 'orders' ? 35 : 25;
              const { next, awarded } = applyBoardCompletion(progressRef.current, {
                baseDewdrops: base,
                isDaily: state.isDaily,
                todayKey: getTodayDateKey(),
              });
              const nowMs = Date.now();
              const showInterstitial = state.mode !== 'zen' && shouldShowInterstitial(next, nowMs);
              const finalNext = showInterstitial ? { ...next, lastInterstitialAt: nowMs } : next;
              setProgress(finalNext);
              setLastAwarded(awarded);
              syncHudFromState(state);
              if (showInterstitial && adAvailable) {
                triggerAd('post-board-interstitial');
              }
            },
          });
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          const cursorSkin =
            state.mode === 'arcade' ? getLevelCursorSkin(state.level, activeSkin) : activeSkin;
          renderGameScene(ctx, state, activeTheme, cursorSkin, now / 1000);
        }

        hudTick += dt;
        if (hudTick > 0.25) {
          hudTick = 0;
          if (
            state.mode === 'arcade' ||
            state.ripple.magnetUntil > now ||
            state.doubleRateUntil > now
          ) {
            syncHudFromState(state);
          }
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [activeAd, activeSkin, activeTheme, sanctuaryTab, syncHudFromState]);

  const handlePointer = (clientX: number, clientY: number) => {
    asmrEngine.unlock();
    if (gameRef.current && !activeAd && !sanctuaryTab) {
      gameRef.current.ripple.tx = clientX;
      gameRef.current.ripple.ty = clientY;
    }
  };

  const grantAdReward = useCallback(
    (placement: AdPlacement) => {
      trackEvent('ad_watched', { placement });
      if (placement === 'zen-pass-credential') {
        setProgress((prev) => recordZenPassAdWatch(prev));
        asmrEngine.playLevelUp();
      } else if (placement === 'double-dewdrops') {
        if (!doubledThisBoard && lastAwarded > 0) {
          const bonus = Math.max(1, Math.round(lastAwarded * 0.5));
          setProgress((prev) => ({ ...prev, dewdrops: prev.dewdrops + bonus }));
          setLastAwarded((v) => v + bonus);
          setDoubledThisBoard(true);
          asmrEngine.playLevelUp();
        }
      } else if (placement === 'daily-double') {
        if (lastLoginAwarded > 0) {
          setProgress((prev) => ({ ...prev, dewdrops: prev.dewdrops + lastLoginAwarded }));
          setLastLoginAwarded(0);
          asmrEngine.playLevelUp();
        }
      } else if (placement === 'magnet-boost' && gameRef.current) {
        activateMagnet(gameRef.current, 15000);
        syncHudFromState(gameRef.current);
        asmrEngine.playLevelUp();
      } else if (placement === 'size-boost' && gameRef.current) {
        boostRippleSize(gameRef.current, () => asmrEngine.playLevelUp());
        syncHudFromState(gameRef.current);
      } else if (placement === 'double-rate-boost' && gameRef.current) {
        activateDoubleRate(gameRef.current, 15000);
        syncHudFromState(gameRef.current);
        asmrEngine.playLevelUp();
      } else if (placement === 'extra-time-arcade' && gameRef.current) {
        addExtraTime(gameRef.current, 15);
        syncHudFromState(gameRef.current);
        asmrEngine.playLevelUp();
      } else if (placement === 'skip-level-arcade' && gameRef.current) {
        const nextLv = gameRef.current.level + 1;
        const carry = gameRef.current.score;
        startBoard('arcade', false, undefined, { level: nextLv, carryScore: carry });
        asmrEngine.playLevelUp();
      }
    },
    [doubledThisBoard, lastAwarded, lastLoginAwarded, startBoard, syncHudFromState]
  );

  const triggerAd = useCallback(
    (placement: AdPlacement) => {
      if (!adAvailable) return;
      trackEvent('ad_offered', { placement });
      showAd(placement, {
        onRewarded: () => grantAdReward(placement),
        onDevOverlay: (p) => setActiveAd(p),
      });
    },
    [adAvailable, grantAdReward]
  );

  const handleAdFinished = useCallback(() => {
    const placement = activeAd;
    setActiveAd(null);
    if (placement) {
      grantAdReward(placement);
    }
  }, [activeAd, grantAdReward]);

  const handleNextBoard = () => {
    if (mode === 'arcade' && gameRef.current) {
      startBoard('arcade', false, undefined, {
        level: gameRef.current.level + 1,
        carryScore: gameRef.current.score,
      });
    } else {
      startBoard(mode, false);
    }
  };

  const zenPassActive = hasActiveZenPass(progress);

  return (
    <div className="relative h-full w-full overflow-hidden font-sans text-slate-800">
      {/* 2.5D Interactive Canvas */}
      <canvas
        ref={canvasRef}
        onPointerMove={(e) => handlePointer(e.clientX, e.clientY)}
        onPointerDown={(e) => handlePointer(e.clientX, e.clientY)}
        className="block h-full w-full cursor-none touch-none"
      />

      {/* Top Glassmorphic HUD */}
      <div className="pointer-events-none fixed top-3 left-3 right-3 z-20 flex flex-wrap items-start justify-between gap-2">
        {/* Mode & Daily */}
        <div className="pointer-events-auto flex items-center gap-1 rounded-full bg-white/75 backdrop-blur-md p-1 shadow-md border border-white/80">
          <button
            onClick={() => startBoard('arcade', false)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              mode === 'arcade' && !isDailyBoard
                ? 'bg-amber-500 text-white shadow-sm'
                : 'text-slate-600 hover:bg-white/80'
            }`}
          >
            Falling Feast
          </button>
          <button
            onClick={() => startBoard('zen', false)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              mode === 'zen' && !isDailyBoard
                ? 'bg-teal-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-white/80'
            }`}
          >
            Zen Flow
          </button>
          <button
            onClick={() => startBoard('orders', false)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              mode === 'orders' && !isDailyBoard
                ? 'bg-teal-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-white/80'
            }`}
          >
            Orders
          </button>
          <button
            onClick={() => startBoard('orders', true)}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              isDailyBoard
                ? 'bg-amber-500 text-white shadow-sm'
                : 'text-amber-700 hover:bg-amber-50'
            }`}
            title="Daily Mindful Board"
          >
            <Calendar className="w-3.5 h-3.5" />
            Daily {progress.dailyStreak > 0 ? `· ${progress.dailyStreak}d` : ''}
          </button>
        </div>

        {/* Center Progress / Score / Avoid Warning */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-full bg-white/80 backdrop-blur-md px-4 py-1.5 shadow-md border border-white/80">
          {mode === 'arcade' ? (
            <>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                Level {hud.level}
              </span>
              {hud.levelGoal.kind === 'collect_item' ? (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-900">
                  <Trophy className="w-3.5 h-3.5 text-amber-500" />
                  {hud.levelGoal.targetItemLabel}: {hud.levelGoal.collectedCount ?? 0}/{hud.levelGoal.targetCount}
                </span>
              ) : hud.levelGoal.kind === 'reach_tier' ? (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-900">
                  <Trophy className="w-3.5 h-3.5 text-amber-500" />
                  Reach Tier 3 (Now {hud.tier}/3)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-900">
                  <Trophy className="w-3.5 h-3.5 text-amber-500" />
                  {hud.score} / {hud.levelTargetScore}
                </span>
              )}
              <span className="text-[11px] text-slate-500">Best {Math.max(bestScore, hud.score)}</span>
              <span className="text-slate-300">|</span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  hud.timeLeft <= 8
                    ? 'bg-rose-100 text-rose-700 animate-pulse'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                {hud.timeLeft}s{hud.timeLeft <= 10 ? ' RUSH!' : ''}
              </span>
            </>
          ) : (
            <>
              <span className="text-xs font-semibold text-teal-800">
                Tier {hud.tier}
              </span>
              <span className="text-slate-300">|</span>
              {mode === 'zen' ? (
                <span className="text-xs font-medium text-slate-700">
                  {hud.collected} / {hud.total} collected
                </span>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  {hud.orders.map((o) => {
                    const done = o.collected >= o.needed;
                    return (
                      <span
                        key={o.templateId}
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          done ? 'bg-emerald-100 text-emerald-800 line-through' : 'bg-white/90 text-slate-700'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-black/10"
                          style={{ backgroundColor: o.color }}
                        />
                        {o.collected}/{o.needed} {o.label}
                      </span>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {/* Right Controls */}
        <div className="pointer-events-auto relative flex items-center gap-1.5">
          <button
            onClick={() => setSanctuaryTab('daily')}
            className="relative inline-flex items-center gap-1.5 rounded-full bg-white/75 backdrop-blur-md px-3 py-2 text-xs font-semibold text-amber-800 shadow-md border border-white/80 hover:bg-white transition"
          >
            <Gift className="w-3.5 h-3.5 text-amber-600" />
            Daily
            {canClaimDailyLogin(progress) && (
              <span className="h-2 w-2 rounded-full bg-rose-500" />
            )}
          </button>

          <button
            onClick={() => setSanctuaryTab('themes')}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/75 backdrop-blur-md px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-md border border-white/80 hover:bg-white transition"
          >
            <Droplets className="w-3.5 h-3.5 text-teal-600" />
            {progress.dewdrops}
          </button>

          <button
            onClick={() => setSanctuaryTab('zenpass')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold shadow-md border transition ${
              zenPassActive
                ? 'bg-emerald-600 text-white border-emerald-500'
                : 'bg-white/75 backdrop-blur-md text-amber-700 border-white/80 hover:bg-white'
            }`}
          >
            <Crown className="w-3.5 h-3.5" />
            {zenPassActive ? 'Zen Pass Active' : 'Free Zen Pass'}
          </button>

          <button
            onClick={() => setSanctuaryTab('themes')}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/75 backdrop-blur-md px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-md border border-white/80 hover:bg-white transition"
          >
            <Sparkles className="w-3.5 h-3.5 text-teal-600" />
            Sanctuary
          </button>

          <button
            onClick={() => setShowSoundMenu((s) => !s)}
            className="rounded-full bg-white/75 backdrop-blur-md p-2 text-slate-700 shadow-md border border-white/80 hover:bg-white transition"
            aria-label="Sound Mixer"
          >
            {progress.sfxVolume > 0 ? (
              <Volume2 className="w-4 h-4 text-teal-700" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" />
            )}
          </button>

          {showSoundMenu && (
            <div className="absolute right-0 top-12 w-60 rounded-2xl bg-white/92 backdrop-blur-xl p-4 shadow-xl border border-white space-y-3">
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>ASMR Chimes</span>
                  <span>{Math.round(progress.sfxVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={progress.sfxVolume}
                  onChange={(e) =>
                    setProgress((p) => ({ ...p, sfxVolume: parseFloat(e.target.value) }))
                  }
                  className="w-full accent-teal-600"
                />
              </div>
              <button
                onClick={() =>
                  setProgress((p) => ({ ...p, bgmEnabled: !p.bgmEnabled }))
                }
                className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  progress.bgmEnabled
                    ? 'bg-amber-500 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Playful Theme BGM
                </span>
                <span>{progress.bgmEnabled ? 'ON' : 'OFF'}</span>
              </button>
              <button
                onClick={() =>
                  setProgress((p) => ({ ...p, failSoundEnabled: !p.failSoundEnabled }))
                }
                className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  progress.failSoundEnabled
                    ? 'bg-rose-500 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5" />
                  Playful Fail Sound
                </span>
                <span>{progress.failSoundEnabled ? 'ON' : 'OFF'}</span>
              </button>
              <button
                onClick={() =>
                  setProgress((p) => ({ ...p, ambientEnabled: !p.ambientEnabled }))
                }
                className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  progress.ambientEnabled
                    ? 'bg-teal-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <CloudRain className="w-3.5 h-3.5" />
                  Ambient Soft Rain
                </span>
                <span>{progress.ambientEnabled ? 'ON' : 'OFF'}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Boosts (Falling Feast & Mindful Orders) — shown only when an ad SDK is available */}
      {adAvailable && (mode === 'arcade' || mode === 'orders') && !hud.completed && !hud.timeUp && (
        <div className="fixed bottom-4 right-4 z-20 flex flex-wrap items-center gap-2">
          {mode === 'arcade' && (
            <button
              onClick={() => triggerAd('double-rate-boost')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold shadow-lg border transition ${
                hud.doubleRateRemainingSec > 0
                  ? 'bg-amber-500 text-white border-amber-400'
                  : 'bg-white/85 backdrop-blur-md text-slate-800 border-white hover:bg-white'
              }`}
            >
              <Flame className="w-4 h-4" />
              {hud.doubleRateRemainingSec > 0
                ? `1.5× Rain & Score ${hud.doubleRateRemainingSec}s`
                : '1.5× Drop & Score (Ad)'}
            </button>
          )}
          <button
            onClick={() => triggerAd('magnet-boost')}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/85 backdrop-blur-md px-4 py-2.5 text-xs font-semibold text-slate-800 shadow-lg border border-white hover:bg-white transition"
          >
            <Magnet className="w-4 h-4 text-teal-600" />
            {hud.magnetRemainingSec > 0
              ? `Magnet ${hud.magnetRemainingSec}s`
              : 'Magnet Breeze (Ad)'}
          </button>
          {mode === 'orders' && hud.tier < 3 && (
            <button
              onClick={() => triggerAd('size-boost')}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/85 backdrop-blur-md px-4 py-2.5 text-xs font-semibold text-slate-800 shadow-lg border border-white hover:bg-white transition"
            >
              <Expand className="w-4 h-4 text-amber-600" />
              Size Up (Ad)
            </button>
          )}
        </div>
      )}

      {/* Subtle Bottom-Left Reset */}
      {!hud.completed && !hud.timeUp && (
        <div className="fixed bottom-4 left-4 z-20 flex items-center gap-2">
          <button
            onClick={() => startBoard(mode, isDailyBoard)}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/75 backdrop-blur-md px-3.5 py-2 text-xs font-semibold text-slate-600 shadow-md border border-white/80 hover:bg-white transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            New Board
          </button>
        </div>
      )}

      {/* Time's Up Modal (Arcade Falling Feast) */}
      {hud.timeUp && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/35 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white/95 backdrop-blur-xl p-6 text-center shadow-2xl border border-white">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
              <Clock className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-slate-900">Time&apos;s Up on Level {hud.level}!</h2>
            <p className="mt-1 text-sm text-slate-600">
              Score: <span className="font-bold text-slate-900">{hud.score}</span> / {hud.levelTargetScore}
            </p>

            <div className="mt-5 space-y-2.5">
              <button
                onClick={() =>
                  startBoard('arcade', false, undefined, {
                    level: hud.level,
                    carryScore: levelStartScoreRef.current,
                    mercyEase: consecutiveFails >= 2,
                  })
                }
                className="w-full rounded-2xl bg-teal-600 px-4 py-3.5 text-base font-bold text-white hover:bg-teal-700 transition shadow-md"
              >
                {consecutiveFails >= 2 ? 'Try Again (Easier Retry)' : 'Try Again'}
              </button>
              {adAvailable && (
                <>
                  {hud.nearMiss && (
                    <button
                      onClick={() => triggerAd('extra-time-arcade')}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-amber-50 text-amber-800 border border-amber-200 px-4 py-2.5 text-xs font-semibold hover:bg-amber-100 transition"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      So Close! Revive with +15s (Watch Ad)
                    </button>
                  )}
                  <button
                    onClick={() => triggerAd('skip-level-arcade')}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-100 text-slate-700 px-4 py-2.5 text-xs font-semibold hover:bg-slate-200 transition"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Skip to Level {hud.level + 1} (Watch Ad)
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Board / Level Complete Celebration */}
      {hud.completed && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/25 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white/92 backdrop-blur-xl p-6 text-center shadow-2xl border border-white">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
              <Sparkles className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              {mode === 'arcade'
                ? `Feast Level ${hud.level} Clear!`
                : isDailyBoard
                ? 'Daily Mindful Clear!'
                : 'Serene Clear'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Earned{' '}
              <span className="font-semibold text-amber-700">+{lastAwarded} Treats</span>
              {zenPassActive ? ' (1.5× Zen Pass)' : ''}.
            </p>

            <div className="mt-5 space-y-2.5">
              {adAvailable && !zenPassActive && !doubledThisBoard && (
                <button
                  onClick={() => triggerAd('double-dewdrops')}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-amber-500 px-4 py-3 text-sm font-semibold text-white hover:bg-amber-600 transition shadow-sm"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Watch Ad for 1.5× Treats (+{Math.max(1, Math.round(lastAwarded * 0.5))})
                </button>
              )}

              <button
                onClick={handleNextBoard}
                className="w-full rounded-2xl bg-teal-600 px-4 py-3 text-sm font-semibold text-white hover:bg-teal-700 transition shadow-sm"
              >
                {mode === 'arcade' ? `Next Level (Level ${hud.level + 1})` : 'Next Board'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sanctuary Drawer / Modal */}
      {sanctuaryTab && (
        <SanctuaryModal
          progress={progress}
          adAvailable={adAvailable}
          initialTab={sanctuaryTab}
          onClose={() => setSanctuaryTab(null)}
          onSelectTheme={(id) => {
            setProgress((p) => ({ ...p, activeThemeId: id }));
            setSanctuaryTab(null);
            startBoard(mode, false, id);
          }}
          onUnlockTheme={(id, cost) => {
            setProgress((p) => {
              if (p.dewdrops < cost || p.unlockedThemes.includes(id)) return p;
              return {
                ...p,
                dewdrops: p.dewdrops - cost,
                unlockedThemes: [...p.unlockedThemes, id],
                activeThemeId: id,
              };
            });
            startBoard(mode, false, id);
          }}
          onSelectSkin={(id) => setProgress((p) => ({ ...p, activeSkinId: id }))}
          onUnlockSkin={(id, cost) => {
            setProgress((p) => {
              if (p.dewdrops < cost || p.unlockedSkins.includes(id)) return p;
              return {
                ...p,
                dewdrops: p.dewdrops - cost,
                unlockedSkins: [...p.unlockedSkins, id],
                activeSkinId: id,
              };
            });
          }}
          onWatchZenPassAd={() => triggerAd('zen-pass-credential')}
          onInstantBuyZenPass={() => {
            setProgress((p) => ({ ...p, zenPassPermanent: true }));
            trackEvent('purchase_complete', { item: 'remove_ads_pass' });
            asmrEngine.playBoardClear();
          }}
          onBuyStarterPack={() => {
            setProgress((p) => ({
              ...p,
              starterPackOwned: true,
              zenPassPermanent: true,
              dewdrops: p.dewdrops + 150,
              unlockedThemes: DIORAMA_THEMES.map((t) => t.id),
            }));
            trackEvent('purchase_complete', { item: 'starter_pack' });
            asmrEngine.playBoardClear();
          }}
          onClaimDailyLogin={() => {
            const lockedTheme = DIORAMA_THEMES.find((t) => !progress.unlockedThemes.includes(t.id));
            const res = claimDailyLogin(progress, { bonusThemeId: lockedTheme?.id });
            if (res.awarded > 0) {
              setProgress(res.next);
              setLastLoginAwarded(res.awarded);
              trackEvent('daily_reward_claimed', { day: res.dayNumber, awarded: res.awarded });
              asmrEngine.playBoardClear();
            }
          }}
          onDoubleDailyLoginAd={() => triggerAd('daily-double')}
          onClaimMission={(missionId) => {
            setProgress((p) => {
              const synced = ensureDailyMissions(p);
              const m = synced.dailyMissions;
              if (missionId === 'swallow' && m.swallowedToday >= 20 && !m.claimedSwallow) {
                trackEvent('mission_claimed', { mission: 'swallow' });
                asmrEngine.playLevelUp();
                return {
                  ...synced,
                  dewdrops: synced.dewdrops + 35,
                  dailyMissions: { ...m, claimedSwallow: true },
                };
              }
              if (missionId === 'levels' && m.levelsClearedToday >= 2 && !m.claimedLevels) {
                trackEvent('mission_claimed', { mission: 'levels' });
                asmrEngine.playLevelUp();
                return {
                  ...synced,
                  dewdrops: synced.dewdrops + 50,
                  dailyMissions: { ...m, claimedLevels: true },
                };
              }
              if (missionId === 'tier3' && m.reachedTier3Today && !m.claimedTier3) {
                trackEvent('mission_claimed', { mission: 'tier3' });
                asmrEngine.playLevelUp();
                return {
                  ...synced,
                  dewdrops: synced.dewdrops + 40,
                  dailyMissions: { ...m, claimedTier3: true },
                };
              }
              return synced;
            });
          }}
        />
      )}

      {/* Privacy & Ad Consent Banner (First Visit) */}
      {progress.adConsentGiven === null && (
        <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-40 w-[min(92vw,440px)] rounded-2xl bg-white/95 backdrop-blur-xl p-4 shadow-xl border border-slate-200 text-xs text-slate-600">
          <p className="font-semibold text-slate-900">Privacy &amp; Game Preferences</p>
          <p className="mt-1">
            We save your progress locally and use optional ads when enabled. Accept to continue with
            standard ad preferences.{' '}
            <a
              href="/privacy.html"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-teal-700 underline hover:text-teal-800"
            >
              Privacy Policy
            </a>
          </p>
          <div className="mt-3 flex justify-end gap-2">
            <button
              onClick={() => {
                updateAdConsent(false);
                updateAnalyticsConsent(false);
                setProgress((p) => ({ ...p, adConsentGiven: false }));
              }}
              className="rounded-xl bg-slate-100 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-200"
            >
              Essential Only
            </button>
            <button
              onClick={() => {
                updateAdConsent(true);
                updateAnalyticsConsent(true);
                setProgress((p) => ({ ...p, adConsentGiven: true }));
              }}
              className="rounded-xl bg-teal-600 px-3.5 py-1.5 font-semibold text-white hover:bg-teal-700"
            >
              Accept
            </button>
          </div>
        </div>
      )}

      {/* Dev-Only Ad Simulation Overlay */}
      {import.meta.env.DEV && activeAd && <AdOverlay placement={activeAd} onFinish={handleAdFinished} />}
    </div>
  );
}

export default App;
