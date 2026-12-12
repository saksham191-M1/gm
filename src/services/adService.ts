export type AdPlacement =
  | 'zen-pass-credential'
  | 'double-dewdrops'
  | 'magnet-boost'
  | 'size-boost'
  | 'double-rate-boost'
  | 'extra-time-arcade'
  | 'skip-level-arcade'
  | 'daily-double'
  | 'post-board-interstitial';

export type AdProviderName = 'h5-ads' | 'poki' | 'crazygames' | 'admob-capacitor' | 'dev-overlay' | 'none';

export interface AdRequest {
  placement: AdPlacement;
  title: string;
  subtitle: string;
  durationSec: number;
}

export const AD_DESCRIPTIONS: Record<AdPlacement, Omit<AdRequest, 'placement'>> = {
  'zen-pass-credential': {
    title: 'Earning Zen Pass Credential',
    subtitle: 'Dev preview — unlocking No-Ads & 1.5× Treats',
    durationSec: 3,
  },
  'double-dewdrops': {
    title: 'Morning Feast Bonus (1.5×)',
    subtitle: 'Dev preview — boosting earned Treats by 1.5×',
    durationSec: 3,
  },
  'magnet-boost': {
    title: 'Magnet Breeze Boost',
    subtitle: 'Dev preview — pulling food items gently for 15s',
    durationSec: 3,
  },
  'size-boost': {
    title: 'Size Up (+1 Tier)',
    subtitle: 'Dev preview — expanding your collector size',
    durationSec: 3,
  },
  'double-rate-boost': {
    title: '1.5× Food Rain & Score (15s)',
    subtitle: 'Dev preview — boosting drop rate and points by 1.5×',
    durationSec: 3,
  },
  'extra-time-arcade': {
    title: 'Revive (+15s Extra Time)',
    subtitle: 'Dev preview — adding 15 seconds to finish this level',
    durationSec: 3,
  },
  'skip-level-arcade': {
    title: 'Skip to Next Feast Level',
    subtitle: 'Dev preview — advancing to the next level with your score',
    durationSec: 3,
  },
  'daily-double': {
    title: 'Double Daily Reward (2×)',
    subtitle: 'Dev preview — doubling today’s login calendar reward',
    durationSec: 3,
  },
  'post-board-interstitial': {
    title: 'Short Break',
    subtitle: 'Dev preview — earn a Zen Pass anytime for zero interruptions',
    durationSec: 4,
  },
};

interface PlatformWindow extends Window {
  adsbygoogle?: unknown[] & { requestNonPersonalizedAds?: number };
  adConfig?: (opts: {
    preloadAdBreaks?: 'on' | 'auto';
    sound?: 'on' | 'off';
    onReady?: () => void;
  }) => void;
  adBreak?: (opts: {
    type: 'reward' | 'next' | 'start' | 'pause' | 'browse';
    name: string;
    beforeAd?: () => void;
    beforeReward?: (showAdFn: () => void) => void;
    adViewed?: () => void;
    adDismissed?: () => void;
    afterAd?: () => void;
  }) => void;
  PokiSDK?: {
    rewardedBreak: () => Promise<boolean>;
    commercialBreak: () => Promise<void>;
  };
  CrazyGames?: {
    SDK?: {
      ad?: {
        requestAd: (type: 'rewarded' | 'midgame', cb: { adFinished: () => void; adError: () => void }) => void;
      };
    };
  };
  Capacitor?: {
    Plugins?: {
      AdMob?: {
        showRewardVideoAd: () => Promise<{ amount: number }>;
        showInterstitial: () => Promise<void>;
      };
    };
  };
}

let h5AdsBootstrapped = false;

/**
 * Loads Google AdSense H5 Games Ads (adBreak/adConfig) when VITE_ADSENSE_CLIENT_ID
 * is configured, and applies the player's consent preference.
 */
