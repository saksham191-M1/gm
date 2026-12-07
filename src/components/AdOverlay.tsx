import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { AD_DESCRIPTIONS, type AdPlacement } from '../services/adService';

interface AdOverlayProps {
  placement: AdPlacement;
  onFinish: () => void;
}

export function AdOverlay({ placement, onFinish }: AdOverlayProps) {
  const info = AD_DESCRIPTIONS[placement];
  const [remaining, setRemaining] = useState(info.durationSec);

  useEffect(() => {
    setRemaining(info.durationSec);
    const interval = window.setInterval(() => {
      setRemaining((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [info.durationSec]);

  useEffect(() => {
    if (remaining !== 0) return;
    const timeout = window.setTimeout(onFinish, 250);
    return () => window.clearTimeout(timeout);
  }, [remaining, onFinish]);

  const pct = ((info.durationSec - remaining) / info.durationSec) * 100;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-md p-4">
      <div className="w-full max-w-md rounded-3xl bg-white/90 p-6 text-slate-800 shadow-2xl border border-white">
        <div className="flex items-center justify-between text-xs font-medium text-teal-700 mb-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1">
            <Sparkles className="w-3.5 h-3.5" />
            Rewarded Sponsor Preview
          </span>
          <span>{remaining > 0 ? `${remaining}s` : 'Ready'}</span>
        </div>

        <h3 className="text-lg font-semibold text-slate-900">{info.title}</h3>
        <p className="mt-1 text-sm text-slate-600">{info.subtitle}</p>

        <div className="mt-5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-gradient-to-r from-teal-400 to-emerald-500 transition-all duration-700"
            style={{ width: `${Math.min(100, Math.max(8, pct))}%` }}
          />
        </div>

        <p className="mt-4 text-[11px] text-slate-400 text-center">
          Dev simulation — connects to Google H5 Ads / AdMob in production
        </p>
      </div>
    </div>
  );
}
