import { ReactNode } from 'react';

interface SpyCategoryArtProps {
  categoryId: string;
  title: string;
}

const PHOTO_CATEGORIES: Record<string, string> = {
  animals: '/src/assets/images/spy_cat_animals_1796275918490.jpg',
  egyptian_food: '/src/assets/images/spy_cat_food_1796275919674.jpg',
};

const CATEGORY_GRADIENTS: Record<string, string> = {
  random: 'from-emerald-950 via-teal-900 to-amber-950',
  clothes: 'from-indigo-950 via-violet-900 to-slate-900',
  inanimate: 'from-slate-900 via-zinc-800 to-amber-950',
  celebrities: 'from-amber-950 via-yellow-900/70 to-slate-900',
  fruits: 'from-rose-950 via-orange-900/80 to-emerald-950',
  cars: 'from-sky-950 via-slate-900 to-red-950',
  professions: 'from-cyan-950 via-slate-900 to-emerald-950',
  places: 'from-amber-950 via-orange-950 to-indigo-950',
  household: 'from-teal-950 via-slate-900 to-amber-950',
  cartoons: 'from-fuchsia-950 via-purple-900 to-indigo-950',
  funny_weird: 'from-pink-950 via-rose-900 to-amber-950',
  egyptian_slang: 'from-amber-950 via-emerald-950 to-slate-950',
  comedic_awkward: 'from-orange-950 via-rose-950 to-slate-900',
  sarcastic_egyptian: 'from-slate-950 via-amber-900/70 to-rose-950',
  sports: 'from-emerald-950 via-green-900 to-slate-950',
  technology: 'from-cyan-950 via-sky-900 to-slate-950',
  movies_music: 'from-violet-950 via-indigo-950 to-amber-950',
  desserts: 'from-rose-950 via-amber-900/80 to-stone-900',
  sea_nature: 'from-sky-950 via-teal-900 to-emerald-950',
};

