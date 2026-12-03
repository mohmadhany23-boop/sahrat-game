import {
  AlertTriangle,
  Bomb,
  Clapperboard,
  Crown,
  Flame,
  Moon,
  Palette,
  PenTool,
  Play,
  Search,
  Skull,
  Sparkles,
  Users,
  VenetianMask,
  X,
} from 'lucide-react';
import { soundFx } from '../utils/sound';
import { GameId } from './HomeScreen';

interface GameBriefingModalProps {
  gameId: GameId;
  playerCount: number;
  onStartGame: () => void;
  onClose: () => void;
}

interface BriefingContent {
  title: string;
  tagline: string;
  image: string;
  accentText: string;
  accentBg: string;
  Icon: typeof VenetianMask;
  playersRequirement: string;
  steps: string[];
  tip: string;
  isCountCompatible: (count: number) => boolean;
  countHint: (count: number) => string;
}

const BRIEFINGS: Record<GameId, BriefingContent> = {
  spy: {
    title: 'الجاسوس',
    tagline: 'كلمة سرية واحدة، أسئلة ذكية، وجاسوس بيحاول يندمج في القعدة!',
    image: '/src/assets/images/game_spy_art_1796271259047.jpg',
    accentText: 'text-emerald-400',
    accentBg: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950',
    Icon: VenetianMask,
    playersRequirement: '3 إلى 15 لاعبًا · 20 تصنيف · 2100+ كلمة',
    steps: [
      'كل لاعب بيشوف دوره بسرية: المدنيين بيعرفوا الكلمة السرية، والجاسوس (أو اتنين في الأعداد الكبيرة) مبيشوفش الكلمة.',
      'بعد التوزيع، التطبيق بيديكم أوامر مباشرة «مين يسأل مين» مع اقتراحات أسئلة ذكية قبل التصويت.',
      'بعد التصويت السري: لو مسكتوا الجاسوس لسه عنده فرصة أخيرة يخمن الكلمة ويكسب لو عرفها!',
    ],
    tip: 'اسأل أسئلة ذكية نص مكشوفة... ولو أنت الجاسوس اسمع إجابات غيرك كويس قبل ما تجاوب!',
    isCountCompatible: (n) => n >= 3 && n <= 15,
    countHint: (n) => `عددكم الحالي (${n}) محتاج يكون من 3 إلى 15 لاعب (تقدر تعدله من جوه).`,
  },
  king: {
    title: 'الحرامي والملك',
    tagline: 'أربع ورقات سرية: ملك، ظابط، جلاد، وحرامي مستخبي بينكم!',
    image: '/src/assets/images/game_king_art_1796271259449.jpg',
    accentText: 'text-amber-400',
    accentBg: 'bg-amber-500 hover:bg-amber-400 text-slate-950',
    Icon: Crown,
    playersRequirement: '4 لاعبين بالضبط · سخنين وباردين + 64 تحدي',
    steps: [
      'اللعبة بتوزع الـ 4 أدوار بسرية، والظابط بس هو اللي بيظهر قدام الكل عشان يبدأ التحقيق.',
      'الظابط بيخمن مين الحرامي: لو أصاب بيتعاقب الحرامي، ولو غلط بيتعاقب الظابط نفسه!',
      'الملك بيصدر الحكم: ضرب على ظهر اليد (يقدر يجمع سخنين جامد + باردين أخف بحد أقصى 10)، أو تحديات مضحكة، أو عفو ملكي، والجلاد بينفذ!',
    ],
    tip: 'الحرامي الشاطر يبين إنه واثق وهادي عشان يوقع الظابط في الغلط!',
    isCountCompatible: (n) => n === 4,
    countHint: (n) => `الحرامي والملك بتتلعب بـ 4 لاعبين بالضبط (حاليًا ${n}) — تقدر تعدل القائمة جوه قبل البدء.`,
  },
  faster: {
    title: 'أسرع',
    tagline: 'قول كلمة في الموضوع ومرر الموبايل بسرعة قبل ما القنبلة تنفجر في إيدك!',
    image: '/src/assets/images/game_bomb_art_1796271261933.jpg',
    accentText: 'text-orange-400',
    accentBg: 'bg-orange-500 hover:bg-orange-400 text-slate-950',
    Icon: Bomb,
    playersRequirement: '2 إلى 15 لاعبًا · 24 موضوع · 3 أوضاع لعب',
    steps: [
      'اختاروا موضوع من 24 موضوع ووضع اللعب (كلاسيكي بحرف، موضوع حر، أو حرف بيتغير كل دورين).',
      'القنبلة معاها مؤقت سري عشوائي بين دقيقة و3 دقايق محدش يعرف هيفرقع إمتى!',
      'كل لاعب بيقول إجابة جديدة مناسبة ويضغط "قولت الإجابة — مرر القنبلة" ويدي الموبايل للي بعده.',
    ],
    tip: 'متسرحش وأنت ماسك الموبايل... التوتر كله في إن محدش شايف التايمر!',
    isCountCompatible: (n) => n >= 2 && n <= 15,
    countHint: (n) => `تحتاج من 2 إلى 15 لاعب (حاليًا ${n}).`,
  },
  detective: {
    title: 'مين المجرم؟',
    tagline: 'كل لاعب بياخد شخصية مشتبه فيه بأسرار وشهود... وواحد بس هو المجرم!',
    image: '/src/assets/images/game_detective_art_1796271260512.jpg',
    accentText: 'text-sky-400',
    accentBg: 'bg-sky-400 hover:bg-sky-300 text-slate-950',
    Icon: Search,
    playersRequirement: '4 أو 5 لاعبين · 100 قضية بوليسية متكاملة',
    steps: [
      'اقروا قصة الجريمة مع بعض، وبعدين كل لاعب يشوف ملف شخصيته وسرها وأين كان وقت الحادث.',
      'المجرم مسموحله يناور ويحول الشك على غيره، والأبرياء بيشهدوا باللي شافوه ويربطوا الخيوط.',
      'افتحوا الـ 3 مراحل أدلة بالتدريج، سجّلوا شكوككم في دفتر الملاحظات، وبعدها صوّتوا على الجاني!',
    ],
    tip: 'قارنوا التوقيتات كويس: دايمًا فيه تفصيلة صغيرة بتكشف اللي بيكذب!',
    isCountCompatible: (n) => n === 4 || n === 5,
    countHint: (n) => `مين المجرم؟ بتدعم 4 أو 5 لاعبين (حاليًا ${n}) — تقدر تعدل القائمة جوه قبل ما تبدأ.`,
  },
  who_in_us: {
    title: 'مين فينا؟',
    tagline: 'تصويت سري مضحك على ألقاب الشلة... ومين أكتر واحد فيكم يعمل كده؟',
    image: '/src/assets/images/game_who_art_1796274685696.jpg',
    accentText: 'text-amber-400',
    accentBg: 'bg-amber-500 hover:bg-amber-400 text-slate-950',
    Icon: Users,
    playersRequirement: '3 إلى 15 لاعبًا · 120 سؤال مصري طريف',
    steps: [
      'هيظهر سؤال يبدأ بـ "مين فينا..." في مواقف كوميدية أو أكل أو سفر أو أسرار الشلة.',
      'كل لاعب ياخد الموبايل ويصوّت سرًا على اسم الشخص اللي ينطبق عليه الوصف.',
      'بتظهر النسب والترتيب النهائي والكل يعرف مين كسب اللقب بالإجماع!',
    ],
    tip: 'محدش يزعل: اللقب بالضحك، وصوّت باللي قلبك شايفه من غير ما توري اللي جنبك!',
    isCountCompatible: (n) => n >= 3 && n <= 15,
    countHint: (n) => `تحتاج من 3 إلى 15 لاعب (حاليًا ${n}).`,
  },
  charades: {
    title: 'بدون كلام',
    tagline: 'مثّل الفيلم أو الأغنية أو المثل بالإشارة بس قبل ما التايمر يخلص!',
    image: '/src/assets/images/game_charades_art_1796274685348.jpg',
    accentText: 'text-violet-400',
    accentBg: 'bg-violet-500 hover:bg-violet-400 text-white',
    Icon: Clapperboard,
    playersRequirement: '2 إلى 15 لاعبًا · 210 فيلم وأغنية ومثل',
    steps: [
      'اختاروا لعب فريقين أو أدوار فردية، وحددوا مدة الجولة (45 أو 60 أو 90 ثانية).',
      'الممثل بيشوف الجملة في سرية تامة، وبعدين يبدأ التايمر ويمثل بدون نطق ولا همس.',
      'فريقه يخمن أسرع ما يمكن عشان ياخد النقاط ويتصدر اللوحة!',
    ],
    tip: 'ابدأ بإشارة نوع العمل (فيلم / أغنية / مثل) وبعدين قسّم عدد الكلمات بصوابعك!',
    isCountCompatible: (n) => n >= 2 && n <= 15,
    countHint: (n) => `تحتاج من 2 إلى 15 لاعب (حاليًا ${n}).`,
  },
  truth_dare: {
    title: 'صراحة ولا تحدي',
    tagline: 'لف الإزازة العشوائية واختار تجاوب بصراحة أو تنفذ تحدي السهرة!',
    image: '/src/assets/images/game_truth_art_1796274687269.jpg',
    accentText: 'text-emerald-400',
    accentBg: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950',
    Icon: Flame,
    playersRequirement: '2 إلى 15 لاعبًا · 140 بطاقة آمنة ومحترمة',
    steps: [
      'اختاروا أجواء اللعب (عائلي ولطيف أو شبابي ومضحك) أو الاتنين مع بعض.',
      'لف الاختيار العشوائي عشان يختار اللاعب، وبعدها يختار "صراحة" أو "تحدي".',
      'لو نفّذ المطلوب ياخد نقطة، أو يبدّل الكارت لمرة لو محبش يجاوب.',
    ],
    tip: 'اختاروا التحدي لما القعدة تسخن... كل التحديات مصممة للضحك بدون أي إحراج مسيء!',
    isCountCompatible: (n) => n >= 2 && n <= 15,
    countHint: (n) => `تحتاج من 2 إلى 15 لاعب (حاليًا ${n}).`,
  },
  taboo: {
    title: 'كلمة ممنوعة',
    tagline: 'اشرح الكلمة المطلوبة لفريقك بأسرع وقت بس اوعى تنطق الكلمات الممنوعة!',
    image: '/src/assets/images/game_taboo_art_1796274688085.jpg',
    accentText: 'text-rose-400',
    accentBg: 'bg-rose-500 hover:bg-rose-400 text-white',
    Icon: AlertTriangle,
    playersRequirement: '2 إلى 15 لاعبًا · 120 كارت × 4 كلمات محظورة',
    steps: [
      'الشارح بيشرح الكلمة الرئيسية بكلام ووصف ذكي، بس ممنوع تمامًا ينطق أي كلمة من الـ 4 الممنوعة.',
      'مراقب من الفريق المنافس بيقف جنبه على الشاشة ولو سمع كلمة ممنوعة يضغط "ممنوعة! (-1)".',
      'كل إجابة صح تزود الفريق نقطة قبل انتهاء الثواني!',
    ],
    tip: 'استخدم أوصاف غير مباشرة أو مواقف حصلت مع الشلة عشان توصل المعنى بعيد عن الكلمات الممنوعة!',
    isCountCompatible: (n) => n >= 2 && n <= 15,
    countHint: (n) => `تحتاج من 2 إلى 15 لاعب (حاليًا ${n}).`,
  },
  hangman: {
    title: 'المشنقة',
    tagline: 'لعبة الورق القديمة: خمن الكلمة حرف بحرف قبل ما تخلص الـ 6 محاولات!',
    image: '/src/assets/images/game_hangman_art_1796275917292.jpg',
    accentText: 'text-rose-400',
    accentBg: 'bg-rose-500 hover:bg-rose-400 text-white',
    Icon: Skull,
    playersRequirement: '1 إلى 15 لاعبًا · 140+ كلمة + تحدي كلمة سرية',
    steps: [
      'اختاروا كلمات مصنّفة جاهزة أو واحد يكتب كلمة سرية والباقي يحاول يكتشفها.',
      'كل حرف غلط بيقرب الرسم خطوة من المشنقة عند 6 أخطاء!',
      'لو المحاولات خلصت قبل ما تكشفوا الكلمة... بيتنفذ الحكم بمشهد سينمائي حزين!',
    ],
    tip: 'ابدأ بحروف شائعة في العربي زي الألف واللام والميم والنون والياء!',
    isCountCompatible: (n) => n >= 1 && n <= 15,
    countHint: (n) => `تحتاج من 1 إلى 15 لاعب (حاليًا ${n}).`,
  },
  bus_complete: {
    title: 'أتوبيس كومبليت',
    tagline: 'ولد · بنت · حيوان · نبات · جماد · بلد بحرف عشوائي.. وأسرع واحد يضغط «رفعت الأقلام!»',
    image: '/src/assets/images/game_bus_art_1796275916800.jpg',
    accentText: 'text-cyan-400',
    accentBg: 'bg-cyan-500 hover:bg-cyan-400 text-slate-950',
    Icon: PenTool,
    playersRequirement: 'أجهزة متعددة محليًا (Hotspot/Wi-Fi) · نفس الجهاز · ورقة وقلم',
    steps: [
      'اختاروا طريقة اللعب: ربط عدة موبايلات محليًا برمز QR ورابط سريع، أو تمرير نفس الجهاز، أو ورقة وقلم خارجية.',
      'يظهر حرف عشوائي وكل اللاعبين يملوا الخانات بأسرع شكل ممكن.',
      'أول واحد يخلص يضغط «رفعت الأقلام!» فيتقفل للجميع فورًا: 10 للإجابة المختلفة و5 للمتشابهة.',
    ],
    tip: 'عشان تكسب الـ 10 نقط كاملة في أي خانة، فكّر في أسماء نادرة ومش متوقعة بنفس الحرف!',
    isCountCompatible: (n) => n >= 1 && n <= 15,
    countHint: (n) => `تحتاج من 1 إلى 15 لاعب (حاليًا ${n}).`,
  },
  mafia: {
    title: 'مافيا الليل',
    tagline: 'المدينة بتنام بالليل والمافيا تتحرك، والدكتور والمحقق يحاولوا ينقذوها!',
    image: '/src/assets/images/game_mafia_art_1796275918564.jpg',
    accentText: 'text-indigo-400',
    accentBg: 'bg-indigo-500 hover:bg-indigo-400 text-white',
    Icon: Moon,
    playersRequirement: '4 إلى 15 لاعبًا · إدارة تلقائية بدون مذيع خارجي',
    steps: [
      'التطبيق بيوزع الأدوار بسرية (مافيا، دكتور، محقق، مواطنون) من غير ما حد يطلع بره اللعب كمذيع.',
      'بالليل الموبايل يمر بين الأحياء: المافيا تختار ضحية، الدكتور يحمي واحد، والمحقق يفحص شخص.',
      'الصبح الكل يعرف مين نجا ومين اتصاب، وبعدها تصويت سري لإخراج المشتبه فيه!',
    ],
    tip: 'الدكتور ممكن يحمي نفسه لو حس إنه مكشوف، والمحقق لازم يلمّح بذكاء من غير ما يفضح نفسه للمافيا!',
    isCountCompatible: (n) => n >= 4 && n <= 15,
    countHint: (n) => `مافيا الليل بتحتاج من 4 إلى 15 لاعب (حاليًا ${n}).`,
  },
  pictionary: {
    title: 'ارسم وخمّن',
    tagline: 'ارسم الكلمة بصبعك على اللوحة وصحابك يخمنوها قبل التايمر!',
    image: '/src/assets/images/game_draw_art_1796275917844.jpg',
    accentText: 'text-pink-400',
    accentBg: 'bg-pink-500 hover:bg-pink-400 text-white',
    Icon: Palette,
    playersRequirement: '2 إلى 15 لاعبًا · لوحة رسم بألوان وممحاة · 108 كلمة',
    steps: [
      'الرسام يشوف الكلمة المطلوبة في سرية، وبعدين يبدأ التايمر وتفتح لوحة الرسم.',
      'ارسم خطوط واضحة بالألوان المختلفة بدون كتابة حروف أو كلام بصوتك.',
      'لو فريقك خمن صح اضغط «خمنوها! (+1)» واسحب الكلمة اللي بعدها فورًا!',
    ],
    tip: 'ابدأ بشكل عام كبير واضح، وبعدين زوّد التفاصيل اللي تميز الكلمة بسرعة!',
    isCountCompatible: (n) => n >= 2 && n <= 15,
    countHint: (n) => `تحتاج من 2 إلى 15 لاعب (حاليًا ${n}).`,
  },
};

