export interface SupportTier {
  id: string;
  title: string;
  amountLabel: string;
  description: string;
}

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};

export const MONETIZATION_CONFIG = {
  instapayHandle: env.VITE_SUPPORT_INSTAPAY || '',
  walletNumber: env.VITE_SUPPORT_WALLET || '',
  externalSupportUrl: env.VITE_SUPPORT_URL || '',
  adsenseClientId: env.VITE_ADSENSE_CLIENT || '',
  adsenseBannerSlot: env.VITE_ADSENSE_BANNER_SLOT || '',
  tiers: [
    {
      id: 'coffee',
      title: 'كوباية شاي للسهرة',
      amountLabel: '25 ج.م',
      description: 'دعم بسيط يساهم في استمرارية التطبيق وتغطية الاستضافة.',
    },
    {
      id: 'stories',
      title: 'راعي القضايا الجديدة',
      amountLabel: '75 ج.م',
      description: 'يساعدنا في كتابة قضايا بوليسية وتصنيفات كلمات أكثر.',
    },
    {
      id: 'ad_free',
      title: 'داعم السهرات المميز',
      amountLabel: '150 ج.م',
      description: 'دعم كريم يتيح لك تفعيل وضع السهرة الهادئة بدون أي شريط إعلاني.',
    },
  ] as SupportTier[],
};
