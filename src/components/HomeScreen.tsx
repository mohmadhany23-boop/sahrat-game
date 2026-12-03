import {
  AlertTriangle,
  Bomb,
  Clapperboard,
  Crown,
  Edit3,
  Flame,
  Heart,
  History,
  Moon,
  Palette,
  PenTool,
  PlusCircle,
  Search,
  Skull,
  Users,
  VenetianMask,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { FormEvent, useState } from 'react';
import { SPY_CATEGORIES, SpyWordEntry } from '../data/spyWords';
import { GameIdentifier, Player, RoundHistoryEntry } from '../engine/storage';
import { soundFx } from '../utils/sound';
import { GameBriefingModal } from './GameBriefingModal';
import { NonIntrusiveSponsorBar, SupporterThankYouNote } from './NonIntrusiveSponsorBar';
import { PlayerRosterEditor } from './PlayerRosterEditor';
import { PWAInstallButton } from './PWAInstallButton';

export type GameId = GameIdentifier;

interface HomeScreenProps {
  players: Player[];
  onChangePlayers: (players: Player[]) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onSelectGame: (gameId: GameId) => void;
  customWords: SpyWordEntry[];
  onAddCustomWord: (word: string, categoryId: string) => void;
  history: RoundHistoryEntry[];
  supporterAdFree: boolean;
  onOpenSupport: () => void;
}

interface GameCardSpec {
  id: GameId;
  title: string;
  subtitle: string;
  meta: string;
  image: string;
  accentBorder: string;
  accentText: string;
  Icon: typeof VenetianMask;
}

const GAME_CARDS: GameCardSpec[] = [
  {
    id: 'spy',
    title: 'الجاسوس',
    subtitle: 'كلمة سرية، تمويه، وجاسوس أو اتنين',
    meta: '3–15 لاعب · 20 تصنيف · 2100+ كلمة',
    image: '/src/assets/images/game_spy_art_1796271259047.jpg',
    accentBorder: 'hover:border-emerald-400/50',
    accentText: 'text-emerald-400',
    Icon: VenetianMask,
  },
  {
    id: 'king',
    title: 'الحرامي والملك',
    subtitle: 'أحكام سخنين وباردين معًا + 64 تحدي',
    meta: '4 لاعبين · ضرب مزدوج وعفو',
    image: '/src/assets/images/game_king_art_1796271259449.jpg',
    accentBorder: 'hover:border-amber-400/50',
    accentText: 'text-amber-400',
    Icon: Crown,
  },
  {
    id: 'faster',
    title: 'أسرع',
    subtitle: 'جاوب ومرر القنبلة قبل ما تنفجر',
    meta: '2–15 لاعب · 24 موضوع · 3 أوضاع',
    image: '/src/assets/images/game_bomb_art_1796271261933.jpg',
    accentBorder: 'hover:border-orange-400/50',
    accentText: 'text-orange-400',
    Icon: Bomb,
  },
  {
    id: 'detective',
    title: 'مين المجرم؟',
    subtitle: 'قصص بوليسية، أدلة، واستنتاج',
    meta: '4 أو 5 لاعبين · 100 قضية بوليسية',
    image: '/src/assets/images/game_detective_art_1796271260512.jpg',
    accentBorder: 'hover:border-sky-400/50',
    accentText: 'text-sky-400',
    Icon: Search,
  },
  {
    id: 'who_in_us',
    title: 'مين فينا؟',
    subtitle: 'تصويت سري مضحك على ألقاب الشلة',
    meta: '3–15 لاعب · 120 سؤال مصري',
    image: '/src/assets/images/game_who_art_1796274685696.jpg',
    accentBorder: 'hover:border-amber-400/50',
    accentText: 'text-amber-400',
    Icon: Users,
  },
  {
    id: 'charades',
    title: 'بدون كلام',
    subtitle: 'تمثيل صامت للأفلام والأغاني والأمثال',
    meta: '2–15 لاعب · 210 عبارة تمثيلية',
    image: '/src/assets/images/game_charades_art_1796274685348.jpg',
    accentBorder: 'hover:border-violet-400/50',
    accentText: 'text-violet-400',
    Icon: Clapperboard,
  },
  {
    id: 'truth_dare',
    title: 'صراحة ولا تحدي',
    subtitle: 'عجلة عشوائية بأسئلة وتحديات آمنة',
    meta: '2–15 لاعب · 140 بطاقة سهرة',
    image: '/src/assets/images/game_truth_art_1796274687269.jpg',
    accentBorder: 'hover:border-emerald-400/50',
    accentText: 'text-emerald-400',
    Icon: Flame,
  },
  {
    id: 'taboo',
    title: 'كلمة ممنوعة',
    subtitle: 'اشرح الكلمة بدون نطق الـ 4 ممنوعات',
    meta: '2–15 لاعب · 120 كارت سريعة',
    image: '/src/assets/images/game_taboo_art_1796274688085.jpg',
    accentBorder: 'hover:border-rose-400/50',
    accentText: 'text-rose-400',
    Icon: AlertTriangle,
  },
  {
    id: 'hangman',
    title: 'المشنقة',
    subtitle: 'خمن الكلمة حرف بحرف قبل ما تخلص المحاولات',
    meta: '1–15 لاعب · 140+ كلمة + كلمة سرية',
    image: '/src/assets/images/game_hangman_art_1796275917292.jpg',
    accentBorder: 'hover:border-rose-400/50',
    accentText: 'text-rose-400',
    Icon: Skull,
  },
  {
    id: 'bus_complete',
    title: 'أتوبيس كومبليت',
    subtitle: 'ولد وبنت وجماد وبلد + «رفعت الأقلام!»',
    meta: 'أجهزة متعددة · نفس الجهاز · ورقة وقلم',
    image: '/src/assets/images/game_bus_art_1796275916800.jpg',
    accentBorder: 'hover:border-cyan-400/50',
    accentText: 'text-cyan-400',
    Icon: PenTool,
  },
  {
    id: 'mafia',
    title: 'مافيا الليل',
    subtitle: 'مافيا، دكتور، ومحقق بإدارة آلية بدون مذيع',
    meta: '4–15 لاعب · جولات ليل ونهار مشوقة',
    image: '/src/assets/images/game_mafia_art_1796275918564.jpg',
    accentBorder: 'hover:border-indigo-400/50',
    accentText: 'text-indigo-400',
    Icon: Moon,
  },
  {
    id: 'pictionary',
    title: 'ارسم وخمّن',
    subtitle: 'ارسم بصبعك بالألوان وصحابك يخمنوا أسرع',
    meta: '2–15 لاعب · لوحة رسم حية · 108 كلمة',
    image: '/src/assets/images/game_draw_art_1796275917844.jpg',
    accentBorder: 'hover:border-pink-400/50',
    accentText: 'text-pink-400',
    Icon: Palette,
  },
];

export function HomeScreen({
  players,
  onChangePlayers,
  soundEnabled,
  onToggleSound,
  onSelectGame,
  customWords,
  onAddCustomWord,
  history,
  supporterAdFree,
  onOpenSupport,
}: HomeScreenProps) {
  const [activeModal, setActiveModal] = useState<'players' | 'words' | 'history' | null>(null);
  const [briefingGameId, setBriefingGameId] = useState<GameId | null>(null);
  const [wordText, setWordText] = useState('');
  const [wordCat, setWordCat] = useState(SPY_CATEGORIES[0].id);
  const [wordFeedback, setWordFeedback] = useState('');

  const handleSaveCustomWord = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = wordText.trim();
    if (!cleaned) {
      setWordFeedback('اكتب الكلمة الجديدة الأول.');
      return;
    }
    soundFx.playClick();
    onAddCustomWord(cleaned, wordCat);
    setWordText('');
    setWordFeedback(`تمت إضافة "${cleaned}" لقاعدة كلمات الجاسوس!`);
  };

  return (
    <div className="min-h-screen bg-[#0A0D14] text-slate-100 flex flex-col">
      {/* Compact Header */}
      <header className="sticky top-0 z-30 bg-[#0A0D14]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/src/assets/images/sahrat_emblem_1796271258982.jpg"
              alt="شعار سهرات"
              referrerPolicy="no-referrer"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl object-cover border border-amber-400/30 shrink-0"
            />
            <span className="font-display text-base sm:text-xl font-extrabold text-amber-400 whitespace-nowrap truncate">
              سهرات | SAHRAT
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                setActiveModal('players');
              }}
              aria-label="إدارة اللاعبين"
              className="min-h-[42px] px-2.5 sm:px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs sm:text-sm font-semibold text-slate-200 flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Users className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
              <span className="tabular-nums">اللاعبون ({players.length})</span>
            </button>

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
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-4 sm:py-6 flex flex-col gap-4 sm:gap-5">
        {/* Welcome Hero Banner */}
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-white tracking-tight text-balance">
              اللمة تحلى مع سهرات
            </h1>
            <p className="text-slate-400 text-sm sm:text-base mt-1">
              اختاروا اللعبة، شوفوا الشرح السريع، ومرروا موبايل واحد بينكم بدون إنترنت.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <PWAInstallButton />

            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                setActiveModal('words');
              }}
              className="min-h-[40px] px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs sm:text-sm font-semibold text-slate-300 flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <PlusCircle className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              <span>إضافة كلمات</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                setActiveModal('history');
              }}
              className="min-h-[40px] px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs sm:text-sm font-semibold text-slate-300 flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <History className="w-4 h-4 text-amber-400" aria-hidden="true" />
              <span>سجل الجولات</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onOpenSupport();
              }}
              className="min-h-[40px] px-3.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-400/25 text-xs sm:text-sm font-semibold text-amber-300 flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Heart className="w-4 h-4 text-amber-400" aria-hidden="true" />
              <span>ادعم سهرات</span>
            </button>
          </div>
        </section>

        {/* Active Players Roster Bar (Applied across all 4 games) */}
        <section
          aria-label="اللاعبون المشاركون"
          className="bg-[#121722] border border-white/10 rounded-2xl px-4 py-3 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Users className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <p className="text-xs sm:text-sm text-slate-300 truncate">
              <span className="font-bold text-white">المشاركون الآن ({players.length}): </span>
              {players.map((p) => p.name).join(' · ')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              setActiveModal('players');
            }}
            className="min-h-[36px] px-3 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-400/25 text-xs font-bold text-amber-300 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>تعديل</span>
          </button>
        </section>

        {/* 2x2 Game Grid (Two cards per row on mobile and desktop) */}
        <section aria-label="قائمة الألعاب">
          <div className="grid grid-cols-2 gap-3.5 sm:gap-6">
            {GAME_CARDS.map((card) => {
              const Icon = card.Icon;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setBriefingGameId(card.id);
                  }}
                  className={`group text-right bg-[#151B28] border border-white/10 ${card.accentBorder} rounded-2xl sm:rounded-3xl overflow-hidden flex flex-col transition-all duration-150 active:scale-[0.98] hover:-translate-y-0.5 shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400`}
                >
                  <div className="relative w-full aspect-[4/3] sm:aspect-[16/9] bg-[#0D111A] overflow-hidden">
                    <img
                      src={card.image}
                      alt={card.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#151B28] via-transparent to-black/20"
                    />
                    <div className={`absolute bottom-2.5 right-2.5 sm:bottom-3.5 sm:right-4 w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-[#0A0D14]/85 border border-white/15 flex items-center justify-center ${card.accentText}`}>
                      <Icon className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
                    </div>
                  </div>

                  <div className="p-3.5 sm:p-5 flex-1 flex flex-col justify-between gap-2 w-full">
                    <div>
                      <h2 className="font-display text-lg sm:text-2xl font-extrabold text-white leading-tight">
                        {card.title}
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-300 mt-1 line-clamp-2 leading-relaxed">
                        {card.subtitle}
                      </p>
                    </div>
                    <div className="text-[11px] sm:text-xs text-slate-400 pt-2 border-t border-white/10 tabular-nums">
                      {card.meta}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Non-Intrusive Support / Ad Placement Zone (Home Footer Only) */}
        {supporterAdFree ? (
          <SupporterThankYouNote onOpenSupport={onOpenSupport} />
        ) : (
          <NonIntrusiveSponsorBar
            supporterAdFree={supporterAdFree}
            onOpenSupport={onOpenSupport}
            variant="home_footer"
          />
        )}
      </main>

      {/* Pre-Game Briefing Modal */}
      {briefingGameId && (
        <GameBriefingModal
          gameId={briefingGameId}
          playerCount={players.length}
          onStartGame={() => {
            const target = briefingGameId;
            setBriefingGameId(null);
            onSelectGame(target);
          }}
          onClose={() => setBriefingGameId(null)}
        />
      )}

      {/* Utility Modals */}
      {activeModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-[#121722] border border-white/15 rounded-t-3xl sm:rounded-3xl w-full max-w-xl max-h-[88vh] overflow-y-auto p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
              <h2 className="font-display text-xl font-bold text-white">
                {activeModal === 'players' && 'إدارة قائمة اللاعبين'}
                {activeModal === 'words' && 'توسيع قاعدة كلمات الجاسوس'}
                {activeModal === 'history' && 'سجل جولات السهرة'}
              </h2>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="إغلاق النافذة"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {activeModal === 'players' && (
              <PlayerRosterEditor players={players} onChangePlayers={onChangePlayers} />
            )}

            {activeModal === 'words' && (
              <div className="space-y-4">
                <p className="text-sm text-slate-300">
                  تقدر تضيف كلمات أو مصطلحات خاصة بشلتك أو عيلتك وهتتحفظ محليًا وتظهر في جولات الجاسوس الجاية.
                </p>
                <form onSubmit={handleSaveCustomWord} className="space-y-3">
                  <div>
                    <label htmlFor="custom-word-cat" className="block text-xs text-slate-400 mb-1.5">
                      التصنيف
                    </label>
                    <select
                      id="custom-word-cat"
                      value={wordCat}
                      onChange={(e) => setWordCat(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0A0D14] border border-white/15 text-white text-sm"
                    >
                      {SPY_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="custom-word-input" className="block text-xs text-slate-400 mb-1.5">
                      الكلمة الجديدة
                    </label>
                    <input
                      id="custom-word-input"
                      type="text"
                      value={wordText}
                      onChange={(e) => setWordText(e.target.value)}
                      placeholder="مثلاً: كشري التحرير أو عصير قصب"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0A0D14] border border-white/15 text-white text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full min-h-[46px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm"
                  >
                    حفظ الكلمة في قاعدة البيانات
                  </button>
                </form>

                {wordFeedback && (
                  <p className="text-sm text-emerald-400 font-medium">{wordFeedback}</p>
                )}

                {customWords.length > 0 && (
                  <div className="pt-3 border-t border-white/10">
                    <h3 className="text-xs font-bold text-slate-400 mb-2">
                      الكلمات المضافة محليًا ({customWords.length})
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {customWords.map((cw) => (
                        <span
                          key={cw.id}
                          className="text-xs px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-200"
                        >
                          {cw.word}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeModal === 'history' && (
              <div className="space-y-3">
                {history.length === 0 ? (
                  <p className="text-center text-sm text-slate-400 py-8">
                    لسه مفيش جولات مسجلة. ابدأوا أول لعبة وهيتحفظ ملخصها هنا!
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {history.map((item) => (
                      <li
                        key={item.id}
                        className="p-3.5 rounded-xl bg-[#0D111A] border border-white/10 space-y-1"
                      >
                        <div className="flex items-center justify-between text-xs text-slate-400">
                          <span className="font-bold text-amber-400">{item.gameTitle}</span>
                          <span className="tabular-nums">
                            {new Date(item.timestamp).toLocaleTimeString('ar-EG', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-sm text-slate-200">{item.summary}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
