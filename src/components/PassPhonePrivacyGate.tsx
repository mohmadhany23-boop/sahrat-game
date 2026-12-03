import { Eye, EyeOff, ShieldAlert, Smartphone } from 'lucide-react';
import { ReactNode, useState } from 'react';
import { soundFx } from '../utils/sound';

interface PassPhonePrivacyGateProps {
  playerName: string;
  playerIndex: number;
  totalPlayers: number;
  accentColorClass?: string;
  revealButtonLabel?: string;
  hideButtonLabel?: string;
  onReveal?: () => void;
  onCompletePlayer: () => void;
  disableHideButton?: boolean;
  children: ReactNode;
}

export function PassPhonePrivacyGate({
  playerName,
  playerIndex,
  totalPlayers,
  accentColorClass = 'bg-amber-500 hover:bg-amber-400 text-slate-950',
  revealButtonLabel,
  hideButtonLabel = 'إخفاء الدور والمتابعة',
  onReveal,
  onCompletePlayer,
  disableHideButton = false,
  children,
}: PassPhonePrivacyGateProps) {
  const [isRevealed, setIsRevealed] = useState(false);

  const handleReveal = () => {
    if (onReveal) {
      onReveal();
    } else {
      soundFx.playReveal();
    }
    setIsRevealed(true);
  };

  const handleHideAndNext = () => {
    soundFx.playHide();
    setIsRevealed(false);
    onCompletePlayer();
  };

  return (
    <section
      aria-live="polite"
      className="bg-[#151B28] border border-white/10 rounded-3xl p-5 sm:p-8 shadow-xl max-w-xl mx-auto w-full"
    >
      <div className="flex items-center justify-between text-xs sm:text-sm text-slate-400 mb-6 pb-4 border-b border-white/10">
        <span>توزيع الأدوار السري</span>
        <span className="tabular-nums font-semibold text-slate-200">
          اللاعب {playerIndex + 1} من {totalPlayers}
        </span>
      </div>

      {!isRevealed ? (
        <div className="text-center py-4">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-400/20 flex items-center justify-center mx-auto mb-5 text-amber-400">
            <Smartphone className="w-8 h-8" aria-hidden="true" />
          </div>
          <p className="text-sm text-slate-400 mb-2">
            مرر الموبايل للي بعدك ومتفتحش الدور غير لما تكون لوحدك.
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mb-6">
            الدور على: <span className="text-amber-400">{playerName}</span>
          </h2>

          <div className="flex items-center justify-center gap-2 text-xs text-slate-400 mb-7">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <span>تأكد إن مفيش حد بيبص على الشاشة معاك</span>
          </div>

          <button
            type="button"
            onClick={handleReveal}
            className={`w-full min-h-[52px] px-6 py-3.5 rounded-2xl font-bold text-base sm:text-lg flex items-center justify-center gap-2.5 transition-transform active:scale-[0.98] ${accentColorClass}`}
          >
            <Eye className="w-5 h-5" aria-hidden="true" />
            <span>{revealButtonLabel ?? `أنا ${playerName} · اعرض دوري`}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          <div>{children}</div>
          <button
            type="button"
            disabled={disableHideButton}
            onClick={handleHideAndNext}
            className="w-full min-h-[52px] px-6 py-3.5 rounded-2xl bg-slate-800 hover:bg-slate-700 disabled:bg-slate-900 disabled:text-slate-500 disabled:border-white/5 text-white border border-white/15 font-bold text-base flex items-center justify-center gap-2.5 transition-transform active:scale-[0.98]"
          >
            <EyeOff className="w-5 h-5" aria-hidden="true" />
            <span>{hideButtonLabel}</span>
          </button>
        </div>
      )}
    </section>
  );
}
