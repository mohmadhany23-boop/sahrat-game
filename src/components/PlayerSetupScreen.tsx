import { ArrowLeft, CheckCircle2, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { Player } from '../engine/storage';
import { soundFx } from '../utils/sound';
import { PlayerRosterEditor } from './PlayerRosterEditor';

interface PlayerSetupScreenProps {
  players: Player[];
  onChangePlayers: (players: Player[]) => void;
  onConfirm: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
}

export function PlayerSetupScreen({
  players,
  onChangePlayers,
  onConfirm,
  soundEnabled,
  onToggleSound,
}: PlayerSetupScreenProps) {
  const canProceed = players.length >= 2;

  return (
    <div className="min-h-screen bg-[#0A0D14] text-slate-100 flex flex-col">
      <header className="sticky top-0 z-30 bg-[#0A0D14]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img
              src="/src/assets/images/sahrat_emblem_1796271258982.jpg"
              alt="شعار سهرات"
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-xl object-cover border border-amber-400/30 shrink-0"
            />
            <span className="font-display text-base sm:text-xl font-extrabold text-amber-400 whitespace-nowrap">
              سهرات | SAHRAT
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'كتم الصوت' : 'تشغيل الصوت'}
            className="min-h-[42px] min-w-[42px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 flex items-center justify-center transition-colors"
          >
            {soundEnabled ? (
              <Volume2 className="w-5 h-5 text-amber-400" aria-hidden="true" />
            ) : (
              <VolumeX className="w-5 h-5 text-slate-500" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col justify-between gap-6">
        <div className="space-y-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-amber-400 text-xs sm:text-sm font-bold">
              <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>الخطوة الأولى · تجهيز القعدة</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
              مين في السهرة النهارده؟
            </h1>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              سجلوا أسماءكم مرة واحدة هنا، وهتتطبق تلقائيًا جوه الـ 8 ألعاب كلهم وتقدروا تعدلوها في أي وقت.
            </p>
          </div>

          <PlayerRosterEditor
            players={players}
            onChangePlayers={onChangePlayers}
            minPlayers={2}
            maxPlayers={15}
            title="أسماء لاعبي السهرة"
          />

          <div className="bg-[#121722] border border-white/10 rounded-2xl p-4 space-y-2 text-xs sm:text-sm text-slate-300">
            <div className="flex items-center gap-2 font-bold text-white">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>توافق الألعاب حسب العدد الحالي ({players.length} لاعبين):</span>
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-slate-400 pr-1">
              <li>• أسرع / بدون كلام / صراحة / ممنوعة: {players.length >= 2 ? 'جاهزة (2–15 لاعب)' : 'تحتاج لاعبين على الأقل'}</li>
              <li>• الجاسوس ومين فينا؟: {players.length >= 3 ? 'جاهزة (3–15 لاعب)' : 'تحتاج 3 لاعبين على الأقل'}</li>
              <li>• مين المجرم؟ (100 قضية): {players.length === 4 || players.length === 5 ? 'جاهزة (4 أو 5 لاعبين)' : 'تحتاج 4 أو 5 لاعبين'}</li>
              <li>• الحرامي والملك: {players.length === 4 ? 'جاهزة (4 لاعبين)' : 'تحتاج 4 لاعبين بالضبط'}</li>
            </ul>
          </div>
        </div>

        <div className="pt-2 pb-4">
          <button
            type="button"
            disabled={!canProceed}
            onClick={() => {
              soundFx.playReveal();
              onConfirm();
            }}
            className="w-full min-h-[54px] px-6 rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-display font-extrabold text-base sm:text-lg flex items-center justify-center gap-2.5 shadow-lg shadow-amber-500/15 transition-all active:scale-[0.99]"
          >
            <span>اعتماد الأسماء والدخول للألعاب</span>
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </main>
    </div>
  );
}
