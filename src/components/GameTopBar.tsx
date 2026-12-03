import { ArrowRight, Volume2, VolumeX } from 'lucide-react';
import { soundFx } from '../utils/sound';

interface GameTopBarProps {
  title: string;
  subtitle?: string;
  onBackHome: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
}

export function GameTopBar({
  title,
  subtitle,
  onBackHome,
  soundEnabled,
  onToggleSound,
}: GameTopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-[#0A0D14]/92 backdrop-blur-md border-b border-white/10">
      <div className="max-w-4xl mx-auto px-4 h-14 sm:h-16 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            onBackHome();
          }}
          aria-label="العودة للقائمة الرئيسية"
          className="min-h-[44px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
          <span>الرئيسية</span>
        </button>

        <div className="text-center min-w-0">
          <h1 className="font-display text-base sm:text-xl font-extrabold text-white truncate">
            {title}
          </h1>
          {subtitle && (
            <p className="text-[11px] sm:text-xs text-slate-400 truncate">{subtitle}</p>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleSound}
          aria-label={soundEnabled ? 'كتم الصوت' : 'تشغيل الصوت'}
          className="min-h-[44px] min-w-[44px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 flex items-center justify-center shrink-0 transition-colors"
        >
          {soundEnabled ? (
            <Volume2 className="w-5 h-5 text-amber-400" aria-hidden="true" />
          ) : (
            <VolumeX className="w-5 h-5 text-slate-500" aria-hidden="true" />
          )}
        </button>
      </div>
    </header>
  );
}
