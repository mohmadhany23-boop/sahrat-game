import {
  CheckCircle2,
  EyeOff,
  HelpCircle,
  MessageSquare,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Users,
  VenetianMask,
  Vote,
} from 'lucide-react';
import { FormEvent, useState } from 'react';
import { GameTopBar } from '../components/GameTopBar';
import { PassPhonePrivacyGate } from '../components/PassPhonePrivacyGate';
import { PlayerRosterEditor } from '../components/PlayerRosterEditor';
import { SpyCategoryArt } from '../components/SpyCategoryArt';
import { BUILTIN_SPY_WORDS, getSpyCategoryName, SPY_CATEGORIES, SpyWordEntry } from '../data/spyWords';
import {
  assignSpyRoles,
  buildSpyGuessOptions,
  checkSpyWordGuess,
  generateSpyQuestionOrders,
  pickSpySuggestedQuestion,
  pickSpyWord,
  SpyAssignment,
  SpyQuestionOrder,
  SpyVoteResult,
  tallySpyVotes,
} from '../engine/spyEngine';
import { Player } from '../engine/storage';
import { soundFx } from '../utils/sound';

type SpyPhase = 'setup' | 'reveal' | 'discussion' | 'voting' | 'spy_guess' | 'result';

interface SpyGameProps {
  players: Player[];
  onChangePlayers: (players: Player[]) => void;
  usedWordIds: string[];
  customWords: SpyWordEntry[];
  onWordUsed: (nextUsedIds: string[]) => void;
  onRecordHistory: (summary: string) => void;
  onBackHome: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
}

