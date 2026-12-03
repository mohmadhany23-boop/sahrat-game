import { Check, Coffee, Copy, ExternalLink, Heart, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { MONETIZATION_CONFIG } from '../config/monetization';
import { soundFx } from '../utils/sound';

interface SupportModalProps {
  supporterAdFree: boolean;
  onToggleSupporterAdFree: (enabled: boolean) => void;
  onClose: () => void;
}

export function SupportModal({
  supporterAdFree,
  onToggleSupporterAdFree,
  onClose,
}: SupportModalProps) {
  const [selectedTierId, setSelectedTierId] = useState<string>(MONETIZATION_CONFIG.tiers[0].id);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [thankYouShown, setThankYouShown] = useState(false);

  const selectedTier =
    MONETIZATION_CONFIG.tiers.find((t) => t.id === selectedTierId) ?? MONETIZATION_CONFIG.tiers[0];

  const hasPaymentChannel = Boolean(
    MONETIZATION_CONFIG.instapayHandle ||
      MONETIZATION_CONFIG.walletNumber ||
      MONETIZATION_CONFIG.externalSupportUrl
  );

  const handleCopy = async (label: string, value: string) => {
    soundFx.playClick();
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(label);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ادعم سهرات"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="bg-[#121722] border border-white/15 rounded-t-3xl sm:rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-400 shrink-0">
              <Heart className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-white">
                ادعم استمرار سهرات
              </h2>
              <p className="text-xs text-slate-400">
                دعم اختياري يحافظ على الألعاب مجانية وبدون إعلانات مزعجة
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onClose();
            }}
            aria-label="إغلاق نافذة الدعم"
            className="min-h-[42px] min-w-[42px] rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Support Tiers */}
        <div className="space-y-2.5">
          <span className="block text-xs font-bold text-slate-400">اختر باقة تقدير رمزية:</span>
          <div className="grid grid-cols-3 gap-2">
            {MONETIZATION_CONFIG.tiers.map((tier) => {
              const active = tier.id === selectedTierId;
              return (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setSelectedTierId(tier.id);
                    setThankYouShown(false);
                  }}
                  className={`p-3 rounded-2xl border text-center transition-colors ${
                    active
                      ? 'bg-amber-500/20 border-amber-400 text-white'
                      : 'bg-[#0D111A] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <div className="text-sm sm:text-base font-extrabold text-amber-400 tabular-nums">
                    {tier.amountLabel}
                  </div>
                  <div className="text-[11px] font-semibold mt-1 leading-snug">{tier.title}</div>
                </button>
              );
            })}
          </div>
          <p className="text-xs text-slate-300 bg-[#0D111A] border border-white/10 rounded-xl px-3.5 py-2.5 leading-relaxed">
            <Coffee className="w-3.5 h-3.5 text-amber-400 inline ml-1.5" aria-hidden="true" />
            {selectedTier.description}
          </p>
        </div>

        {/* Payment / Sponsor Channels */}
        <div className="space-y-3 bg-[#0D111A] border border-white/10 rounded-2xl p-4">
          <div className="text-xs font-bold text-slate-300">وسائل الدعم والرعاية المتاحة:</div>

          {hasPaymentChannel ? (
            <div className="space-y-2.5">
              {MONETIZATION_CONFIG.instapayHandle && (
                <div className="flex items-center justify-between gap-2 bg-[#151B28] border border-white/10 rounded-xl px-3 py-2.5">
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-400">إنستاباي (InstaPay)</div>
                    <div className="text-sm font-bold text-white truncate" dir="ltr">
                      {MONETIZATION_CONFIG.instapayHandle}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('instapay', MONETIZATION_CONFIG.instapayHandle)}
                    className="min-h-[36px] px-3 rounded-lg bg-amber-500/15 text-amber-300 text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    {copiedKey === 'instapay' ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>تم النسخ</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>نسخ</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {MONETIZATION_CONFIG.walletNumber && (
                <div className="flex items-center justify-between gap-2 bg-[#151B28] border border-white/10 rounded-xl px-3 py-2.5">
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-400">محفظة إلكترونية</div>
                    <div className="text-sm font-bold text-white tabular-nums truncate" dir="ltr">
                      {MONETIZATION_CONFIG.walletNumber}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('wallet', MONETIZATION_CONFIG.walletNumber)}
                    className="min-h-[36px] px-3 rounded-lg bg-amber-500/15 text-amber-300 text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    {copiedKey === 'wallet' ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>تم النسخ</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>نسخ</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {MONETIZATION_CONFIG.externalSupportUrl && (
                <a
                  href={MONETIZATION_CONFIG.externalSupportUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[44px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2"
                >
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                  <span>فتح رابط الدعم المباشر</span>
                </a>
              )}
            </div>
          ) : (
            <div className="text-xs text-slate-300 space-y-2 leading-relaxed">
              <p>
                هذه المساحة مخصصة لاستقبال تبرعات الداعمين (عبر <strong className="text-white">InstaPay</strong> أو <strong className="text-white">محفظة إلكترونية</strong> أو رابط دعم) ولعرض الرعايات اللطيفة في أسفل الشاشة فقط.
              </p>
              <p className="text-slate-400">
                يمكن لمالك التطبيق ربط بيانات التحويل أو معرّف إعلانات AdSense مباشرة من إعدادات البيئة لتظهر هنا فورًا للمستخدمين.
              </p>
            </div>
          )}
        </div>

        {/* Supporter Ad-Free Toggle */}
        <div className="bg-[#151B28] border border-emerald-400/20 rounded-2xl p-4 flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-sm font-bold text-white">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>وضع السهرة الهادئة (بدون إعلانات)</span>
            </div>
            <p className="text-xs text-slate-400">
              إخفاء الشريط الإعلاني اللطيف من الشاشة الرئيسية وملخص الجولات
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={supporterAdFree}
            onClick={() => {
              const next = !supporterAdFree;
              if (next) {
                soundFx.playVictory();
                setThankYouShown(true);
              } else {
                soundFx.playClick();
              }
              onToggleSupporterAdFree(next);
            }}
            className={`min-h-[38px] px-3.5 rounded-xl font-bold text-xs whitespace-nowrap shrink-0 border transition-colors ${
              supporterAdFree
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                : 'bg-[#0D111A] border-white/15 text-slate-300'
            }`}
          >
            {supporterAdFree ? 'مفعّل' : 'تفعيل'}
          </button>
        </div>

        {thankYouShown && (
          <div className="flex items-center gap-2 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-400/25 rounded-xl px-3.5 py-2.5">
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>شكرًا لدعمك! تم تفعيل وضع السهرة الهادئة وإخفاء الشريط الإعلاني.</span>
          </div>
        )}
      </div>
    </div>
  );
}
