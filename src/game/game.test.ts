import { describe, expect, it } from 'vitest';
import {
  activateDoubleRate,
  addExtraTime,
  canCollectBySize,
  createBoard,
  isNearGoal,
  stepGame,
} from './engine';
import {
  NEGATIVE_DROP_ITEMS,
  DIORAMA_THEMES,
  RIPPLE_SKINS,
  getLevelCursorSkin,
  hashDateSeed,
} from './themes';
import {
  ZEN_PASS_24H_ADS,
  ZEN_PASS_PERM_ADS,
  applyBoardCompletion,
  claimDailyLogin,
  getDefaultProgress,
  hasActiveZenPass,
  recordZenPassAdWatch,
  shouldShowInterstitial,
} from '../state/progression';

describe('Zen Ripple core logic', () => {
  it('enforces size-tier capture threshold', () => {
    expect(canCollectBySize(14, 32)).toBe(true);
    expect(canCollectBySize(29, 32)).toBe(false);
    expect(canCollectBySize(29, 46)).toBe(true);
  });

  it('generates deterministic daily boards from date seed', () => {
    const seed = hashDateSeed('2026-12-08');
    const a = createBoard(DIORAMA_THEMES[0], 'orders', 900, 600, { seed, isDaily: true });
    const b = createBoard(DIORAMA_THEMES[0], 'orders', 900, 600, { seed, isDaily: true });

    expect(a.orders).toEqual(b.orders);
    expect(a.items.map((i) => [i.x, i.y, i.template.id])).toEqual(
      b.items.map((i) => [i.x, i.y, i.template.id])
    );
  });

  it('grants 24h Zen Pass at 5 ads and Permanent Zen Pass at 15 ads', () => {
    let p = getDefaultProgress();
    const now = 1_700_000_000_000;
    expect(hasActiveZenPass(p, now)).toBe(false);

    for (let i = 0; i < ZEN_PASS_24H_ADS; i++) {
      p = recordZenPassAdWatch(p, now);
    }
    expect(hasActiveZenPass(p, now)).toBe(true);
    expect(p.zenPassPermanent).toBe(false);

    for (let i = ZEN_PASS_24H_ADS; i < ZEN_PASS_PERM_ADS; i++) {
      p = recordZenPassAdWatch(p, now);
    }
    expect(p.zenPassPermanent).toBe(true);
    expect(hasActiveZenPass(p, now + 999_999_999_999)).toBe(true);
  });

  it('applies 1.5x treats, 3-board grace period, and 3-min interstitial cap', () => {
    const now = 1_700_000_000_000;
    let p = { ...getDefaultProgress(), boardsCleared: 2 };
    expect(shouldShowInterstitial(p, now)).toBe(false); // grace period

    p = { ...p, boardsCleared: 3, lastInterstitialAt: now - 60_000 };
    expect(shouldShowInterstitial(p, now)).toBe(false); // within 3-min cooldown

    p = { ...p, lastInterstitialAt: now - 200_000 };
    expect(shouldShowInterstitial(p, now)).toBe(true);

    p = { ...p, zenPassPermanent: true };
    expect(shouldShowInterstitial(p, now)).toBe(false);

    const { awarded } = applyBoardCompletion(p, {
      baseDewdrops: 25,
      isDaily: false,
      todayKey: '2026-12-08',
    });
    expect(awarded).toBe(38);
  });

  it('cuts score by 5 or 10 on negative drops and rotates original level cursors', () => {
    const state = createBoard(DIORAMA_THEMES[0], 'arcade', 800, 600, { level: 3, carryScore: 50 });
    expect(getLevelCursorSkin(3, RIPPLE_SKINS[0]).id).toBe('chai-uncle');

    const chilli = NEGATIVE_DROP_ITEMS.find((n) => n.penalty === 10)!;
    state.items.push({
      uid: 999,
      template: chilli.template,
      x: state.ripple.x,
      y: state.ripple.y,
      vx: 0,
      vy: 0,
      scale: 1,
      rotation: 0,
      wobble: 0,
      collecting: false,
      bounceCooldown: 0,
      penalty: chilli.penalty,
    });

    stepGame(state, 0.016, 1000, {
      onCollect: () => {},
      onBounce: () => {},
      onLevelUp: () => {},
      onComplete: () => {},
    });

    expect(state.score).toBe(40);
  });

  it('handles Feast Level timer pressure, extra time, and 2x rate boost', () => {
    const state = createBoard(DIORAMA_THEMES[0], 'arcade', 800, 600, { level: 2, carryScore: 170 });
    expect(state.level).toBe(2);
    expect(state.levelTargetScore).toBe(400);

    state.timeLeft = 0.01;
    stepGame(state, 0.05, 1000, {
      onCollect: () => {},
      onBounce: () => {},
      onLevelUp: () => {},
      onComplete: () => {},
    });

    expect(state.timeUp).toBe(true);
    addExtraTime(state, 15);
    expect(state.timeUp).toBe(false);
    expect(state.timeLeft).toBe(15);

    activateDoubleRate(state, 15000);
    expect(state.doubleRateUntil).toBeGreaterThan(0);
  });

  it('cycles varied arcade level goals and 7-day login calendar rewards', () => {
    const lv1 = createBoard(DIORAMA_THEMES[0], 'arcade', 800, 600, { level: 1 });
    const lv2 = createBoard(DIORAMA_THEMES[0], 'arcade', 800, 600, { level: 2 });
    const lv3 = createBoard(DIORAMA_THEMES[0], 'arcade', 800, 600, { level: 3 });

    expect(lv1.levelGoal.kind).toBe('score');
    expect(lv2.levelGoal.kind).toBe('collect_item');
    expect(lv3.levelGoal.kind).toBe('reach_tier');

    const p = getDefaultProgress();
    const day1 = claimDailyLogin(p, { todayKey: '2026-12-09', yesterdayKey: '2026-12-08' });
    expect(day1.awarded).toBe(20);
    expect(day1.next.dailyStreak).toBe(1);

    const day2 = claimDailyLogin(day1.next, { todayKey: '2026-12-10', yesterdayKey: '2026-12-09' });
    expect(day2.awarded).toBe(30);
    expect(day2.next.dailyStreak).toBe(2);
  });

  it('gates +15s revive ad to near-misses and eases after mercyEase', () => {
    const state = createBoard(DIORAMA_THEMES[0], 'arcade', 800, 600, { level: 1 });
    state.score = 100; // 100 / 170 = 58% -> not near-miss
    expect(isNearGoal(state, 0)).toBe(false);
    state.score = 135; // 135 / 170 = 79% -> near-miss!
    expect(isNearGoal(state, 0)).toBe(true);

    const eased = createBoard(DIORAMA_THEMES[0], 'arcade', 800, 600, { level: 4, mercyEase: true });
    expect(eased.levelTargetScore).toBeLessThan(350);
    expect(eased.timeLeft).toBeGreaterThan(24);
  });

  it('keeps score levels 1, 4, and 7 winnable in bot simulation (never 0%)', () => {
    const simulateLevel = (level: number, runs = 15): number => {
      let wins = 0;
      for (let r = 0; r < runs; r++) {
        const state = createBoard(DIORAMA_THEMES[0], 'arcade', 800, 600, { level });
        let nowMs = 1000;
        const dt = 1 / 30;
        while (!state.completed && !state.timeUp) {
          // Bot chases nearest collectible good item and avoids negative items
          let bestTarget = null as null | (typeof state.items)[number];
          let bestDist = Infinity;
          for (const it of state.items) {
            if (it.penalty || it.isHazard || it.collecting) continue;
            if (!canCollectBySize(it.template.radius, state.ripple.radius)) continue;
            const d = Math.hypot(it.x - state.ripple.x, it.y - state.ripple.y);
            if (d < bestDist) {
              bestDist = d;
              bestTarget = it;
            }
          }
          if (bestTarget) {
            const dx = bestTarget.x - state.ripple.tx;
            const dy = bestTarget.y - state.ripple.ty;
            const step = 420 * dt;
            const d = Math.hypot(dx, dy) || 1;
            state.ripple.tx += (dx / d) * Math.min(step, d);
            state.ripple.ty += (dy / d) * Math.min(step, d);
          }
          nowMs += dt * 1000;
          stepGame(state, dt, nowMs, {
            onCollect: () => {},
            onBounce: () => {},
            onLevelUp: () => {},
            onComplete: () => {},
          });
        }
        if (state.completed) wins++;
      }
      return wins / runs;
    };

    expect(simulateLevel(1)).toBeGreaterThanOrEqual(0.6);
    expect(simulateLevel(4)).toBeGreaterThan(0.2);
    expect(simulateLevel(7)).toBeGreaterThan(0.1);
  });
});
