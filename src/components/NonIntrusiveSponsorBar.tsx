import { Coffee, Heart, Megaphone, Sparkles } from 'lucide-react';
import { useEffect } from 'react';
import { MONETIZATION_CONFIG } from '../config/monetization';
import { soundFx } from '../utils/sound';

interface NonIntrusiveSponsorBarProps {
  supporterAdFree: boolean;
  onOpenSupport: () => void;
  variant?: 'home_footer' | 'round_end';
}

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

export function NonIntrusiveSponsorBar({
  supporterAdFree,
  onOpenSupport,
  variant = 'home_footer',
}: NonIntrusiveSponsorBarProps) {
  const hasRealAdsense = Boolean(
    MONETIZATION_CONFIG.adsenseClientId && MONETIZATION_CONFIG.adsenseBannerSlot
  );

  useEffect(() => {
    if (supporterAdFree || !hasRealAdsense) return;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ignore if AdSense script is not loaded offline
    }
  }, [supporterAdFree, hasRealAdsense]);

  if (supporterAdFree) {
    return null;
  }

  return (
    <aside
      aria-label="مساحة راعية غير مزعجة"
      className={`rounded-2xl bg-[#111622] border border-white/10 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
        variant === 'round_end' ? 'mt-4' : 'mt-2'
      }`}
    >
      {hasRealAdsense ? (
        <div className="flex-1 min-h-[60px] flex items-center justify-center overflow-hidden">
          <ins
            className="adsbygoogle block w-full"
            data-ad-client={MONETIZATION_CONFIG.adsenseClientId}
            data-ad-slot={MONETIZATION_CONFIG.adsenseBannerSlot}
            data-ad-format="horizontal"
            data-full-width-responsive="true"
          />
        </div>
      ) : (
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-400/20 flex items-center justify-center text-amber-400 shrink-0">
            <Megaphone className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <span>مساحة رعاية وإعلانات لطيفة</span>
              <span aria-hidden="true">·</span>
              <span>لا تقاطع اللعب أبدًا</span>
            </div>
            <p className="text-xs sm:text-sm font-semibold text-slate-200 truncate">
              استمتع بـ 12 لعبة و100 قضية مجانًا — ادعم استمرار سهرات أو اعرض إعلانك هنا
            </p>
          </div>
        </div>
      )}

      <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            onOpenSupport();
          }}
          className="min-h-[38px] px-3.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-amber-300 font-bold text-xs flex items-center gap-1.5 whitespace-nowrap transition-colors"
        >
          {variant === 'round_end' ? (
            <Coffee className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <Heart className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>دعم وإخفاء</span>
        </button>
      </div>
    </aside>
  );
}

export function SupporterThankYouNote({ onOpenSupport }: { onOpenSupport: () => void }) {
  return (
    <div className="rounded-2xl bg-emerald-500/5 border border-emerald-400/20 px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-emerald-300">
      <div className="flex items-center gap-2">
        <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>وضع الداعم مفعّل · جميع الإعلانات مخفية في سهرتكم</span>
      </div>
      <button
        type="button"
        onClick={() => {
          soundFx.playClick();
          onOpenSupport();
        }}
        className="text-slate-300 hover:text-white underline whitespace-nowrap shrink-0"
      >
        خيارات الدعم
      </button>
    </div>
  );
}