function renderVectorIllustration(categoryId: string): ReactNode {
  switch (categoryId) {
    case 'random':
      return (
        <svg viewBox="0 0 120 76" className="w-full h-full" aria-hidden="true">
          <circle cx="28" cy="30" r="18" fill="#10B981" fillOpacity="0.22" />
          <circle cx="92" cy="48" r="22" fill="#F59E0B" fillOpacity="0.18" />
          <rect x="26" y="18" width="28" height="34" rx="5" fill="#064E3B" stroke="#34D399" strokeWidth="2" transform="rotate(-10 40 35)" />
          <rect x="52" y="16" width="28" height="34" rx="5" fill="#1E293B" stroke="#FBBF24" strokeWidth="2" transform="rotate(8 66 33)" />
          <path d="M66 26 L68.5 31 L74 31.5 L69.8 35 L71 40.5 L66 37.5 L61 40.5 L62.2 35 L58 31.5 L63.5 31 Z" fill="#FBBF24" />
        </svg>
      );
    case 'clothes':
      return (
        <svg viewBox="0 0 120 76" className="w-full h-full" aria-hidden="true">
          <path d="M40 16 L50 12 Q60 20 70 12 L80 16 L94 28 L86 40 L76 34 L76 62 L44 62 L44 34 L34 40 L26 28 Z" fill="#6366F1" fillOpacity="0.35" stroke="#A5B4FC" strokeWidth="2" strokeLinejoin="round" />
          <path d="M52 14 Q60 24 68 14" fill="none" stroke="#FDE68A" strokeWidth="2" />
        </svg>
      );
    case 'inanimate':
      return (
        <svg viewBox="0 0 120 76" className="w-full h-full" aria-hidden="true">
          <circle cx="46" cy="38" r="14" fill="#F59E0B" fillOpacity="0.25" stroke="#FBBF24" strokeWidth="2" />
          <circle cx="46" cy="38" r="5" fill="#0F172A" stroke="#FBBF24" strokeWidth="1.5" />
          <path d="M58 38 L92 38 M80 38 L80 48 M88 38 L88 46" stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'celebrities':
      return (
        <svg viewBox="0 0 120 76" className="w-full h-full" aria-hidden="true">
          <path d="M60 12 L66 28 L84 29 L70 40 L75 58 L60 47 L45 58 L50 40 L36 29 L54 28 Z" fill="#F59E0B" fillOpacity="0.35" stroke="#FDE047" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="30" cy="24" r="2.5" fill="#FDE047" />
          <circle cx="92" cy="22" r="2" fill="#FDE047" />
          <circle cx="90" cy="54" r="3" fill="#FBBF24" />
        </svg>
      );
    case 'fruits':
      return (
        <svg viewBox="0 0 120 76" className="w-full h-full" aria-hidden="true">
          <path d="M26 42 A34 26 0 0 0 94 42 Z" fill="#10B981" stroke="#34D399" strokeWidth="2" />
          <path d="M32 42 A28 20 0 0 0 88 42 Z" fill="#F43F5E" />
          <circle cx="50" cy="48" r="1.8" fill="#0F172A" />
          <circle cx="60" cy="52" r="1.8" fill="#0F172A" />
          <circle cx="70" cy="48" r="1.8" fill="#0F172A" />
          <circle cx="42" cy="24" r="9" fill="#F59E0B" fillOpacity="0.85" />
          <path d="M42 15 Q46 9 50 13" fill="none" stroke="#34D399" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'cars':
      return (
        <svg viewBox="0 0 120 76" className="w-full h-full" aria-hidden="true">
          <path d="M22 46 L28 32 L46 24 L76 24 L92 34 L98 46 Z" fill="#0284C7" fillOpacity="0.4" stroke="#38BDF8" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="38" cy="50" r="8" fill="#0F172A" stroke="#E2E8F0" strokeWidth="2.5" />
          <circle cx="82" cy="50" r="8" fill="#0F172A" stroke="#E2E8F0" strokeWidth="2.5" />
          <line x1="14" y1="58" x2="106" y2="58" stroke="#F59E0B" strokeOpacity="0.45" strokeWidth="2" strokeDasharray="6 4" />
        </svg>
      );
    case 'professions':
      return (
        <svg viewBox="0 0 120 76" className="w-full h-full" aria-hidden="true">
          <rect x="34" y="26" width="52" height="34" rx="6" fill="#0EA5E9" fillOpacity="0.25" stroke="#7DD3FC" strokeWidth="2" />
          <path d="M48 26 L48 18 L72 18 L72 26" fill="none" stroke="#FBBF24" strokeWidth="2.5" />
          <line x1="34" y1="40" x2="86" y2="40" stroke="#7DD3FC" strokeWidth="1.5" />
          <rect x="55" y="36" width="10" height="8" rx="2" fill="#FBBF24" />
        </svg>
      );
    case 'places':
      return (
        <svg viewBox="0 0 120 76" className="w-full h-full" aria-hidden="true">
          <circle cx="88" cy="20" r="8" fill="#F59E0B" fillOpacity="0.8" />
          <polygon points="18,60 48,20 78,60" fill="#D97706" fillOpacity="0.45" stroke="#FBBF24" strokeWidth="2" />
          <polygon points="56,60 80,28 104,60" fill="#B45309" fillOpacity="0.55" stroke="#FDE047" strokeWidth="1.8" />
        </svg>
      );
    case 'household':
      return (
        <svg viewBox="0 0 120 76" className="w-full h-full" aria-hidden="true">
          <path d="M26 38 L60 14 L94 38" fill="none" stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="36" y="36" width="48" height="26" rx="4" fill="#14B8A6" fillOpacity="0.25" stroke="#5EEAD4" strokeWidth="2" />
          <rect x="54" y="46" width="12" height="16" rx="2" fill="#FBBF24" fillOpacity="0.7" />
        </svg>
      );
    case 'cartoons':
      return (
        <svg viewBox="0 0 120 76" className="w-full h-full" aria-hidden="true">
          <circle cx="60" cy="40" r="20" fill="#A855F7" fillOpacity="0.3" stroke="#E879F9" strokeWidth="2" />
          <circle cx="42" cy="24" r="9" fill="#A855F7" fillOpacity="0.45" stroke="#E879F9" strokeWidth="2" />
          <circle cx="78" cy="24" r="9" fill="#A855F7" fillOpacity="0.45" stroke="#E879F9" strokeWidth="2" />
          <circle cx="53" cy="38" r="2.5" fill="#FFF" />
          <circle cx="67" cy="38" r="2.5" fill="#FFF" />
          <path d="M52 47 Q60 53 68 47" fill="none" stroke="#FDE047" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'sports':
      return (
        <svg viewBox="0 0 120 76" className="w-full h-full" aria-hidden="true">
          <circle cx="60" cy="38" r="21" fill="#10B981" fillOpacity="0.25" stroke="#E2E8F0" strokeWidth="2.2" />
          <polygon points="60,28 69,35 65,45 55,45 51,35" fill="#0F172A" stroke="#34D399" strokeWidth="1.5" />
          <line x1="60" y1="17" x2="60" y2="28" stroke="#E2E8F0" strokeWidth="1.5" />
          <line x1="41" y1="33" x2="51" y2="35" stroke="#E2E8F0" strokeWidth="1.5" />
          <line x1="79" y1="33" x2="69" y2="35" stroke="#E2E8F0" strokeWidth="1.5" />
        </svg>
      );
    case 'technology':
      return (
        <svg viewBox="0 0 120 76" className="w-full h-full" aria-hidden="true">
          <rect x="40" y="18" width="40" height="40" rx="8" fill="#0284C7" fillOpacity="0.25" stroke="#38BDF8" strokeWidth="2" />
          <rect x="50" y="28" width="20" height="20" rx="3" fill="#38BDF8" fillOpacity="0.4" />
          <path d="M32 30 H40 M32 46 H40 M80 30 H88 M80 46 H88 M52 10 V18 M68 10 V18 M52 58 V66 M68 58 V66" stroke="#7DD3FC" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'movies_music':
      return (
        <svg viewBox="0 0 120 76" className="w-full h-full" aria-hidden="true">
          <rect x="30" y="22" width="44" height="34" rx="4" fill="#6366F1" fillOpacity="0.25" stroke="#A5B4FC" strokeWidth="2" />
          <polygon points="48,32 62,39 48,46" fill="#FBBF24" />
          <circle cx="88" cy="48" r="7" fill="#EC4899" />
          <path d="M93 48 V22 L104 26" fill="none" stroke="#F472B6" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'desserts':
      return (
        <svg viewBox="0 0 120 76" className="w-full h-full" aria-hidden="true">
          <rect x="34" y="34" width="52" height="24" rx="6" fill="#F43F5E" fillOpacity="0.3" stroke="#FDA4AF" strokeWidth="2" />
          <path d="M34 40 Q47 46 60 40 Q73 34 86 40" fill="none" stroke="#FDE68A" strokeWidth="2.5" />
          <circle cx="60" cy="24" r="6" fill="#F43F5E" />
          <path d="M60 18 Q64 12 68 15" fill="none" stroke="#34D399" strokeWidth="2" />
        </svg>
      );
    case 'sea_nature':
      return (
        <svg viewBox="0 0 120 76" className="w-full h-full" aria-hidden="true">
          <circle cx="88" cy="22" r="9" fill="#FDE047" fillOpacity="0.8" />
          <path d="M16 48 Q34 38 52 48 Q70 58 88 48 Q98 42 106 48" fill="none" stroke="#38BDF8" strokeWidth="3" strokeLinecap="round" />
          <path d="M22 58 Q40 48 58 58 Q76 68 94 58" fill="none" stroke="#2DD4BF" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    default:
      // funny_weird, egyptian_slang, comedic_awkward, sarcastic_egyptian
      return (
        <svg viewBox="0 0 120 76" className="w-full h-full" aria-hidden="true">
          <circle cx="60" cy="38" r="21" fill="#F59E0B" fillOpacity="0.22" stroke="#FBBF24" strokeWidth="2" />
          <circle cx="52" cy="33" r="2.5" fill="#FDE047" />
          <path d="M65 33 H72" stroke="#FDE047" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M49 45 Q60 54 71 43" fill="none" stroke="#34D399" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
  }
}

export function SpyCategoryArt({ categoryId, title }: SpyCategoryArtProps) {
  const photoUrl = PHOTO_CATEGORIES[categoryId];
  const gradient = CATEGORY_GRADIENTS[categoryId] ?? 'from-emerald-950 via-slate-900 to-slate-950';

  if (photoUrl) {
    return (
      <div className="relative w-full h-24 sm:h-28 overflow-hidden rounded-xl bg-[#090C12] border border-white/10">
        <img
          src={photoUrl}
          alt={title}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative w-full h-24 sm:h-28 overflow-hidden rounded-xl bg-gradient-to-br ${gradient} border border-white/10 flex items-center justify-center`}
    >
      {renderVectorIllustration(categoryId)}
    </div>
  );
}
