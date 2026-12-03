import {
  BookOpen,
  ClipboardList,
  Eye,
  FileSearch,
  HelpCircle,
  Play,
  RotateCcw,
  Search,
  ShieldAlert,
  Trophy,
  Vote,
} from 'lucide-react';
import { useState } from 'react';
import { GameTopBar } from '../components/GameTopBar';
import { PassPhonePrivacyGate } from '../components/PassPhonePrivacyGate';
import { PlayerRosterEditor } from '../components/PlayerRosterEditor';
import { DETECTIVE_CASES, DetectiveCase, DetectiveDifficulty } from '../data/detectiveCases';
import {
  assignDetectiveRoles,
  DetectiveAssignment,
  DetectiveVoteOutcome,
  getStageClues,
  selectDetectiveCase,
  tallyDetectiveVotes,
} from '../engine/detectiveEngine';
import { Player } from '../engine/storage';
import { soundFx } from '../utils/sound';

type DetectivePhase = 'setup' | 'reveal' | 'investigation' | 'voting' | 'truth';
type SuspectNoteStatus = 'neutral' | 'suspect' | 'cleared';

interface DetectiveGameProps {
  players: Player[];
  onChangePlayers: (players: Player[]) => void;
  playedCaseIds: string[];
  onMarkCasePlayed: (caseId: string) => void;
  onRecordHistory: (summary: string) => void;
  onBackHome: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
}

const SUGGESTED_INTERROGATION_QUESTIONS: string[] = [
  'كنت فين بالظبط في توقيت وقوع الجريمة، ومين شافك هناك؟',
  'إيه آخر حاجة غريبة سمعتها أو لاحظتها قبل ما الخبر ينتشر؟',
  'هل معاك أي أداة أو مفتاح له علاقة بمكان الحادث؟',
  'لو مش أنت الجاني، شايف مين أكتر واحد تصرفاته أو توقيته مش منطقي؟',
];

const NOTE_META: Record<SuspectNoteStatus, { label: string; badgeClass: string }> = {
  neutral: {
    label: 'لم يُحدد',
    badgeClass: 'bg-white/5 border-white/15 text-slate-300',
  },
  suspect: {
    label: 'مشتبه به!',
    badgeClass: 'bg-rose-500/20 border-rose-400/50 text-rose-300',
  },
  cleared: {
    label: 'مستبعد',
    badgeClass: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300',
  },
};