export function GameBriefingModal({
  gameId,
  playerCount,
  onStartGame,
  onClose,
}: GameBriefingModalProps) {
  const briefing = BRIEFINGS[gameId];
  const Icon = briefing.Icon;
  const compatible = briefing.isCountCompatible(playerCount);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`شرح لعبة ${briefing.title}`}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="bg-[#121722] border border-white/15 rounded-t-3xl sm:rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl">
        {/* Top Banner Image */}
        <div className="relative h-40 sm:h-48 w-full bg-[#0D111A] overflow-hidden">
          <img
            src={briefing.image}
            alt={briefing.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#121722] via-[#121722]/45 to-black/30"
          />
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onClose();
            }}
            aria-label="إغلاق الشرح"
            className="absolute top-3 left-3 min-h-[42px] min-w-[42px] rounded-xl bg-black/60 hover:bg-black/80 border border-white/15 flex items-center justify-center text-white"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
          <div className="absolute bottom-3 right-4 left-4 flex items-end gap-3">
            <div className={`w-11 h-11 rounded-xl bg-[#0A0D14]/90 border border-white/15 flex items-center justify-center shrink-0 ${briefing.accentText}`}>
              <Icon className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-extrabold text-white leading-tight">
                {briefing.title}
              </h2>
              <p className="text-xs text-slate-300 mt-0.5 tabular-nums">
                {briefing.playersRequirement}
              </p>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-4">
          <p className="text-sm sm:text-base text-slate-100 font-medium leading-relaxed">
            {briefing.tagline}
          </p>

          <div className="space-y-2.5 bg-[#0D111A] border border-white/10 rounded-2xl p-4">
            <h3 className={`text-xs font-bold ${briefing.accentText}`}>إزاي بنلعبها؟</h3>
            <ul className="space-y-2">
              {briefing.steps.map((step, i) => (
                <li key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
                  <span className="w-5 h-5 rounded-full bg-white/10 text-white font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-start gap-2.5 bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-slate-300 leading-relaxed">
            <Sparkles className={`w-4 h-4 shrink-0 mt-0.5 ${briefing.accentText}`} aria-hidden="true" />
            <span>
              <strong className="text-white">نصيحة السهرة:</strong> {briefing.tip}
            </span>
          </div>

          {!compatible && (
            <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-xl px-3.5 py-2.5 leading-relaxed">
              {briefing.countHint(playerCount)}
            </p>
          )}

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                soundFx.playWhoosh();
                onStartGame();
              }}
              className={`flex-1 min-h-[50px] px-5 rounded-xl font-display font-extrabold text-base flex items-center justify-center gap-2 transition-colors ${briefing.accentBg}`}
            >
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              <span>يلا نبدأ اللعب!</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onClose();
              }}
              className="min-h-[50px] px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 font-semibold text-sm whitespace-nowrap"
            >
              رجوع
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