export function SpyGame({
  players,
  onChangePlayers,
  usedWordIds,
  customWords,
  onWordUsed,
  onRecordHistory,
  onBackHome,
  soundEnabled,
  onToggleSound,
}: SpyGameProps) {
  const [phase, setPhase] = useState<SpyPhase>('setup');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('random');
  const [requestedSpyCount, setRequestedSpyCount] = useState<1 | 2>(1);
  const [showCategoryToSpy, setShowCategoryToSpy] = useState<boolean>(true);

  const [currentWord, setCurrentWord] = useState<SpyWordEntry | null>(null);
  const [assignments, setAssignments] = useState<SpyAssignment[]>([]);
  const [spyPlayerIds, setSpyPlayerIds] = useState<string[]>([]);
  const [revealIndex, setRevealIndex] = useState<number>(0);

  const [questionOrders, setQuestionOrders] = useState<SpyQuestionOrder[]>([]);
  const [orderIndex, setOrderIndex] = useState<number>(0);
  const [showCamoHint, setShowCamoHint] = useState<boolean>(false);

  const [voterIndex, setVoterIndex] = useState<number>(0);
  const [selectedVoteId, setSelectedVoteId] = useState<string>('');
  const [votes, setVotes] = useState<Record<string, string>>({});
  const [voteResult, setVoteResult] = useState<SpyVoteResult | null>(null);

  const [guessOptions, setGuessOptions] = useState<string[]>([]);
  const [typedGuess, setTypedGuess] = useState<string>('');
  const [spyGuessCorrect, setSpyGuessCorrect] = useState<boolean | null>(null);
  const [setupError, setSetupError] = useState<string>('');

  const totalPoolCount = BUILTIN_SPY_WORDS.length + customWords.length;
  const isValidPlayerCount = players.length >= 3 && players.length <= 15;
  const canUseTwoSpies = players.length >= 6;
  const effectiveSpyCount: 1 | 2 = canUseTwoSpies && requestedSpyCount === 2 ? 2 : 1;

  const startRound = () => {
    if (!isValidPlayerCount) {
      setSetupError('لازم يكون فيه من 3 لـ 15 لاعب عشان تبدأوا لعبة الجاسوس.');
      return;
    }
    setSetupError('');
    soundFx.playWhoosh();

    const { wordEntry, nextUsedIds } = pickSpyWord(selectedCategoryId, usedWordIds, customWords);
    onWordUsed(nextUsedIds);

    const { spyPlayerIds: chosenSpies, assignments: roleList } = assignSpyRoles(
      players,
      wordEntry,
      Math.random,
      effectiveSpyCount
    );
    const orders = generateSpyQuestionOrders(players, wordEntry.categoryId);
    setCurrentWord(wordEntry);
    setSpyPlayerIds(chosenSpies);
    setAssignments(roleList);
    setQuestionOrders(orders);
    setOrderIndex(0);
    setShowCamoHint(false);
    setRevealIndex(0);
    setVotes({});
    setVoterIndex(0);
    setSelectedVoteId('');
    setVoteResult(null);
    setSpyGuessCorrect(null);
    setTypedGuess('');
    setGuessOptions(buildSpyGuessOptions(wordEntry, customWords, 6));
    setPhase('reveal');
  };

  const handleRevealNext = () => {
    if (revealIndex + 1 < assignments.length) {
      setRevealIndex(revealIndex + 1);
    } else {
      soundFx.playMysteryClue();
      setOrderIndex(0);
      setShowCamoHint(false);
      setPhase('discussion');
    }
  };

  const handleNextQuestionOrder = () => {
    soundFx.playClick();
    setShowCamoHint(false);
    if (orderIndex + 1 < questionOrders.length) {
      setOrderIndex((prev) => prev + 1);
    } else {
      const bonusOrders = generateSpyQuestionOrders(players, currentWord?.categoryId ?? 'random');
      setQuestionOrders(bonusOrders);
      setOrderIndex(0);
    }
  };

  const handleStartVoting = () => {
    soundFx.playClick();
    setVoterIndex(0);
    setSelectedVoteId('');
    setVotes({});
    setPhase('voting');
  };

  const spyNamesList = players
    .filter((p) => spyPlayerIds.includes(p.id))
    .map((p) => p.name)
    .join(' و ');

  const handleConfirmVoterChoice = () => {
    const currentVoter = players[voterIndex];
    if (!currentVoter || !selectedVoteId) return;
    soundFx.playVoteCast();

    const nextVotes = { ...votes, [currentVoter.id]: selectedVoteId };
    setVotes(nextVotes);
    setSelectedVoteId('');

    if (voterIndex + 1 < players.length) {
      setVoterIndex(voterIndex + 1);
    } else {
      const outcome = tallySpyVotes(nextVotes, players, spyPlayerIds);
      setVoteResult(outcome);
      if (outcome.spyCaught) {
        soundFx.playSuspicion();
        setPhase('spy_guess');
      } else {
        soundFx.playDefeat();
        onRecordHistory(
          `الجاسوس (${spyNamesList}) كسب الجولة ومحدش قدر يكشفه! الكلمة كانت: ${currentWord?.word ?? ''}`
        );
        setPhase('result');
      }
    }
  };

  const handleSpyGuessSubmit = (guessValue: string) => {
    if (!currentWord) return;
    const isHit = checkSpyWordGuess(guessValue, currentWord.word);
    setSpyGuessCorrect(isHit);
    if (isHit) {
      soundFx.playDefeat();
      onRecordHistory(
        `الجاسوس (${spyNamesList}) اتكشف في التصويت بس خطف الفوز بتخمين الكلمة (${currentWord.word})!`
      );
    } else {
      soundFx.playVictory();
      onRecordHistory(
        `الفريق كسب وكشف الجاسوس (${spyNamesList})! الكلمة السرية كانت: ${currentWord.word}`
      );
    }
    setPhase('result');
  };

  const handleTypedGuessForm = (e: FormEvent) => {
    e.preventDefault();
    if (!typedGuess.trim()) return;
    handleSpyGuessSubmit(typedGuess);
  };

  const caughtSpyName =
    players.find((p) => p.id === voteResult?.accusedPlayerId)?.name ?? spyNamesList;
  const currentAssignment = assignments[revealIndex];
  const currentVoter = players[voterIndex];

  const fellowSpyNames = currentAssignment?.isSpy
    ? assignments
        .filter((a) => a.isSpy && a.playerId !== currentAssignment.playerId)
        .map((a) => a.playerName)
    : [];

  return (
    <div className="min-h-screen bg-[#0A0D14] text-slate-100 flex flex-col">
      <GameTopBar
        title="الجاسوس"
        subtitle={
          currentWord
            ? `التصنيف: ${getSpyCategoryName(currentWord.categoryId)}`
            : `${totalPoolCount} كلمة · 20 تصنيف`
        }
        onBackHome={onBackHome}
        soundEnabled={soundEnabled}
        onToggleSound={onToggleSound}
      />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 sm:py-8 space-y-6">
        {phase === 'setup' && (
          <div className="space-y-6">
            <section className="bg-[#151B28] border border-white/10 rounded-3xl p-5 space-y-2">
              <h2 className="font-display text-xl font-extrabold text-emerald-400">
                يلا نبدأ السهرة!
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                كل اللاعبين هيعرفوا نفس الكلمة السرية من أصل <strong className="text-white">{totalPoolCount} كلمة</strong> في 20 تصنيف، ما عدا <strong className="text-rose-400">الجاسوس</strong>. اسألوا بعض بذكاء عشان تكشفوه قبل ما يخمن الكلمة!
              </p>
            </section>

            <PlayerRosterEditor
              players={players}
              onChangePlayers={onChangePlayers}
              minPlayers={3}
              maxPlayers={15}
            />

            {/* Game Variants / Options */}
            <section className="bg-[#151B28] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
              <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                <span>إعدادات التحدي</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-[#0D111A] border border-white/10 rounded-xl p-3 space-y-2">
                  <div className="text-xs font-bold text-slate-400">عدد الجواسيس:</div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        setRequestedSpyCount(1);
                      }}
                      className={`min-h-[40px] rounded-lg text-xs font-bold border transition-colors ${
                        effectiveSpyCount === 1
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                          : 'bg-[#151B28] border-white/10 text-slate-300'
                      }`}
                    >
                      جاسوس واحد
                    </button>
                    <button
                      type="button"
                      disabled={!canUseTwoSpies}
                      onClick={() => {
                        soundFx.playClick();
                        setRequestedSpyCount(2);
                      }}
                      className={`min-h-[40px] rounded-lg text-xs font-bold border transition-colors disabled:opacity-40 ${
                        effectiveSpyCount === 2
                          ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                          : 'bg-[#151B28] border-white/10 text-slate-300'
                      }`}
                    >
                      جاسوسين (6+ لاعبين)
                    </button>
                  </div>
                </div>

                <div className="bg-[#0D111A] border border-white/10 rounded-xl p-3 space-y-2">
                  <div className="text-xs font-bold text-slate-400">تلميح التصنيف للجاسوس:</div>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setShowCategoryToSpy((prev) => !prev);
                    }}
                    className={`w-full min-h-[40px] px-3 rounded-lg text-xs font-bold border flex items-center justify-center gap-2 transition-colors ${
                      showCategoryToSpy
                        ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                        : 'bg-amber-500/15 border-amber-400/50 text-amber-300'
                    }`}
                  >
                    {showCategoryToSpy ? (
                      <span>تلميح التصنيف ظاهر للجاسوس (عادي)</span>
                    ) : (
                      <>
                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>إخفاء التصنيف عن الجاسوس (صعب)</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </section>

            {/* 20 Categories */}
            <section className="bg-[#151B28] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display font-bold text-base sm:text-lg text-white">
                  اختاروا تصنيف الكلمات (20 تصنيف)
                </h3>
                <span className="text-xs text-slate-400 tabular-nums">
                  {totalPoolCount} كلمة جاهزة
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[420px] overflow-y-auto pl-1">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setSelectedCategoryId('random');
                  }}
                  className={`text-right p-3 rounded-2xl border transition-colors flex flex-col gap-2.5 ${
                    selectedCategoryId === 'random'
                      ? 'bg-emerald-500/15 border-emerald-400 text-white'
                      : 'bg-[#0D111A] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <SpyCategoryArt categoryId="random" title="العشوائيات (كل الـ 20 تصنيف)" />
                  <div>
                    <div className="font-bold text-sm">العشوائيات (كل الـ 20 تصنيف)</div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      خلطة متنوعة من {totalPoolCount} كلمة بدون تكرار
                    </div>
                  </div>
                </button>

                {SPY_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setSelectedCategoryId(cat.id);
                    }}
                    className={`text-right p-3 rounded-2xl border transition-colors flex flex-col gap-2.5 ${
                      selectedCategoryId === cat.id
                        ? 'bg-emerald-500/15 border-emerald-400 text-white'
                        : 'bg-[#0D111A] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <SpyCategoryArt categoryId={cat.id} title={cat.name} />
                    <div className="min-w-0">
                      <div className="font-bold text-sm">{cat.name}</div>
                      <div className="text-xs text-slate-400 mt-0.5 truncate">
                        {cat.description}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {setupError && (
              <p role="alert" className="text-sm text-rose-400 font-semibold text-center">
                {setupError}
              </p>
            )}

            <button
              type="button"
              disabled={!isValidPlayerCount}
              onClick={startRound}
              className="w-full min-h-[54px] rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-extrabold text-base sm:text-lg flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
            >
              <Play className="w-5 h-5" aria-hidden="true" />
              <span>ابدأ توزيع الأدوار</span>
            </button>
          </div>
        )}

        {phase === 'reveal' && currentAssignment && currentWord && (
          <PassPhonePrivacyGate
            key={currentAssignment.playerId}
            playerName={currentAssignment.playerName}
            playerIndex={revealIndex}
            totalPlayers={assignments.length}
            accentColorClass="bg-emerald-500 hover:bg-emerald-400 text-slate-950"
            onReveal={() => {
              if (currentAssignment.isSpy) {
                soundFx.playSpySecret();
              } else {
                soundFx.playReveal();
              }
            }}
            onCompletePlayer={handleRevealNext}
          >
            {currentAssignment.isSpy ? (
              <div className="text-center py-6 px-4 rounded-2xl bg-rose-500/10 border border-rose-400/30 space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-rose-500/20 text-rose-400 flex items-center justify-center mx-auto">
                  <VenetianMask className="w-8 h-8" aria-hidden="true" />
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-rose-400">
                  أنت الجاسوس!
                </h3>
                <p className="text-sm text-slate-200 max-w-sm mx-auto leading-relaxed">
                  أنت متعرفش الكلمة السرية. اسمع أسئلة صحابك وحاول تفهم الموضوع من غير ما تكشف نفسك!
                </p>
                {fellowSpyNames.length > 0 && (
                  <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-400/25 rounded-xl px-3 py-2 inline-block">
                    زميلك الجاسوس التاني في الجولة دي: <strong>{fellowSpyNames.join('، ')}</strong>
                  </p>
                )}
                {showCategoryToSpy ? (
                  <div className="text-xs text-slate-400 pt-1">
                    تلميح التصنيف: <span className="text-white font-semibold">{getSpyCategoryName(currentWord.categoryId)}</span>
                  </div>
                ) : (
                  <div className="text-xs text-amber-400 pt-1">
                    الوضع الصعب: التصنيف مخفي عنك أيضًا!
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-6 px-4 rounded-2xl bg-emerald-500/10 border border-emerald-400/30 space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
                  <ShieldCheck className="w-8 h-8" aria-hidden="true" />
                </div>
                <p className="text-xs text-emerald-300 font-semibold">
                  أنت مع الفريق · الكلمة السرية هي:
                </p>
                <h3 className="font-display text-3xl sm:text-4xl font-extrabold text-white py-2">
                  {currentAssignment.word}
                </h3>
                <p className="text-xs text-slate-400">
                  التصنيف: {getSpyCategoryName(currentWord.categoryId)} · الصعوبة: {currentWord.difficulty}
                </p>
              </div>
            )}
          </PassPhonePrivacyGate>
        )}

        {phase === 'discussion' && currentWord && (
          <section className="bg-[#151B28] border border-white/10 rounded-3xl p-5 sm:p-8 space-y-6 text-center">
            <div className="flex items-center justify-between text-xs text-slate-400 pb-3 border-b border-white/10">
              <span>أوامر الاستجواب المباشرة</span>
              <span className="tabular-nums font-bold text-emerald-400">
                أمر {Math.min(orderIndex + 1, Math.max(1, questionOrders.length))} من {Math.max(1, questionOrders.length)}
              </span>
            </div>

            {questionOrders[orderIndex] && (
              <div className="bg-[#0D111A] border border-emerald-400/30 rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center mx-auto">
                  <MessageSquare className="w-6 h-6" aria-hidden="true" />
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs text-slate-400">أمر السؤال الحالي:</p>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-snug">
                    <span className="text-emerald-400">{questionOrders[orderIndex].askerName}</span>
                    {' '}يسأل{' '}
                    <span className="text-amber-400">{questionOrders[orderIndex].targetName}</span>
                  </h2>
                </div>

                <div className="pt-2">
                  {!showCamoHint ? (
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        setShowCamoHint(true);
                      }}
                      className="min-h-[40px] px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold text-slate-300 inline-flex items-center gap-1.5"
                    >
                      <HelpCircle className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                      <span>اقترحلي سؤال تمويه</span>
                    </button>
                  ) : (
                    <div className="bg-emerald-500/10 border border-emerald-400/25 rounded-xl px-4 py-3 text-sm text-emerald-100 leading-relaxed space-y-2">
                      <div>«{questionOrders[orderIndex].promptHint}»</div>
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playClick();
                          const freshHint = pickSpySuggestedQuestion(currentWord.categoryId);
                          setQuestionOrders((prev) =>
                            prev.map((item, idx) =>
                              idx === orderIndex ? { ...item, promptHint: freshHint } : item
                            )
                          );
                        }}
                        className="text-xs font-bold text-emerald-300 hover:text-white underline"
                      >
                        اقترح سؤال تاني
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleNextQuestionOrder}
                className="min-h-[50px] px-4 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2"
              >
                <RefreshCw className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                <span>
                  {orderIndex + 1 < questionOrders.length ? 'الأمر التالي' : 'دورة أسئلة عشوائية جديدة'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleStartVoting}
                className="min-h-[50px] px-4 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
              >
                <Vote className="w-5 h-5" aria-hidden="true" />
                <span>جاهزين؟ ابدأوا التصويت</span>
              </button>
            </div>

            <div className="bg-[#0D111A] border border-white/10 rounded-xl px-4 py-3 text-xs text-slate-400 flex items-center justify-between flex-wrap gap-2">
              <span>
                التصنيف: <strong className="text-emerald-400">{getSpyCategoryName(selectedCategoryId)}</strong>
              </span>
              <span>
                {players.length} لاعبين · {spyPlayerIds.length === 2 ? 'جاسوسان بينكم!' : 'جاسوس واحد بينكم'}
              </span>
            </div>
          </section>
        )}

        {phase === 'voting' && currentVoter && (
          <PassPhonePrivacyGate
            key={`spy_vote_${currentVoter.id}`}
            playerName={currentVoter.name}
            playerIndex={voterIndex}
            totalPlayers={players.length}
            accentColorClass="bg-amber-500 hover:bg-amber-400 text-slate-950"
            revealButtonLabel={`أنا ${currentVoter.name} · افتح بطاقة التصويت`}
            hideButtonLabel="تأكيد التصويت وإخفاء الشاشة"
            disableHideButton={!selectedVoteId}
            onCompletePlayer={handleConfirmVoterChoice}
          >
            <div className="space-y-4">
              <div className="text-center space-y-1">
                <p className="text-xs text-amber-400 font-bold">تصويت سري فردي</p>
                <h3 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                  مين أكتر واحد شاكك إنه الجاسوس؟
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {players
                  .filter((p) => p.id !== currentVoter.id)
                  .map((candidate) => {
                    const isSelected = selectedVoteId === candidate.id;
                    return (
                      <button
                        key={candidate.id}
                        type="button"
                        onClick={() => {
                          soundFx.playClick();
                          setSelectedVoteId(candidate.id);
                        }}
                        className={`min-h-[52px] px-4 py-3 rounded-2xl border font-bold text-base transition-colors text-center ${
                          isSelected
                            ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                            : 'bg-[#0D111A] hover:bg-white/5 border-white/10 text-white'
                        }`}
                      >
                        {candidate.name}
                      </button>
                    );
                  })}
              </div>
            </div>
          </PassPhonePrivacyGate>
        )}

        {phase === 'spy_guess' && currentWord && (
          <section className="bg-[#151B28] border border-amber-400/30 rounded-3xl p-5 sm:p-7 space-y-5">
            <div className="text-center space-y-2">
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-amber-400">
                اتقفشت يا جاسوس!
              </h2>
              <p className="text-sm sm:text-base text-slate-200">
                الأغلبية شكوا في <strong className="text-white">{caughtSpyName}</strong> وطلع فعلاً جاسوس!
                لسه قدامه <strong className="text-amber-300">فرصة أخيرة</strong>: لو خمن الكلمة السرية صح هيكسب!
              </p>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-bold text-slate-400">اختار تخمينك السريع:</p>
              <div className="grid grid-cols-2 gap-2.5">
                {guessOptions.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleSpyGuessSubmit(opt)}
                    className="min-h-[48px] px-3 py-2.5 rounded-xl bg-[#0D111A] hover:bg-emerald-500/15 border border-white/15 hover:border-emerald-400 text-sm font-bold text-white transition-colors"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleTypedGuessForm} className="pt-3 border-t border-white/10 space-y-2">
              <label htmlFor="spy-manual-guess" className="block text-xs text-slate-400">
                أو اكتب الكلمة بنفسك:
              </label>
              <div className="flex gap-2">
                <input
                  id="spy-manual-guess"
                  type="text"
                  value={typedGuess}
                  onChange={(e) => setTypedGuess(e.target.value)}
                  placeholder="اكتب الكلمة السرية..."
                  className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#0D111A] border border-white/15 text-white text-sm"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm whitespace-nowrap"
                >
                  تأكيد التخمين
                </button>
              </div>
            </form>
          </section>
        )}

        {phase === 'result' && voteResult && currentWord && (
          <section className="bg-[#151B28] border border-white/10 rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="text-center space-y-2">
              <p className="text-xs text-slate-400">
                الجولة خلصت.. نشوف مين أذكى واحد فيكم!
              </p>
              {voteResult.spyCaught && !spyGuessCorrect ? (
                <>
                  <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" aria-hidden="true" />
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-emerald-400">
                    الفريق كسب الجولة!
                  </h2>
                  <p className="text-sm text-slate-200">
                    قدرتوا تكشفوا الجاسوس ({spyNamesList}) ومعرفش يخمن الكلمة السرية.
                  </p>
                </>
              ) : (
                <>
                  <VenetianMask className="w-12 h-12 text-amber-400 mx-auto" aria-hidden="true" />
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-amber-400">
                    الجاسوس ({spyNamesList}) كسب الجولة!
                  </h2>
                  <p className="text-sm text-slate-200">
                    {spyGuessCorrect
                      ? 'اتكشف في التصويت، لكنه قدر يخمن الكلمة السرية صح في اللحظة الأخيرة!'
                      : voteResult.isTie
                      ? 'حصل تعادل في الأصوات والجاسوس هرب بنجاح!'
                      : 'التصويت راح لشخص بريء والجاسوس نفد بجلده!'}
                  </p>
                </>
              )}
            </div>

            <div className="bg-[#0D111A] border border-white/10 rounded-2xl p-4 text-center space-y-1">
              <div className="text-xs text-slate-400">الكلمة السرية كانت:</div>
              <div className="font-display text-2xl font-extrabold text-white">
                {currentWord.word}
              </div>
              <div className="text-xs text-slate-400">
                التصنيف: {getSpyCategoryName(currentWord.categoryId)}
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold text-slate-400">تفاصيل الأصوات:</h3>
              <ul className="space-y-2">
                {players.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#0D111A] border border-white/10 text-sm"
                  >
                    <span className="font-semibold text-white">
                      {p.name} {spyPlayerIds.includes(p.id) ? '· (الجاسوس)' : ''}
                    </span>
                    <span className="tabular-nums text-amber-400 font-bold whitespace-nowrap shrink-0">
                      {voteResult.voteCounts[p.id] ?? 0} أصوات
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={startRound}
                className="min-h-[50px] rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>جولة جديدة</span>
              </button>
              <button
                type="button"
                onClick={onBackHome}
                className="min-h-[50px] rounded-2xl bg-white/10 hover:bg-white/15 text-white font-bold text-base"
              >
                القائمة الرئيسية
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
