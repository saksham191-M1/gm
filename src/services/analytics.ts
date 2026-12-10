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
  gtag?: (cmd: string, eventName: string, params?: Record<string, unknown>) => void;
  GameAnalytics?: {
    addDesignEvent: (eventId: string, value?: number) => void;
  };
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