export function initAdSdk(consentGranted: boolean | null): void {
  if (typeof window === 'undefined') return;
  const w = window as PlatformWindow;

  w.adsbygoogle = w.adsbygoogle || [];
  w.adsbygoogle.requestNonPersonalizedAds = consentGranted === true ? 0 : 1;

  const clientId = import.meta.env.VITE_ADSENSE_CLIENT_ID?.trim();
  if (!clientId || h5AdsBootstrapped) return;
  h5AdsBootstrapped = true;

  if (typeof w.adBreak !== 'function') {
    w.adBreak = (o) => {
      w.adsbygoogle?.push(o);
    };
    w.adConfig = (o) => {
      w.adsbygoogle?.push(o);
    };
  }

  const existingScript = document.querySelector('script[data-zen-h5-ads="true"]');
  if (!existingScript) {
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(clientId)}`;
    script.crossOrigin = 'anonymous';
    script.dataset.zenH5Ads = 'true';
    if (import.meta.env.VITE_H5_ADS_TEST_MODE === 'true') {
      script.setAttribute('data-adbreak-test', 'on');
    }
    document.head.appendChild(script);
  }

  w.adConfig?.({ preloadAdBreaks: 'on', sound: 'on' });
}

export function updateAdConsent(consentGranted: boolean): void {
  if (typeof window === 'undefined') return;
  const w = window as PlatformWindow;
  w.adsbygoogle = w.adsbygoogle || [];
  w.adsbygoogle.requestNonPersonalizedAds = consentGranted ? 0 : 1;
}

export function detectAdProvider(): AdProviderName {
  if (typeof window === 'undefined') return 'none';
  if (import.meta.env.VITE_HIDE_ADS === 'true' || import.meta.env.MODE === 'crazygames') {
    return 'none';
  }
  const w = window as PlatformWindow;
  if (typeof w.adBreak === 'function') return 'h5-ads';
  if (w.PokiSDK) return 'poki';
  if (w.CrazyGames?.SDK?.ad) return 'crazygames';
  if (w.Capacitor?.Plugins?.AdMob) return 'admob-capacitor';
  if (import.meta.env.DEV) return 'dev-overlay';
  return 'none';
}

export function isAdProviderAvailable(): boolean {
  return detectAdProvider() !== 'none';
}

/**
 * Unified ad runner. Uses the active real SDK (H5 Ads, Poki, CrazyGames, AdMob)
 * in production, and falls back to the simulated overlay ONLY in local dev.
 */
export function showAd(
  placement: AdPlacement,
  callbacks: {
    onRewarded: () => void;
    onClosed?: () => void;
    onDevOverlay: (placement: AdPlacement) => void;
  }
): void {
  const provider = detectAdProvider();
  const w = typeof window !== 'undefined' ? (window as PlatformWindow) : undefined;
  const isInterstitial = placement === 'post-board-interstitial';

  if (provider === 'h5-ads' && w?.adBreak) {
    if (isInterstitial) {
      w.adBreak({ type: 'next', name: placement, afterAd: () => callbacks.onClosed?.() });
    } else {
      w.adBreak({
        type: 'reward',
        name: placement,
        beforeReward: (showAdFn) => showAdFn(),
        adViewed: () => callbacks.onRewarded(),
        adDismissed: () => callbacks.onClosed?.(),
      });
    }
    return;
  }

  if (provider === 'poki' && w?.PokiSDK) {
    if (isInterstitial) {
      void w.PokiSDK.commercialBreak().finally(() => callbacks.onClosed?.());
    } else {
      void w.PokiSDK.rewardedBreak().then((ok) => {
        if (ok) callbacks.onRewarded();
        callbacks.onClosed?.();
      });
    }
    return;
  }

  if (provider === 'crazygames' && w?.CrazyGames?.SDK?.ad) {
    w.CrazyGames.SDK.ad.requestAd(isInterstitial ? 'midgame' : 'rewarded', {
      adFinished: () => {
        if (!isInterstitial) callbacks.onRewarded();
        callbacks.onClosed?.();
      },
      adError: () => callbacks.onClosed?.(),
    });
    return;
  }

  if (provider === 'admob-capacitor' && w?.Capacitor?.Plugins?.AdMob) {
    const admob = w.Capacitor.Plugins.AdMob;
    if (isInterstitial) {
      void admob.showInterstitial().finally(() => callbacks.onClosed?.());
    } else {
      void admob.showRewardVideoAd().then(() => {
        callbacks.onRewarded();
        callbacks.onClosed?.();
      }).catch(() => callbacks.onClosed?.());
    }
    return;
  }

  if (provider === 'dev-overlay') {
    callbacks.onDevOverlay(placement);
  }
}
