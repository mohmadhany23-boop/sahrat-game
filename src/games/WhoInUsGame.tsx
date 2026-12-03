import { Award, CheckCircle2, Play, RotateCcw, Sparkles, Trophy, Users } from 'lucide-react';
import { useState } from 'react';
import { GameTopBar } from '../components/GameTopBar';
import { NonIntrusiveSponsorBar } from '../components/NonIntrusiveSponsorBar';
import { PassPhonePrivacyGate } from '../components/PassPhonePrivacyGate';
import { PlayerRosterEditor } from '../components/PlayerRosterEditor';
import { WHO_IN_US_PROMPTS, WhoCategory, WhoPrompt } from '../data/whoInUsPrompts';
import { pickUnusedItem, tallyWhoVotes, WhoVoteOutcome } from '../engine/extraGamesEngine';
import { Player } from '../engine/storage';
import { soundFx } from '../utils/sound';

type WhoPhase = 'setup' | 'prompt_intro' | 'voting' | 'results';

interface WhoInUsGameProps {
  players: Player[];
  onChangePlayers: (players: Player[]) => void;
  onRecordHistory: (summary: string) => void;
  onBackHome: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  supporterAdFree: boolean;
  onOpenSupport: () => void;
}

const CATEGORIES: WhoCategory[] = ['الكل', 'مواقف كوميدية', 'أكل وعادات', 'خروجات وسفر', 'شلة وأسرار'];

