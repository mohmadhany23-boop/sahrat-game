import { useCallback, useEffect, useState } from 'react';
import { GameId, HomeScreen } from './components/HomeScreen';
import { PlayerSetupScreen } from './components/PlayerSetupScreen';
import { SplashScreen } from './components/SplashScreen';
import { SupportModal } from './components/SupportModal';
import { SpyWordEntry } from './data/spyWords';
import {
  appendRoundHistory,
  getCustomSpyWords,
  getPlayedCaseIds,
  getRoundHistory,
  getSoundEnabled,
  getStoredPlayers,
  getSupporterAdFree,
  getUsedSpyWordIds,
  markCasePlayed,
  Player,
  RoundHistoryEntry,
  saveCustomSpyWords,
  savePlayers,
  saveSoundEnabled,
  saveSupporterAdFree,
  saveUsedSpyWordIds,
} from './engine/storage';
import { BusCompleteGame } from './games/BusCompleteGame';
import { CharadesGame } from './games/CharadesGame';
import { DetectiveGame } from './games/DetectiveGame';
import { FasterGame } from './games/FasterGame';
import { HangmanGame } from './games/HangmanGame';
import { KingThiefGame } from './games/KingThiefGame';
import { MafiaGame } from './games/MafiaGame';
import { PictionaryGame } from './games/PictionaryGame';
import { SpyGame } from './games/SpyGame';
import { TabooGame } from './games/TabooGame';
import { TruthDareGame } from './games/TruthDareGame';
import { WhoInUsGame } from './games/WhoInUsGame';
import { soundFx } from './utils/sound';

type EntryPhase = 'splash' | 'players_setup' | 'home';

function getInitialQueryLaunch(): { skipToHome: boolean; busRoom: string | null } {
  if (typeof window === 'undefined') return { skipToHome: false, busRoom: null };
  const params = new URLSearchParams(window.location.search);
  const busRoom = params.get('busRoom');
  const skipToHome = params.get('autostart') === '1' || Boolean(busRoom);
  return { skipToHome, busRoom };
}

