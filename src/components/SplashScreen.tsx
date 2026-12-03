import { useEffect } from 'react';

interface SplashScreenProps {
  onFinish: () => void;
}

export function SplashScreen({ onFinish }: SplashScreenProps) {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onFinish();
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [onFinish]);

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6 bg-[#0A0D14] text-center relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(245,158,11,0.14)_0%,rgba(10,13,20,0)_62%)]"
      />
      <div className="relative z-10 flex flex-col items-center animate-splash-enter">
        <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-3xl overflow-hidden border border-amber-400/25 shadow-2xl shadow-amber-500/10 bg-[#141926] mb-6">
          <img
            src="/src/assets/images/sahrat_emblem_1796271258982.jpg"
            alt="شعار سهرات"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-amber-400 mb-2">
          سهرات | SAHRAT
        </h1>
        <p className="text-slate-300 text-base sm:text-lg mb-8">
          اللمة تحلى مع سهرات
        </p>
        <button
          type="button"
          onClick={onFinish}
          className="px-6 py-2.5 min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-sm font-semibold transition-colors whitespace-nowrap"
        >
          تخطي والدخول الآن
        </button>
      </div>
    </main>
  );
}
