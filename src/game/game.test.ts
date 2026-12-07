import { describe, expect, it } from 'vitest';
import {
  AVOID_HAZARD_TEMPLATE,
  canCollectBySize,
  createBoard,
  resumeArcadeAfterAd,
  stepGame,
} from './engine';
import { DIORAMA_THEMES, hashDateSeed } from './themes';
import {
  ZEN_PASS_24H_ADS,
  ZEN_PASS_PERM_ADS,
  applyBoardCompletion,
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

  it('doubles dewdrops and disables interstitials when Zen Pass is active', () => {
    let p = { ...getDefaultProgress(), boardsCleared: 3 };
    expect(shouldShowInterstitial(p)).toBe(true);

    p = { ...p, zenPassPermanent: true };
    expect(shouldShowInterstitial(p)).toBe(false);

    const { awarded } = applyBoardCompletion(p, {
      baseDewdrops: 25,
      isDaily: false,
      todayKey: '2026-12-08',
    });
    expect(awarded).toBe(50);
  });

  it('cuts hearts on hazard collision in arcade mode and resumes after ad', () => {
    const state = createBoard(DIORAMA_THEMES[0], 'arcade', 800, 600);
    state.hearts = 1;
    state.items.push({
      uid: 999,
      template: AVOID_HAZARD_TEMPLATE,
      x: state.ripple.x,
      y: state.ripple.y,
      vx: 0,
      vy: 0,
      scale: 1,
      rotation: 0,
      wobble: 0,
      collecting: false,
      bounceCooldown: 0,
      isHazard: true,
    });

    stepGame(state, 0.016, 1000, {
      onCollect: () => {},
      onBounce: () => {},
      onLevelUp: () => {},
      onComplete: () => {},
    });

    expect(state.hearts).toBe(0);
    expect(state.outOfChances).toBe(true);

    resumeArcadeAfterAd(state);
    expect(state.hearts).toBe(2);
    expect(state.outOfChances).toBe(false);
  });
});
