export type AnalyticsEventName =
  | 'level_start'
  | 'level_fail'
  | 'level_clear'
  | 'ad_offered'
  | 'ad_watched'
  | 'purchase_complete'
  | 'daily_reward_claimed'
  | 'mission_claimed'
  | 'session_quit';

interface AnalyticsWindow extends Window {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  GameAnalytics?: {
    addDesignEvent: (eventId: string, value?: number) => void;
  };
}

let analyticsBootstrapped = false;

/**
 * Loads Google Analytics 4 (gtag.js) when VITE_GA_MEASUREMENT_ID is set,
 * starting with Consent Mode v2 defaults and updating on user choice.
 */
export function initAnalytics(consentGranted: boolean | null): void {
  if (typeof window === 'undefined') return;
  const measurementId = import.meta.env.VITE_GA_MEASUREMENT_ID?.trim();
  if (!measurementId || analyticsBootstrapped) return;
  analyticsBootstrapped = true;

  const w = window as AnalyticsWindow;
  w.dataLayer = w.dataLayer || [];
  if (typeof w.gtag !== 'function') {
    w.gtag = (...args: unknown[]) => {
      w.dataLayer?.push(args);
    };
  }

  const state = consentGranted === true ? 'granted' : 'denied';
  w.gtag('consent', 'default', {
    ad_storage: state,
    ad_user_data: state,
    ad_personalization: state,
    analytics_storage: state,
  });

  w.gtag('js', new Date());
  w.gtag('config', measurementId, { anonymize_ip: true });

  if (!document.querySelector('script[data-zen-ga4="true"]')) {
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    script.dataset.zenGa4 = 'true';
    document.head.appendChild(script);
  }
}

export function updateAnalyticsConsent(consentGranted: boolean): void {
  if (typeof window === 'undefined') return;
  const w = window as AnalyticsWindow;
  if (typeof w.gtag !== 'function') return;
  const state = consentGranted ? 'granted' : 'denied';
  w.gtag('consent', 'update', {
    ad_storage: state,
    ad_user_data: state,
    ad_personalization: state,
    analytics_storage: state,
  });
}

export function trackEvent(
  eventName: AnalyticsEventName,
  params?: Record<string, string | number | boolean>
): void {
  if (typeof window === 'undefined') return;
  const w = window as AnalyticsWindow;

  if (typeof w.gtag === 'function') {
    w.gtag('event', eventName, params);
  }
  if (w.GameAnalytics?.addDesignEvent) {
    w.GameAnalytics.addDesignEvent(`zen_ripple:${eventName}`, typeof params?.score === 'number' ? params.score : undefined);
  }

  if (import.meta.env.DEV) {
    console.debug(`[analytics] ${eventName}`, params ?? {});
  }
}