export function DetectiveGame({
  players,
  onChangePlayers,
  playedCaseIds,
  onMarkCasePlayed,
  onRecordHistory,
  onBackHome,
  soundEnabled,
  onToggleSound,
}: DetectiveGameProps) {
  const [phase, setPhase] = useState<DetectivePhase>('setup');
  const [difficulty, setDifficulty] = useState<DetectiveDifficulty | 'الكل'>('الكل');
  const [caseSearch, setCaseSearch] = useState<string>('');
  const [unplayedOnly, setUnplayedOnly] = useState<boolean>(false);
  const [selectedCaseId, setSelectedCaseId] = useState<string>('random');

  const [activeCase, setActiveCase] = useState<DetectiveCase | null>(null);
  const [assignments, setAssignments] = useState<DetectiveAssignment[]>([]);
  const [revealIndex, setRevealIndex] = useState<number>(0);

  const [unlockedStages, setUnlockedStages] = useState<number>(1);
  const [suspectNotes, setSuspectNotes] = useState<Record<string, SuspectNoteStatus>>({});
  const [voterIndex, setVoterIndex] = useState<number>(0);
  const [selectedSuspectId, setSelectedSuspectId] = useState<string>('');
  const [votes, setVotes] = useState<Record<string, string>>({});
  const [voteOutcome, setVoteOutcome] = useState<DetectiveVoteOutcome | null>(null);

  const isValidPlayerCount = players.length === 4 || players.length === 5;
  const searchQuery = caseSearch.trim();
  const filteredCases = DETECTIVE_CASES.filter((c) => {
    if (difficulty !== 'الكل' && c.difficulty !== difficulty) return false;
    if (unplayedOnly && playedCaseIds.includes(c.id)) return false;
    if (
      searchQuery &&
      !c.title.includes(searchQuery) &&
      !c.location.includes(searchQuery) &&
      !c.genre.includes(searchQuery)
    ) {
      return false;
    }
    return true;
  });

  const startCase = () => {
    if (!isValidPlayerCount) return;
    soundFx.playWhoosh();
    const chosen = selectDetectiveCase(difficulty, selectedCaseId, playedCaseIds);
    const assigned = assignDetectiveRoles(players, chosen);
    onMarkCasePlayed(chosen.id);

    const initialNotes: Record<string, SuspectNoteStatus> = {};
    assigned.forEach((a) => {
      initialNotes[a.character.id] = 'neutral';
    });

    setActiveCase(chosen);
    setAssignments(assigned);
    setSuspectNotes(initialNotes);
    setRevealIndex(0);
    setUnlockedStages(1);
    setVoterIndex(0);
    setSelectedSuspectId('');
    setVotes({});
    setVoteOutcome(null);
    setPhase('reveal');
  };

  const handleRevealNext = () => {
    if (revealIndex + 1 < assignments.length) {
      setRevealIndex(revealIndex + 1);
    } else {
      soundFx.playMysteryClue();
      setPhase('investigation');
    }
  };

  const handleRevealNextEvidence = () => {
    if (!activeCase) return;
    if (unlockedStages < activeCase.evidenceStages.length) {
      soundFx.playMysteryClue();
      setUnlockedStages((prev) => prev + 1);
    }
  };

  const cycleSuspectNote = (charId: string) => {
    soundFx.playClick();
    setSuspectNotes((prev) => {
      const current = prev[charId] ?? 'neutral';
      const next: SuspectNoteStatus =
        current === 'neutral' ? 'suspect' : current === 'suspect' ? 'cleared' : 'neutral';
      return { ...prev, [charId]: next };
    });
  };

  const handleStartVoting = () => {
    soundFx.playClick();
    setVoterIndex(0);
    setSelectedSuspectId('');
    setVotes({});
    setPhase('voting');
  };

  const handleConfirmVoterChoice = () => {
    const currentVoter = players[voterIndex];
    if (!currentVoter || !activeCase || !selectedSuspectId) return;
    soundFx.playVoteCast();

    const nextVotes = { ...votes, [currentVoter.id]: selectedSuspectId };
    setVotes(nextVotes);
    setSelectedSuspectId('');

    if (voterIndex + 1 < players.length) {
      setVoterIndex(voterIndex + 1);
    } else {
      const outcome = tallyDetectiveVotes(
        nextVotes,
        assignments,
        activeCase.solution.culpritCharacterId
      );
      setVoteOutcome(outcome);
      if (outcome.culpritCaught) {
        soundFx.playVictory();
      } else {
        soundFx.playDefeat();
      }
      const culpritAssignment = assignments.find(
        (a) => a.character.id === activeCase.solution.culpritCharacterId
      );
      onRecordHistory(
        `مين المجرم (${activeCase.title}): ${
          outcome.culpritCaught ? 'تم كشف المجرم' : 'المجرم هرب'
        } (${culpritAssignment?.character.name ?? ''} - ${culpritAssignment?.playerName ?? ''})`
      );
      setPhase('truth');
    }
  };

  const currentAssignment = assignments[revealIndex];
  const currentVoter = players[voterIndex];
  const playerCountMode = (players.length === 5 ? 5 : 4) as 4 | 5;

  const culpritAssignment = activeCase
    ? assignments.find((a) => a.character.id === activeCase.solution.culpritCharacterId)
    : undefined;

  return (
    <div className="min-h-screen bg-[#0A0D14] text-slate-100 flex flex-col">
      <GameTopBar
        title="مين المجرم؟"
        subtitle={
          activeCase
            ? `${activeCase.title} · ${activeCase.difficulty}`
            : `4 أو 5 لاعبين · ${DETECTIVE_CASES.length} قضية بوليسية`
        }
        onBackHome={onBackHome}
        soundEnabled={soundEnabled}
        onToggleSound={onToggleSound}
      />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 sm:py-8 space-y-6">
        {phase === 'setup' && (
          <div className="space-y-6">
            <section className="bg-[#151B28] border border-white/10 rounded-3xl p-5 space-y-2">
              <h2 className="font-display text-xl font-extrabold text-sky-400">
                يلا نبدأ التحقيق!
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                عندكم <strong className="text-white">{DETECTIVE_CASES.length} قضية بوليسية مصرية</strong> متكاملة! كل لاعب هياخد شخصية بأسرار وشهود، وواحد بس فيكم هو <strong className="text-rose-400">المجرم</strong>. استجوبوا بعض، سجّلوا شكوككم في دفتر الملاحظات، ووصلوا للحقيقة!
              </p>
            </section>

            <PlayerRosterEditor
              players={players}
              onChangePlayers={onChangePlayers}
              minPlayers={4}
              maxPlayers={5}
              title="فريق المشتبهين (4 أو 5 لاعبين)"
            />

            <section className="bg-[#151B28] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="space-y-2">
                <h3 className="font-display font-bold text-base sm:text-lg text-white">
                  مستوى صعوبة القضية
                </h3>
                <div className="grid grid-cols-4 gap-2">
                  {(['الكل', 'سهل', 'متوسط', 'صعب'] as const).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        setDifficulty(level);
                        setSelectedCaseId('random');
                      }}
                      className={`min-h-[42px] rounded-xl text-xs sm:text-sm font-bold border transition-colors ${
                        difficulty === level
                          ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                          : 'bg-[#0D111A] border-white/10 text-slate-300'
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="font-display font-bold text-sm sm:text-base text-white">
                    اختيار القصة ({filteredCases.length} من {DETECTIVE_CASES.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setUnplayedOnly((prev) => !prev);
                    }}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-bold border whitespace-nowrap transition-colors ${
                      unplayedOnly
                        ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                        : 'bg-[#0D111A] border-white/10 text-slate-300'
                    }`}
                  >
                    لم تُلعب بعد فقط
                  </button>
                </div>

                <div>
                  <label htmlFor="detective-case-search" className="sr-only">
                    ابحث في الـ 100 قضية
                  </label>
                  <input
                    id="detective-case-search"
                    type="search"
                    value={caseSearch}
                    onChange={(e) => setCaseSearch(e.target.value)}
                    placeholder="ابحث بالاسم أو المكان (مثلاً: الزمالك، أسوان، سرقة)..."
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0D111A] border border-white/15 text-white placeholder:text-slate-500 text-xs sm:text-sm focus:outline-none focus:border-sky-400"
                  />
                </div>

                <div className="space-y-2 max-h-72 overflow-y-auto pl-1">
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setSelectedCaseId('random');
                    }}
                    className={`w-full text-right p-3.5 rounded-xl border transition-colors ${
                      selectedCaseId === 'random'
                        ? 'bg-sky-500/15 border-sky-400 text-white'
                        : 'bg-[#0D111A] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="font-bold text-sm">قضية عشوائية بدون تكرار</div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      اللعبة تختار قضية جديدة لم تلعبوها من قبل
                    </div>
                  </button>

                  {filteredCases.map((c) => {
                    const alreadyPlayed = playedCaseIds.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          soundFx.playClick();
                          setSelectedCaseId(c.id);
                        }}
                        className={`w-full text-right p-3.5 rounded-xl border transition-colors ${
                          selectedCaseId === c.id
                            ? 'bg-sky-500/15 border-sky-400 text-white'
                            : 'bg-[#0D111A] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-sm">
                            {c.title} {alreadyPlayed ? '· (مُلعوبة)' : ''}
                          </span>
                          <span className="text-xs text-sky-400 shrink-0 whitespace-nowrap">
                            {c.difficulty} · {c.genre}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 mt-1 line-clamp-1">
                          {c.location}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            <button
              type="button"
              disabled={!isValidPlayerCount}
              onClick={startCase}
              className="w-full min-h-[54px] rounded-2xl bg-sky-500 hover:bg-sky-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-extrabold text-base sm:text-lg flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
            >
              <Play className="w-5 h-5" aria-hidden="true" />
              <span>ابدأ توزيع الشخصيات والأسرار</span>
            </button>
          </div>
        )}

        {phase === 'reveal' && currentAssignment && activeCase && (
          <PassPhonePrivacyGate
            key={currentAssignment.playerId}
            playerName={currentAssignment.playerName}
            playerIndex={revealIndex}
            totalPlayers={assignments.length}
            accentColorClass="bg-sky-500 hover:bg-sky-400 text-slate-950"
            onReveal={() => {
              if (currentAssignment.character.isCriminal) {
                soundFx.playSpySecret();
              } else {
                soundFx.playReveal();
              }
            }}
            onCompletePlayer={handleRevealNext}
          >
            <div className="space-y-4 text-right">
              <div
                className={`p-4 rounded-2xl border text-center space-y-1 ${
                  currentAssignment.character.isCriminal
                    ? 'bg-rose-500/15 border-rose-400/40'
                    : 'bg-sky-500/10 border-sky-400/30'
                }`}
              >
                <div className="text-xs font-bold text-slate-300">
                  {currentAssignment.character.isCriminal
                    ? 'وضعك السري: أنت المجرم!'
                    : 'وضعك السري: أنت بريء'}
                </div>
                <h3 className="font-display text-2xl font-extrabold text-white">
                  {currentAssignment.character.name}
                </h3>
                <p className="text-xs text-amber-300 font-semibold">
                  {currentAssignment.character.roleTitle}
                </p>
              </div>

              <div className="bg-[#0D111A] border border-white/10 rounded-2xl p-4 space-y-3 text-sm leading-relaxed">
                <div>
                  <span className="text-xs font-bold text-slate-400 block">خلفيتك في القصة:</span>
                  <p className="text-slate-200">{currentAssignment.character.backstory}</p>
                </div>
                <div>
                  <span className="text-xs font-bold text-amber-400 block">الشبهة حولك:</span>
                  <p className="text-slate-200">{currentAssignment.character.motive}</p>
                </div>
                <div className="pt-2 border-t border-white/10">
                  <span className="text-xs font-bold text-sky-400 block mb-1">
                    معلوماتك السرية (لا تكشفها إلا بذكاء أثناء النقاش):
                  </span>
                  <p className="text-white font-medium">{currentAssignment.character.secretInfo}</p>
                </div>
              </div>
            </div>
          </PassPhonePrivacyGate>
        )}

        {phase === 'investigation' && activeCase && (
          <div className="space-y-5">
            <section className="bg-[#151B28] border border-white/10 rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-sky-400 font-bold">
                    ملف القضية · {activeCase.genre} · {activeCase.difficulty}
                  </div>
                  <h2 className="font-display text-2xl font-extrabold text-white mt-1">
                    {activeCase.title}
                  </h2>
                </div>
                <BookOpen className="w-6 h-6 text-sky-400 shrink-0" aria-hidden="true" />
              </div>

              <div className="text-xs text-amber-300 font-semibold">
                المكان: {activeCase.location}
              </div>

              <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                {activeCase.intro}
              </p>
              <div className="bg-[#0D111A] border border-white/10 rounded-2xl p-4 text-sm text-slate-300 leading-relaxed">
                {activeCase.incidentDetails}
              </div>
            </section>

            {/* Suspects overview + Interactive Suspect Notebook */}
            <section className="bg-[#151B28] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-amber-400" aria-hidden="true" />
                  <h3 className="font-display font-bold text-base text-white">
                    الشخصيات ودفتر الشكوك
                  </h3>
                </div>
                <span className="text-[11px] text-slate-400">اضغط لتعليم حالة كل مشتبه</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {assignments.map((a) => {
                  const noteStatus = suspectNotes[a.character.id] ?? 'neutral';
                  const meta = NOTE_META[noteStatus];
                  return (
                    <button
                      key={a.playerId}
                      type="button"
                      onClick={() => cycleSuspectNote(a.character.id)}
                      className="text-right p-3 rounded-xl bg-[#0D111A] hover:bg-white/[0.04] border border-white/10 flex items-start justify-between gap-2 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-white truncate">{a.character.name}</div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          يلعبها: <span className="text-amber-300">{a.playerName}</span> · {a.character.roleTitle}
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border whitespace-nowrap shrink-0 ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Suggested Interrogation Prompts */}
            <section className="bg-[#151B28] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-400">
                <HelpCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>أسئلة مقترحة تساعدكم في الاستجواب:</span>
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-300">
                {SUGGESTED_INTERROGATION_QUESTIONS.map((q, idx) => (
                  <li key={idx} className="bg-[#0D111A] border border-white/10 rounded-xl px-3 py-2 leading-relaxed">
                    {q}
                  </li>
                ))}
              </ul>
            </section>

            {/* Progressive Evidence Stages */}
            <section className="bg-[#151B28] border border-sky-400/25 rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileSearch className="w-5 h-5 text-sky-400" aria-hidden="true" />
                  <h3 className="font-display font-bold text-lg text-white">
                    ملف الأدلة ({unlockedStages} / {activeCase.evidenceStages.length})
                  </h3>
                </div>
              </div>

              <div className="space-y-3">
                {Array.from({ length: unlockedStages }).map((_, stageIdx) => {
                  const stage = getStageClues(activeCase, stageIdx, playerCountMode);
                  return (
                    <div
                      key={stageIdx}
                      className="p-4 rounded-2xl bg-[#0D111A] border border-white/10 space-y-2"
                    >
                      <div className="text-xs font-bold text-sky-400">
                        المرحلة {stageIdx + 1}: {stage.stageTitle}
                      </div>
                      <ul className="space-y-2 text-sm text-slate-200">
                        {stage.clues.map((clue, cIdx) => (
                          <li key={cIdx} className="flex items-start gap-2.5 leading-relaxed">
                            <span className="w-1.5 h-1.5 rounded-full bg-sky-400 mt-2 shrink-0" aria-hidden="true" />
                            <span>{clue}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>

              {unlockedStages < activeCase.evidenceStages.length && (
                <button
                  type="button"
                  onClick={handleRevealNextEvidence}
                  className="w-full min-h-[48px] rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-300 font-bold text-sm flex items-center justify-center gap-2"
                >
                  <Eye className="w-4 h-4" aria-hidden="true" />
                  <span>كشف أدلة المرحلة التالية ({unlockedStages + 1} من 3)</span>
                </button>
              )}
            </section>

            <button
              type="button"
              onClick={handleStartVoting}
              className="w-full min-h-[54px] rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-base sm:text-lg flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
            >
              <Vote className="w-5 h-5" aria-hidden="true" />
              <span>جاهزين؟ ابدأوا التصويت على المجرم</span>
            </button>
          </div>
        )}

        {phase === 'voting' && currentVoter && activeCase && (
          <PassPhonePrivacyGate
            key={`detective_vote_${currentVoter.id}`}
            playerName={currentVoter.name}
            playerIndex={voterIndex}
            totalPlayers={players.length}
            accentColorClass="bg-sky-500 hover:bg-sky-400 text-slate-950"
            revealButtonLabel={`أنا ${currentVoter.name} · افتح بطاقة الاتهام`}
            hideButtonLabel="تأكيد التصويت وإخفاء الشاشة"
            disableHideButton={!selectedSuspectId}
            onCompletePlayer={handleConfirmVoterChoice}
          >
            <div className="space-y-4">
              <div className="text-center space-y-1">
                <p className="text-xs font-bold text-sky-400">تصويت التحقيق السري</p>
                <h3 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                  مين أكتر واحد شاكك إنه المجرم؟
                </h3>
              </div>

              <div className="space-y-2.5">
                {assignments.map((candidate) => {
                  const isSelected = selectedSuspectId === candidate.character.id;
                  return (
                    <button
                      key={candidate.character.id}
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        setSelectedSuspectId(candidate.character.id);
                      }}
                      className={`w-full min-h-[54px] px-4 py-3 rounded-2xl border text-right transition-colors flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-sky-500/20 border-sky-400'
                          : 'bg-[#0D111A] hover:bg-white/5 border-white/10'
                      }`}
                    >
                      <div>
                        <div className="font-bold text-white text-base">{candidate.character.name}</div>
                        <div className="text-xs text-slate-400">
                          يلعبها: {candidate.playerName} · {candidate.character.roleTitle}
                        </div>
                      </div>
                      <Search
                        className={`w-4 h-4 shrink-0 ${isSelected ? 'text-amber-400' : 'text-sky-400'}`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </PassPhonePrivacyGate>
        )}

        {phase === 'truth' && activeCase && voteOutcome && culpritAssignment && (
          <section className="bg-[#151B28] border border-white/10 rounded-3xl p-5 sm:p-7 space-y-6">
            <div className="text-center space-y-2">
              <p className="text-xs text-slate-400">الجولة خلصت.. كشف الحقيقة الكاملة!</p>
              {voteOutcome.culpritCaught ? (
                <>
                  <Trophy className="w-12 h-12 text-emerald-400 mx-auto" aria-hidden="true" />
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-emerald-400">
                    تم كشف المجرم بنجاح!
                  </h2>
                </>
              ) : (
                <>
                  <ShieldAlert className="w-12 h-12 text-rose-400 mx-auto" aria-hidden="true" />
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-rose-400">
                    المجرم قدر يخدعكم ويهرب!
                  </h2>
                </>
              )}
              <p className="text-sm sm:text-base text-slate-200">
                المجرم الحقيقي هو: <strong className="text-amber-400">{culpritAssignment.character.name}</strong>{' '}
                (اللاعب: <strong className="text-white">{culpritAssignment.playerName}</strong>)
              </p>
            </div>

            <div className="bg-[#0D111A] border border-white/10 rounded-2xl p-4 space-y-3">
              <h3 className="font-display font-bold text-base text-sky-400">
                كيف وقعت الجريمة؟
              </h3>
              <p className="text-sm text-slate-200 leading-relaxed">
                {activeCase.solution.howItHappened}
              </p>
              <div className="pt-2 border-t border-white/10 space-y-1.5">
                <div className="text-xs font-bold text-amber-400">الأدلة اللي كشفت الحقيقة:</div>
                <ul className="space-y-2 text-xs sm:text-sm text-slate-300">
                  {activeCase.solution.decisiveClues.map((dc, i) => (
                    <li key={i} className="flex items-start gap-2 leading-relaxed">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-2 shrink-0" aria-hidden="true" />
                      <span>{dc}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold text-slate-400">
                نتائج التصويت ({voteOutcome.correctVoterIds.length} لاعبين توصلوا للحل):
              </h3>
              <ul className="space-y-2">
                {assignments.map((a) => (
                  <li
                    key={a.character.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#0D111A] border border-white/10 text-sm"
                  >
                    <span className="font-semibold text-white min-w-0">
                      {a.character.name} ({a.playerName})
                      {a.character.isCriminal ? ' · المجرم' : ''}
                    </span>
                    <span className="tabular-nums font-bold text-sky-400 whitespace-nowrap shrink-0">
                      {voteOutcome.voteCounts[a.character.id] ?? 0} أصوات
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedCaseId('random');
                  setPhase('setup');
                }}
                className="min-h-[50px] rounded-2xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>اختيار قضية جديدة</span>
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
