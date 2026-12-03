import { Download, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { soundFx } from '../utils/sound';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          soundFx.playClick();
          install();
        }}
        className="min-h-[40px] px-3.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-xs sm:text-sm font-bold text-amber-300 flex items-center gap-1.5 whitespace-nowrap transition-colors"
      >
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>تثبيت كتطبيق</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          soundFx.playClick();
          setShowGuide(true);
        }}
        className="min-h-[40px] px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs sm:text-sm font-semibold text-slate-300 flex items-center gap-1.5 whitespace-nowrap transition-colors"
      >
        <Smartphone className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
        <span>تثبيت على الموبايل</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-[#121722] border border-white/15 rounded-t-3xl sm:rounded-3xl w-full max-w-md p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="font-display text-lg font-bold text-white">
                تثبيت سهرات على الموبايل (بدون نت)
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="إغلاق"
                className="min-h-[40px] min-w-[40px] rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            {isIOS ? (
              <ol className="space-y-2 text-sm text-slate-300 list-decimal list-inside leading-relaxed">
                <li>اضغط على زر <strong className="text-white">المشاركة (Share)</strong> أسفل المتصفح.</li>
                <li>اختر <strong className="text-white">إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.</li>
                <li>افتح التطبيق من الشاشة الرئيسية واستمتع بوضع الشاشة الكاملة وبدون إنترنت!</li>
              </ol>
            ) : (
              <ol className="space-y-2 text-sm text-slate-300 list-decimal list-inside leading-relaxed">
                <li>افتح قائمة المتصفح (الثلاث نقاط أعلى الشاشة).</li>
                <li>اختر <strong className="text-white">تثبيت التطبيق</strong> أو <strong className="text-white">Add to Home Screen</strong>.</li>
                <li>هيظهر تطبيق <strong className="text-amber-400">سهرات</strong> بأيقونته مباشرة على موبايلك ويعمل بدون إنترنت!</li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[46px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
            >
              فهمت
            </button>
          </div>
        </div>
      )}
    </>
  );
}