export function WhoInUsGame({
  players,
  onChangePlayers,
  onRecordHistory,
  onBackHome,
  soundEnabled,
  onToggleSound,
  supporterAdFree,
  onOpenSupport,
}: WhoInUsGameProps) {
  const [phase, setPhase] = useState<WhoPhase>('setup');
  const [category, setCategory] = useState<WhoCategory>('الكل');
  const [usedPromptIds, setUsedPromptIds] = useState<string[]>([]);
  const [currentPrompt, setCurrentPrompt] = useState<WhoPrompt | null>(null);
  const [voterIndex, setVoterIndex] = useState<number>(0);
  const [votes, setVotes] = useState<Record<string, string>>({});
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<WhoVoteOutcome | null>(null);
  const [crownCounts, setCrownCounts] = useState<Record<string, number>>({});
  const [roundsPlayed, setRoundsPlayed] = useState<number>(0);

  const isCountValid = players.length >= 3 && players.length <= 15;

  const drawNextPrompt = () => {
    if (!isCountValid) return;
    soundFx.playWhoosh();
    const pool =
      category === 'الكل'
        ? WHO_IN_US_PROMPTS
        : WHO_IN_US_PROMPTS.filter((p) => p.category === category);
    const { item, nextUsedIds } = pickUnusedItem(pool, usedPromptIds);
    setUsedPromptIds(nextUsedIds);
    setCurrentPrompt(item);
    setVoterIndex(0);
    setVotes({});
    setSelectedCandidateId(null);
    setOutcome(null);
    setPhase('prompt_intro');
  };

  const handleCastVote = (targetPlayerId: string) => {
    const voter = players[voterIndex];
    if (!voter || !currentPrompt) return;
    soundFx.playVoteCast();
    const nextVotes = { ...votes, [voter.id]: targetPlayerId };
    setVotes(nextVotes);
    setSelectedCandidateId(null);

    if (voterIndex + 1 < players.length) {
      setVoterIndex(voterIndex + 1);
    } else {
      const result = tallyWhoVotes(nextVotes, players);
      setOutcome(result);
      setRoundsPlayed((r) => r + 1);
      if (result.winners.length > 0) {
        const nextCrowns = { ...crownCounts };
        result.winners.forEach((w) => {
          nextCrowns[w.playerId] = (nextCrowns[w.playerId] ?? 0) + 1;
        });
        setCrownCounts(nextCrowns);
        const winnerNames = result.winners.map((w) => w.playerName).join(' و');
        onRecordHistory(`مين فينا (${currentPrompt.category}): الفائز باللقب ${winnerNames}`);
      }
      soundFx.playVictory();
      setPhase('results');
    }
  };

  const currentVoter = players[voterIndex];

  return (
    <div className="min-h-screen bg-[#0A0D14] text-slate-100 flex flex-col">
      <GameTopBar
        title="مين فينا؟"
        subtitle={`3–15 لاعب · ${WHO_IN_US_PROMPTS.length} سؤال مصري مضحك`}
        onBackHome={onBackHome}
        soundEnabled={soundEnabled}
        onToggleSound={onToggleSound}
      />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 sm:py-8 space-y-6">
        {phase === 'setup' && (
          <div className="space-y-6">
            <section className="bg-[#151B28] border border-white/10 rounded-3xl p-5 space-y-2">
              <h2 className="font-display text-xl font-extrabold text-amber-400">
                تصويت سري بالضحك!
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                هيظهر سؤال يبدأ بـ "مين فينا..."، وكل لاعب يصوّت سرًا على أكتر شخص في القعدة ينطبق عليه السؤال، وبعدها تنكشف النسب واللقب للجميع!
              </p>
            </section>

            <PlayerRosterEditor
              players={players}
              onChangePlayers={onChangePlayers}
              minPlayers={3}
              maxPlayers={15}
              title="اللاعبون المشاركون"
            />

            <section className="bg-[#151B28] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-3">
              <h3 className="font-display font-bold text-base sm:text-lg text-white">
                نوع الأسئلة
              </h3>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setCategory(cat);
                    }}
                    className={`min-h-[40px] px-3.5 rounded-xl text-xs sm:text-sm font-bold border whitespace-nowrap transition-colors ${
                      category === cat
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-[#0D111A] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </section>

            <button
              type="button"
              disabled={!isCountValid}
              onClick={drawNextPrompt}
              className="w-full min-h-[54px] rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-extrabold text-base sm:text-lg flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
            >
              <Play className="w-5 h-5" aria-hidden="true" />
              <span>اسحب أول سؤال وابدأ التصويت</span>
            </button>
          </div>
        )}

        {phase === 'prompt_intro' && currentPrompt && (
          <section className="bg-[#151B28] border border-amber-400/25 rounded-3xl p-6 sm:p-8 text-center space-y-6">
            <div className="text-xs font-bold text-amber-400 flex items-center justify-center gap-1.5">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>سؤال الجولة · {currentPrompt.category}</span>
            </div>

            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-snug text-balance">
              {currentPrompt.text}
            </h2>

            <p className="text-sm text-slate-300 max-w-md mx-auto">
              اقروا السؤال مع بعض، وبعدين كل واحد ياخد الموبايل ويصوت في السر على اسم صاحب اللقب!
            </p>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  setPhase('voting');
                }}
                className="flex-1 min-h-[52px] px-5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2"
              >
                <Users className="w-5 h-5" aria-hidden="true" />
                <span>ابدأ التصويت السري</span>
              </button>
              <button
                type="button"
                onClick={drawNextPrompt}
                className="min-h-[52px] px-5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 text-slate-200 font-bold text-sm"
              >
                تغيير السؤال
              </button>
            </div>
          </section>
        )}

        {phase === 'voting' && currentPrompt && currentVoter && (
          <PassPhonePrivacyGate
            key={`${currentPrompt.id}_${currentVoter.id}`}
            playerName={currentVoter.name}
            playerIndex={voterIndex}
            totalPlayers={players.length}
            revealButtonLabel={`أنا ${currentVoter.name} · افتح شاشة التصويت`}
            hideButtonLabel={
              selectedCandidateId ? 'تأكيد التصويت وإخفاء اختياري' : 'اختر اسمًا أولاً للتأكيد'
            }
            disableHideButton={!selectedCandidateId}
            onCompletePlayer={() => {
              if (selectedCandidateId) {
                handleCastVote(selectedCandidateId);
              }
            }}
          >
            <div className="space-y-4">
              <p className="text-sm font-bold text-amber-300 text-center leading-relaxed bg-[#0D111A] border border-white/10 rounded-xl p-3">
                {currentPrompt.text}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {players.map((candidate) => {
                  const isSelected = selectedCandidateId === candidate.id;
                  return (
                    <button
                      key={candidate.id}
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        setSelectedCandidateId(candidate.id);
                      }}
                      className={`min-h-[48px] px-4 rounded-xl border font-bold text-sm flex items-center justify-between transition-colors ${
                        isSelected
                          ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                          : 'bg-[#0D111A] hover:bg-amber-500/10 border-white/15 hover:border-amber-400/60 text-white'
                      }`}
                    >
                      <span>{candidate.name}</span>
                      <CheckCircle2
                        className={`w-4 h-4 ${isSelected ? 'text-amber-400' : 'text-slate-600'}`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-400 text-center">
                اختار الاسم اللي شايفه الأنسب، وبعدين اضغط الزر بالأسفل لإخفاء اختيارك وتمرير الموبايل.
              </p>
            </div>
          </PassPhonePrivacyGate>
        )}

        {phase === 'results' && currentPrompt && outcome && (
          <div className="space-y-5">
            <section className="bg-[#151B28] border border-amber-400/30 rounded-3xl p-6 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center mx-auto">
                <Trophy className="w-8 h-8" aria-hidden="true" />
              </div>
              <p className="text-xs text-slate-400">{currentPrompt.text}</p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                {outcome.isTie ? 'تعادل في اللقب!' : 'صاحب اللقب بالإجماع:'}
              </h2>
              <div className="text-2xl sm:text-3xl font-display font-extrabold text-amber-400">
                {outcome.winners.map((w) => w.playerName).join(' و ')}
              </div>

              <div className="space-y-2.5 pt-3 text-right">
                {outcome.tally.map((entry) => {
                  const votesLabel =
                    entry.votes === 1
                      ? 'صوت واحد'
                      : entry.votes === 2
                        ? 'صوتان'
                        : `${entry.votes} ${entry.votes >= 3 && entry.votes <= 10 ? 'أصوات' : 'صوت'}`;
                  return (
                    <div key={entry.playerId} className="space-y-1">
                      <div className="flex items-center justify-between text-xs sm:text-sm">
                        <span className="font-bold text-white">{entry.playerName}</span>
                        <span className="tabular-nums text-amber-300 font-bold whitespace-nowrap">
                          {votesLabel} ({entry.percentage}%)
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-[#0D111A] overflow-hidden border border-white/10">
                        <div
                          className="h-full bg-amber-400 rounded-full transition-all duration-300"
                          style={{ width: `${entry.percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Session Leaderboard */}
            {roundsPlayed > 0 && (
              <section className="bg-[#151B28] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-bold text-sm sm:text-base text-white flex items-center gap-2">
                    <Award className="w-4 h-4 text-amber-400" aria-hidden="true" />
                    <span>
                      ترتيب ألقاب السهرة (
                      {roundsPlayed === 1
                        ? 'جولة واحدة'
                        : roundsPlayed === 2
                          ? 'جولتان'
                          : `${roundsPlayed} ${roundsPlayed <= 10 ? 'جولات' : 'جولة'}`}
                      )
                    </span>
                  </h3>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {players.map((p) => (
                    <div
                      key={p.id}
                      className="bg-[#0D111A] border border-white/10 rounded-xl px-3 py-2 flex items-center justify-between text-xs"
                    >
                      <span className="font-semibold text-slate-200 truncate">{p.name}</span>
                      <span className="tabular-nums font-bold text-amber-400 whitespace-nowrap shrink-0">
                        {crownCounts[p.id] ?? 0} لقب
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={drawNextPrompt}
                className="min-h-[52px] rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2"
              >
                <Sparkles className="w-5 h-5" aria-hidden="true" />
                <span>سؤال جديد</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  setPhase('setup');
                }}
                className="min-h-[52px] rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-bold text-base flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>تغيير التصنيف واللاعبين</span>
              </button>
            </div>

            <NonIntrusiveSponsorBar
              supporterAdFree={supporterAdFree}
              onOpenSupport={onOpenSupport}
              variant="round_end"
            />
          </div>
        )}
      </main>
    </div>
  );
}
