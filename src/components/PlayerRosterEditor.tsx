import { Plus, RotateCcw, Trash2, Users } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { DEFAULT_PLAYERS, Player } from '../engine/storage';
import { soundFx } from '../utils/sound';

interface PlayerRosterEditorProps {
  players: Player[];
  onChangePlayers: (players: Player[]) => void;
  minPlayers?: number;
  maxPlayers?: number;
  exactPlayers?: number;
  title?: string;
}

export function PlayerRosterEditor({
  players,
  onChangePlayers,
  minPlayers = 2,
  maxPlayers = 15,
  exactPlayers,
  title = 'اللاعبون المشاركون',
}: PlayerRosterEditorProps) {
  const [newName, setNewName] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const effectiveMin = exactPlayers ?? minPlayers;
  const effectiveMax = exactPlayers ?? maxPlayers;

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      setErrorMsg('اكتب اسم اللاعب الأول.');
      return;
    }
    if (players.some((p) => p.name.trim() === trimmed)) {
      setErrorMsg('الاسم ده موجود بالفعل في القائمة.');
      return;
    }
    if (players.length >= effectiveMax) {
      setErrorMsg(`الحد الأقصى هنا ${effectiveMax} لاعب.`);
      return;
    }

    soundFx.playClick();
    onChangePlayers([
      ...players,
      { id: `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, name: trimmed },
    ]);
    setNewName('');
    setErrorMsg('');
  };

  const handleRemove = (id: string) => {
    soundFx.playClick();
    setErrorMsg('');
    onChangePlayers(players.filter((p) => p.id !== id));
  };

  const handleResetDefaults = () => {
    soundFx.playClick();
    setErrorMsg('');
    onChangePlayers(DEFAULT_PLAYERS);
  };

  const isCountValid =
    exactPlayers !== undefined
      ? players.length === exactPlayers
      : players.length >= minPlayers && players.length <= maxPlayers;

  return (
    <div className="bg-[#151B28] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Users className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />
          <h3 className="font-display font-bold text-base sm:text-lg text-white">{title}</h3>
        </div>
        <div className="flex items-center gap-2.5 sm:gap-3 text-xs sm:text-sm shrink-0">
          <span
            className={`tabular-nums font-bold whitespace-nowrap shrink-0 ${
              isCountValid ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {players.length} {exactPlayers ? `/ ${exactPlayers}` : `(من ${effectiveMin} إلى ${effectiveMax})`}
          </span>
          <button
            type="button"
            onClick={handleResetDefaults}
            aria-label="إعادة الأسماء الافتراضية"
            className="min-h-[36px] px-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 flex items-center gap-1.5 text-xs transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>افتراضي</span>
          </button>
        </div>
      </div>

      <form onSubmit={handleAdd} className="flex gap-2">
        <label htmlFor="player-name-input" className="sr-only">
          اسم اللاعب الجديد
        </label>
        <input
          id="player-name-input"
          type="text"
          value={newName}
          onChange={(e) => {
            setNewName(e.target.value);
            if (errorMsg) setErrorMsg('');
          }}
          placeholder="اكتب اسم لاعب جديد..."
          maxLength={24}
          className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#0D111A] border border-white/15 text-white placeholder:text-slate-500 text-sm focus:outline-none focus:border-amber-400"
        />
        <button
          type="submit"
          className="min-h-[44px] px-4 sm:px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>إضافة</span>
        </button>
      </form>

      {errorMsg && (
        <p role="alert" className="text-xs text-rose-400 font-medium">
          {errorMsg}
        </p>
      )}

      {!isCountValid && (
        <p role="status" className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2">
          {exactPlayers
            ? `اللعبة دي محتاجة ${exactPlayers} لاعبين بالضبط. حاليًا فيه ${players.length}.`
            : `لازم عدد اللاعبين يكون بين ${minPlayers} و ${maxPlayers} عشان تبدأ.`}
        </p>
      )}

      {players.length === 0 ? (
        <p className="text-center text-sm text-slate-400 py-4">
          مفيش لاعبين مضافين حاليًا. ضيف أسماء صحابك فوق!
        </p>
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {players.map((player, index) => (
            <li
              key={player.id}
              className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#0D111A] border border-white/10"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="tabular-nums text-xs text-slate-400 w-5 text-center shrink-0">
                  {index + 1}.
                </span>
                <span className="text-sm font-semibold text-white truncate">
                  {player.name}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleRemove(player.id)}
                aria-label={`حذف ${player.name}`}
                className="min-h-[36px] min-w-[36px] rounded-lg hover:bg-rose-500/15 text-slate-400 hover:text-rose-400 flex items-center justify-center transition-colors shrink-0"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
