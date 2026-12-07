export type AdPlacement =
  | 'zen-pass-credential'
  | 'double-dewdrops'
  | 'magnet-boost'
  | 'size-boost'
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
    title: 'Morning Dew Bonus (2x)',
    subtitle: 'Sponsor message — doubling your earned Dewdrops',
    durationSec: 3,
  },
  'magnet-boost': {
    title: 'Magnet Breeze Boost',
    subtitle: 'Sponsor message — pulling target items gently for 15s',
    durationSec: 3,
  },
  'size-boost': {
    title: 'Ripple Bloom (+1 Tier)',
    subtitle: 'Sponsor message — expanding your singing-bowl ripple',
    durationSec: 3,
  },
  'post-board-interstitial': {
    title: 'Short Break',
    subtitle: 'Earn a Zen Pass via ads anytime for zero interruptions',
    durationSec: 2,
  },
};