export default function App() {
  const initialLaunch = getInitialQueryLaunch();
  const [entryPhase, setEntryPhase] = useState<EntryPhase>(() =>
    initialLaunch.skipToHome ? 'home' : 'splash'
  );
  const [activeGame, setActiveGame] = useState<GameId | null>(() =>
    initialLaunch.busRoom ? 'bus_complete' : null
  );
  const [busRoomParam, setBusRoomParam] = useState<string | null>(() => initialLaunch.busRoom);

  const [players, setPlayers] = useState<Player[]>(() => getStoredPlayers());
  const [usedWordIds, setUsedWordIds] = useState<string[]>(() => getUsedSpyWordIds());
  const [customWords, setCustomWords] = useState<SpyWordEntry[]>(() => getCustomSpyWords());
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => getSoundEnabled());
  const [history, setHistory] = useState<RoundHistoryEntry[]>(() => getRoundHistory());
  const [playedCaseIds, setPlayedCaseIds] = useState<string[]>(() => getPlayedCaseIds());
  const [supporterAdFree, setSupporterAdFree] = useState<boolean>(() => getSupporterAdFree());
  const [supportOpen, setSupportOpen] = useState<boolean>(false);

  useEffect(() => {
    soundFx.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    document.body.dataset.state = activeGame ? 'playing' : entryPhase;
  }, [entryPhase, activeGame]);

  const handleFinishSplash = useCallback(() => {
    setEntryPhase('players_setup');
  }, []);

  const handleConfirmRoster = useCallback(() => {
    setEntryPhase('home');
  }, []);

  const handleUpdatePlayers = (nextPlayers: Player[]) => {
    setPlayers(nextPlayers);
    savePlayers(nextPlayers);
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    soundFx.setEnabled(next);
    saveSoundEnabled(next);
    if (next) soundFx.playClick();
  };

  const handleUsedWordsUpdate = (nextUsedIds: string[]) => {
    setUsedWordIds(nextUsedIds);
    saveUsedSpyWordIds(nextUsedIds);
  };

  const handleAddCustomWord = (word: string, categoryId: string) => {
    const entry: SpyWordEntry = {
      id: `custom_${Date.now()}`,
      word,
      categoryId,
      difficulty: 'متوسط',
      isCustom: true,
    };
    const next = [entry, ...customWords];
    setCustomWords(next);
    saveCustomSpyWords(next);
  };

  const handleRecordHistory = (gameId: GameId, gameTitle: string, summary: string) => {
    const next = appendRoundHistory({ gameId, gameTitle, summary });
    setHistory(next);
  };

  const handleMarkCasePlayed = (caseId: string) => {
    const next = markCasePlayed(caseId);
    setPlayedCaseIds(next);
  };

  const handleToggleSupporterAdFree = (enabled: boolean) => {
    setSupporterAdFree(enabled);
    saveSupporterAdFree(enabled);
  };

  if (entryPhase === 'splash') {
    return <SplashScreen onFinish={handleFinishSplash} />;
  }

  if (entryPhase === 'players_setup') {
    return (
      <PlayerSetupScreen
        players={players}
        onChangePlayers={handleUpdatePlayers}
        onConfirm={handleConfirmRoster}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
      />
    );
  }

  const renderGame = () => {
    if (activeGame === 'spy') {
      return (
        <SpyGame
          players={players}
          onChangePlayers={handleUpdatePlayers}
          usedWordIds={usedWordIds}
          customWords={customWords}
          onWordUsed={handleUsedWordsUpdate}
          onRecordHistory={(summary) => handleRecordHistory('spy', 'الجاسوس', summary)}
          onBackHome={() => setActiveGame(null)}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
        />
      );
    }

    if (activeGame === 'king') {
      return (
        <KingThiefGame
          players={players}
          onChangePlayers={handleUpdatePlayers}
          onRecordHistory={(summary) => handleRecordHistory('king', 'الحرامي والملك', summary)}
          onBackHome={() => setActiveGame(null)}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
        />
      );
    }

    if (activeGame === 'faster') {
      return (
        <FasterGame
          players={players}
          onChangePlayers={handleUpdatePlayers}
          onRecordHistory={(summary) => handleRecordHistory('faster', 'أسرع', summary)}
          onBackHome={() => setActiveGame(null)}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
        />
      );
    }

    if (activeGame === 'detective') {
      return (
        <DetectiveGame
          players={players}
          onChangePlayers={handleUpdatePlayers}
          playedCaseIds={playedCaseIds}
          onMarkCasePlayed={handleMarkCasePlayed}
          onRecordHistory={(summary) => handleRecordHistory('detective', 'مين المجرم؟', summary)}
          onBackHome={() => setActiveGame(null)}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
        />
      );
    }

    if (activeGame === 'who_in_us') {
      return (
        <WhoInUsGame
          players={players}
          onChangePlayers={handleUpdatePlayers}
          onRecordHistory={(summary) => handleRecordHistory('who_in_us', 'مين فينا؟', summary)}
          onBackHome={() => setActiveGame(null)}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
          supporterAdFree={supporterAdFree}
          onOpenSupport={() => setSupportOpen(true)}
        />
      );
    }

    if (activeGame === 'charades') {
      return (
        <CharadesGame
          players={players}
          onChangePlayers={handleUpdatePlayers}
          onRecordHistory={(summary) => handleRecordHistory('charades', 'بدون كلام', summary)}
          onBackHome={() => setActiveGame(null)}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
          supporterAdFree={supporterAdFree}
          onOpenSupport={() => setSupportOpen(true)}
        />
      );
    }

    if (activeGame === 'truth_dare') {
      return (
        <TruthDareGame
          players={players}
          onChangePlayers={handleUpdatePlayers}
          onRecordHistory={(summary) => handleRecordHistory('truth_dare', 'صراحة ولا تحدي', summary)}
          onBackHome={() => setActiveGame(null)}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
          supporterAdFree={supporterAdFree}
          onOpenSupport={() => setSupportOpen(true)}
        />
      );
    }

    if (activeGame === 'taboo') {
      return (
        <TabooGame
          players={players}
          onChangePlayers={handleUpdatePlayers}
          onRecordHistory={(summary) => handleRecordHistory('taboo', 'كلمة ممنوعة', summary)}
          onBackHome={() => setActiveGame(null)}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
          supporterAdFree={supporterAdFree}
          onOpenSupport={() => setSupportOpen(true)}
        />
      );
    }

    if (activeGame === 'hangman') {
      return (
        <HangmanGame
          players={players}
          onChangePlayers={handleUpdatePlayers}
          onRecordHistory={(summary) => handleRecordHistory('hangman', 'المشنقة', summary)}
          onBackHome={() => setActiveGame(null)}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
          supporterAdFree={supporterAdFree}
          onOpenSupport={() => setSupportOpen(true)}
        />
      );
    }

    if (activeGame === 'bus_complete') {
      return (
        <BusCompleteGame
          players={players}
          onChangePlayers={handleUpdatePlayers}
          initialRoomCode={busRoomParam}
          onRecordHistory={(summary) => handleRecordHistory('bus_complete', 'أتوبيس كومبليت', summary)}
          onBackHome={() => {
            setBusRoomParam(null);
            setActiveGame(null);
          }}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
          supporterAdFree={supporterAdFree}
          onOpenSupport={() => setSupportOpen(true)}
        />
      );
    }

    if (activeGame === 'mafia') {
      return (
        <MafiaGame
          players={players}
          onChangePlayers={handleUpdatePlayers}
          onRecordHistory={(summary) => handleRecordHistory('mafia', 'مافيا الليل', summary)}
          onBackHome={() => setActiveGame(null)}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
          supporterAdFree={supporterAdFree}
          onOpenSupport={() => setSupportOpen(true)}
        />
      );
    }

    if (activeGame === 'pictionary') {
      return (
        <PictionaryGame
          players={players}
          onChangePlayers={handleUpdatePlayers}
          onRecordHistory={(summary) => handleRecordHistory('pictionary', 'ارسم وخمّن', summary)}
          onBackHome={() => setActiveGame(null)}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
          supporterAdFree={supporterAdFree}
          onOpenSupport={() => setSupportOpen(true)}
        />
      );
    }

    return (
      <HomeScreen
        players={players}
        onChangePlayers={handleUpdatePlayers}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        onSelectGame={setActiveGame}
        customWords={customWords}
        onAddCustomWord={handleAddCustomWord}
        history={history}
        supporterAdFree={supporterAdFree}
        onOpenSupport={() => setSupportOpen(true)}
      />
    );
  };

  return (
    <>
      {renderGame()}
      {supportOpen && (
        <SupportModal
          supporterAdFree={supporterAdFree}
          onToggleSupporterAdFree={handleToggleSupporterAdFree}
          onClose={() => setSupportOpen(false)}
        />
      )}
    </>
  );
}
