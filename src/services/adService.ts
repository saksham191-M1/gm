export type AdPlacement =
  | 'zen-pass-credential'
  | 'double-dewdrops'
  | 'magnet-boost'
  | 'size-boost'
  | 'double-rate-boost'
  | 'extra-time-arcade'
  | 'skip-level-arcade'
  | 'post-board-interstitial';

export interface AdRequest {
  placement: AdPlacement;
  title: string;
  subtitle: string;
  durationSec: number;
}

export const AD_DESCRIPTIONS: Record<AdPlacement, Omit<AdRequest, 'placement'>> = {
  'zen-pass-credential': {
    title: 'Earning Zen Pass Credential',
    subtitle: 'Sponsor message — unlocking No-Ads & 2x Dewdrops for free',
    durationSec: 3,
  },
  'double-dewdrops': {
    title: 'Morning Feast Bonus (1.5×)',
    subtitle: 'Sponsor message — boosting your earned Treats by 1.5×',
    durationSec: 3,
  },
  'magnet-boost': {
    title: 'Magnet Breeze Boost',
    subtitle: 'Sponsor message — pulling target items gently for 15s',
    durationSec: 3,
  },
  'size-boost': {
    title: 'Size Up (+1 Tier)',
    subtitle: 'Sponsor message — expanding your 3D Feast Hole',
    durationSec: 3,
  },
  'double-rate-boost': {
    title: '1.5× Food Rain & Score (15s)',
    subtitle: 'Sponsor message — boosting drop rate and points by 1.5× for 15 seconds!',
    durationSec: 3,
  },
  'extra-time-arcade': {
    title: 'Extra Time (+15s)',
    subtitle: 'Sponsor message — adding 15 seconds to beat this Feast Level!',
    durationSec: 3,
  },
  'skip-level-arcade': {
    title: 'Skip to Next Feast Level',
    subtitle: 'Sponsor message — advancing to the next level with your score!',
    durationSec: 3,
  },
  'post-board-interstitial': {
    title: 'Short Break',
    subtitle: 'Earn a Zen Pass via ads anytime for zero interruptions',
    durationSec: 4,
  },
};

interface H5Window extends Window {
  adBreak?: (opts: {
    type: 'reward' | 'next';
    name: string;
    beforeReward?: (showAdFn: () => void) => void;
    adViewed?: () => void;
    adDismissed?: () => void;
    afterAd?: () => void;
  }) => void;
}

/**
 * Attempts to trigger a real platform Ad SDK (Google H5 Games Ads) if present.
 * Returns true if the platform SDK handled the ad; false to fall back to dev AdOverlay.
 */
export function tryPlatformAd(
  placement: AdPlacement,
  onRewarded: () => void,
  onClosed?: () => void
): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as H5Window;
  if (typeof w.adBreak !== 'function') return false;

  if (placement === 'post-board-interstitial') {
    w.adBreak({
      type: 'next',
      name: placement,
      afterAd: () => onClosed?.(),
    });
    return true;
  }

  w.adBreak({
    type: 'reward',
    name: placement,
    beforeReward: (showAdFn) => showAdFn(),
    adViewed: () => onRewarded(),
    adDismissed: () => onClosed?.(),
  });
  return true;
}
