import {
  Check,
  Hand,
  NotebookPen,
  Play,
  QrCode,
  Radio,
  RotateCcw,
  Share2,
  Smartphone,
  Timer,
  Trophy,
  Users,
  Wifi,
} from 'lucide-react';
import QRCode from 'qrcode';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { GameTopBar } from '../components/GameTopBar';
import { NonIntrusiveSponsorBar } from '../components/NonIntrusiveSponsorBar';
import { PassPhonePrivacyGate } from '../components/PassPhonePrivacyGate';
import { PlayerRosterEditor } from '../components/PlayerRosterEditor';
import {
  BUS_CATEGORIES,
  DEFAULT_BUS_CATEGORY_IDS,
  getBusCategoryLabel,
} from '../data/busCategories';
import {
  BusClientMessage,
  BusRoomPublicState,
  BusRoundScoreResult,
  BusServerMessage,
  pickBusLetter,
  scoreBusRound,
} from '../engine/busEngine';
import { Player } from '../engine/storage';
import { soundFx } from '../utils/sound';

type BusPlayMode = 'multi_device' | 'same_device' | 'paper_pen';
type LocalPhase = 'setup' | 'playing' | 'review';

interface BusCompleteGameProps {
  players: Player[];
  onChangePlayers: (players: Player[]) => void;
  initialRoomCode?: string | null;
  onRecordHistory: (summary: string) => void;
  onBackHome: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  supporterAdFree: boolean;
  onOpenSupport: () => void;
}

export function BusCompleteGame({
  players,
  onChangePlayers,
  initialRoomCode,
  onRecordHistory,
  onBackHome,
  soundEnabled,
  onToggleSound,
  supporterAdFree,
  onOpenSupport,
}: BusCompleteGameProps) {
  const [playMode, setPlayMode] = useState<BusPlayMode>('multi_device');
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>(DEFAULT_BUS_CATEGORY_IDS);

  // --- Shared Local (same_device & paper_pen) State ---
  const [localPhase, setLocalPhase] = useState<LocalPhase>('setup');
  const [usedLetters, setUsedLetters] = useState<string[]>([]);
  const [localLetter, setLocalLetter] = useState<string>('أ');
  const [localRoundNum, setLocalRoundNum] = useState<number>(0);
  const [sameDeviceTurnIdx, setSameDeviceTurnIdx] = useState<number>(0);
  const [sameDeviceSeconds, setSameDeviceSeconds] = useState<number>(60);
  const [sameDeviceLimit, setSameDeviceLimit] = useState<number>(60);
  const [sameDeviceSubmissions, setSameDeviceSubmissions] = useState<
    Record<string, Record<string, string>>
  >({});
  const [localDraft, setLocalDraft] = useState<Record<string, string>>({});
  const [localResult, setLocalResult] = useState<BusRoundScoreResult | null>(null);
  const [localOverrides, setLocalOverrides] = useState<Record<string, boolean>>({});
  const [localTotals, setLocalTotals] = useState<Record<string, number>>({});

  // --- Paper & Pen Specific State ---
  const [paperElapsed, setPaperElapsed] = useState<number>(0);
  const [paperStopped, setPaperStopped] = useState<boolean>(false);
  const [paperStoppedBy, setPaperStoppedBy] = useState<string>('');
  const [paperRoundPoints, setPaperRoundPoints] = useState<Record<string, number>>({});

  // --- Multi-Device WebSocket State ---
  const [wsPlayerName, setWsPlayerName] = useState<string>(players[0]?.name ?? 'أحمد');
  const [joinCodeInput, setJoinCodeInput] = useState<string>(initialRoomCode ?? '');
  const [wsStatus, setWsStatus] = useState<'idle' | 'connecting' | 'connected'>('idle');
  const [wsError, setWsError] = useState<string>('');
  const [myPlayerId, setMyPlayerId] = useState<string>('');
  const [roomState, setRoomState] = useState<BusRoomPublicState | null>(null);
  const [multiDraft, setMultiDraft] = useState<Record<string, string>>({});
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copySuccess, setCopySuccess] = useState<boolean>(false);

  const wsRef = useRef<WebSocket | null>(null);
  const multiDraftRef = useRef<Record<string, string>>({});
  const draftSyncTimerRef = useRef<number | null>(null);
  const prevRoomMetaRef = useRef<{ phase: string; roundNumber: number } | null>(null);
  const lastRecordedRoundKeyRef = useRef<string>('');
  const onRecordHistoryRef = useRef(onRecordHistory);

  useEffect(() => {
    multiDraftRef.current = multiDraft;
  }, [multiDraft]);

  useEffect(() => {
    onRecordHistoryRef.current = onRecordHistory;
  }, [onRecordHistory]);

  const closeSocket = () => {
    if (draftSyncTimerRef.current !== null) {
      window.clearTimeout(draftSyncTimerRef.current);
      draftSyncTimerRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    prevRoomMetaRef.current = null;
    setWsStatus('idle');
  };

  useEffect(() => {
    return () => {
      closeSocket();
    };
  }, []);

  useEffect(() => {
    if (!roomState || roomState.phase !== 'review' || !roomState.roundResult) return;
    const roundKey = `${roomState.roomCode}_${roomState.roundNumber}`;
    if (lastRecordedRoundKeyRef.current === roundKey) return;
    lastRecordedRoundKeyRef.current = roundKey;

    const sorted = [...roomState.players].sort(
      (a, b) =>
        (roomState.roundResult?.roundTotalsByPlayer[b.id] ?? 0) -
        (roomState.roundResult?.roundTotalsByPlayer[a.id] ?? 0)
    );
    if (sorted[0]) {
      onRecordHistoryRef.current(
        `أتوبيس كومبليت (حرف ${roomState.currentLetter}): ${sorted[0].name} حصد ${
          roomState.roundResult.roundTotalsByPlayer[sorted[0].id] ?? 0
        } نقطة!`
      );
    }
  }, [roomState]);

  // Generate QR Code whenever multi-device room opens
  useEffect(() => {
    if (!roomState?.roomCode || typeof window === 'undefined') {
      setQrDataUrl('');
      return;
    }
    const shareUrl = `${window.location.origin}/?autostart=1&busRoom=${encodeURIComponent(
      roomState.roomCode
    )}`;
    QRCode.toDataURL(shareUrl, {
      width: 220,
      margin: 2,
      color: { dark: '#0A0D14', light: '#FFFFFF' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [roomState?.roomCode]);

  // Same-device countdown timer
  useEffect(() => {
    if (playMode !== 'same_device' || localPhase !== 'playing' || sameDeviceLimit === 0) return;
    if (sameDeviceSeconds <= 0) {
      handleSameDeviceFinishTurn(localDraft);
      return;
    }
    const t = window.setTimeout(() => {
      const next = sameDeviceSeconds - 1;
      if (next <= 5 && next > 0) soundFx.playTick(1.4);
      setSameDeviceSeconds(next);
    }, 1000);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playMode, localPhase, sameDeviceSeconds, sameDeviceLimit]);

  // Paper & Pen stopwatch
  useEffect(() => {
    if (playMode !== 'paper_pen' || localPhase !== 'playing' || paperStopped) return;
    const t = window.setInterval(() => {
      setPaperElapsed((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(t);
  }, [playMode, localPhase, paperStopped]);

  const toggleCategory = (catId: string) => {
    soundFx.playClick();
    setSelectedCategoryIds((prev) => {
      if (prev.includes(catId)) {
        if (prev.length <= 2) return prev;
        return prev.filter((id) => id !== catId);
      }
      return [...prev, catId];
    });
  };

  // --- WebSocket Connection Helpers ---
  const sendWs = (payload: BusClientMessage) => {
    const sock = wsRef.current;
    if (!sock || sock.readyState !== WebSocket.OPEN) return;
    sock.send(JSON.stringify(payload));
  };

  const connectAndSend = (initialMessage: BusClientMessage) => {
    if (typeof window === 'undefined') return;
    closeSocket();
    setWsError('');
    setWsStatus('connecting');

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/bus`;
    const sock = new WebSocket(wsUrl);
    wsRef.current = sock;

    sock.onopen = () => {
      setWsStatus('connected');
      sock.send(JSON.stringify(initialMessage));
    };

    sock.onmessage = (event) => {
      let msg: BusServerMessage;
      try {
        msg = JSON.parse(event.data) as BusServerMessage;
      } catch {
        return;
      }

      if (msg.type === 'error') {
        setWsError(msg.message);
        soundFx.playSuspicion();
        return;
      }

      if (msg.type === 'joined') {
        setMyPlayerId(msg.playerId);
        prevRoomMetaRef.current = {
          phase: msg.state.phase,
          roundNumber: msg.state.roundNumber,
        };
        setRoomState(msg.state);
        setMultiDraft({});
        soundFx.playReveal();
        return;
      }

      if (msg.type === 'round_stopped') {
        soundFx.playPencilStop();
        // Immediately lock and flush current answers to the server
        if (sock.readyState === WebSocket.OPEN) {
          sock.send(
            JSON.stringify({
              type: 'submit_answers',
              answers: multiDraftRef.current,
            } satisfies BusClientMessage)
          );
        }
        return;
      }

      if (msg.type === 'room_state') {
        const prevMeta = prevRoomMetaRef.current;
        if (
          msg.state.phase === 'playing' &&
          (!prevMeta || prevMeta.phase !== 'playing' || prevMeta.roundNumber !== msg.state.roundNumber)
        ) {
          setMultiDraft({});
          soundFx.playWhoosh();
        }
        prevRoomMetaRef.current = {
          phase: msg.state.phase,
          roundNumber: msg.state.roundNumber,
        };
        setRoomState(msg.state);
      }
    };

    sock.onerror = () => {
      setWsError('تعذر الاتصال بغرفة اللعب المحلية. تأكد من اتصالك بنفس الشبكة أو تحديث الصفحة.');
      setWsStatus('idle');
    };

    sock.onclose = () => {
      setWsStatus('idle');
    };
  };

  const handleCreateMultiRoom = () => {
    soundFx.playClick();
    connectAndSend({
      type: 'create_room',
      playerName: wsPlayerName.trim() || players[0]?.name || 'المضيف',
      categoryIds: selectedCategoryIds,
    });
  };

  const handleJoinMultiRoom = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = joinCodeInput.trim();
    if (cleaned.length < 4) {
      setWsError('اكتب كود الغرفة المكوّن من 4 أرقام.');
      return;
    }
    soundFx.playClick();
    connectAndSend({
      type: 'join_room',
      roomCode: cleaned,
      playerName: wsPlayerName.trim() || 'لاعب',
    });
  };

  const handleMultiDraftChange = (catId: string, val: string) => {
    const next = { ...multiDraft, [catId]: val };
    setMultiDraft(next);
    if (draftSyncTimerRef.current !== null) {
      window.clearTimeout(draftSyncTimerRef.current);
    }
    draftSyncTimerRef.current = window.setTimeout(() => {
      sendWs({ type: 'sync_draft', answers: next });
    }, 250);
  };

  const handleTriggerPensUpMulti = () => {
    soundFx.playPencilStop();
    sendWs({ type: 'stop_round', answers: multiDraft });
  };

  const handleShareRoomLink = async () => {
    if (!roomState || typeof window === 'undefined') return;
    const shareUrl = `${window.location.origin}/?autostart=1&busRoom=${encodeURIComponent(
      roomState.roomCode
    )}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'انضم لغرفة أتوبيس كومبليت في سهرات',
          text: `كود الغرفة: ${roomState.roomCode} — ادخل نلعب أتوبيس كومبليت!`,
          url: shareUrl,
        });
        return;
      } catch {
        // fallback to copy
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2200);
    } catch {
      // ignore clipboard restriction
    }
  };

  // --- Same-Device & Paper/Pen Local Logic ---
  const startLocalRound = (keepTotals = false) => {
    soundFx.playWhoosh();
    const letter = pickBusLetter(usedLetters);
    setUsedLetters((prev) => [...prev.slice(-22), letter]);
    setLocalLetter(letter);
    setLocalRoundNum((r) => r + 1);
    setLocalDraft({});
    setLocalOverrides({});
    setLocalResult(null);

    if (!keepTotals) {
      setLocalTotals({});
    }

    if (playMode === 'same_device') {
      setSameDeviceTurnIdx(0);
      setSameDeviceSubmissions({});
      setSameDeviceSeconds(sameDeviceLimit || 60);
      setLocalPhase('playing');
    } else {
      setPaperElapsed(0);
      setPaperStopped(false);
      setPaperStoppedBy('');
      const initPts: Record<string, number> = {};
      players.forEach((p) => {
        initPts[p.id] = 0;
      });
      setPaperRoundPoints(initPts);
      setLocalPhase('playing');
    }
  };

  const handleSameDeviceFinishTurn = (draftToSave: Record<string, string>) => {
    const activePlayer = players[sameDeviceTurnIdx];
    if (!activePlayer) return;
    soundFx.playPencilStop();

    const nextSubmissions = {
      ...sameDeviceSubmissions,
      [activePlayer.id]: draftToSave,
    };
    setSameDeviceSubmissions(nextSubmissions);
    setLocalDraft({});

    if (sameDeviceTurnIdx + 1 < players.length) {
      setSameDeviceTurnIdx(sameDeviceTurnIdx + 1);
      setSameDeviceSeconds(sameDeviceLimit || 60);
    } else {
      const scored = scoreBusRound(nextSubmissions, selectedCategoryIds, localLetter, {});
      setLocalResult(scored);
      const nextTotals = { ...localTotals };
      for (const [pid, pts] of Object.entries(scored.roundTotalsByPlayer)) {
        nextTotals[pid] = (nextTotals[pid] ?? 0) + pts;
      }
      setLocalTotals(nextTotals);
      const top = [...players].sort(
        (a, b) => (scored.roundTotalsByPlayer[b.id] ?? 0) - (scored.roundTotalsByPlayer[a.id] ?? 0)
      )[0];
      if (top) {
        onRecordHistory(
          `أتوبيس كومبليت (حرف ${localLetter}): ${top.name} جاب ${
            scored.roundTotalsByPlayer[top.id] ?? 0
          } نقطة!`
        );
      }
      setLocalPhase('review');
    }
  };

  const handleToggleLocalOverride = (targetPlayerId: string, catId: string) => {
    if (!localResult) return;
    const cell = localResult.cellsByPlayer[targetPlayerId]?.[catId];
    if (!cell) return;
    soundFx.playClick();
    const key = `${targetPlayerId}::${catId}`;
    const nextOverrides = { ...localOverrides, [key]: !cell.valid };
    setLocalOverrides(nextOverrides);
    const prevRoundTotals = localResult.roundTotalsByPlayer;
    const updated = scoreBusRound(
      sameDeviceSubmissions,
      selectedCategoryIds,
      localLetter,
      nextOverrides
    );
    setLocalResult(updated);
    setLocalTotals((prev) => {
      const adjusted = { ...prev };
      for (const pid of Object.keys(updated.roundTotalsByPlayer)) {
        const diff = (updated.roundTotalsByPlayer[pid] ?? 0) - (prevRoundTotals[pid] ?? 0);
        adjusted[pid] = Math.max(0, (adjusted[pid] ?? 0) + diff);
      }
      return adjusted;
    });
  };

  const handlePaperPensUp = (callerName?: string) => {
    soundFx.playPencilStop();
    setPaperStopped(true);
    setPaperStoppedBy(callerName ?? '');
  };

  const handlePaperSaveRoundScores = () => {
    soundFx.playVictory();
    const nextTotals = { ...localTotals };
    for (const p of players) {
      nextTotals[p.id] = (nextTotals[p.id] ?? 0) + (paperRoundPoints[p.id] ?? 0);
    }
    setLocalTotals(nextTotals);
    const leader = [...players].sort((a, b) => (nextTotals[b.id] ?? 0) - (nextTotals[a.id] ?? 0))[0];
    if (leader) {
      onRecordHistory(`أتوبيس كومبليت (ورقة وقلم · حرف ${localLetter}): المتصدر ${leader.name}`);
    }
    setLocalPhase('review');
  };

  const isHost = Boolean(roomState && myPlayerId && roomState.hostId === myPlayerId);
  const currentSamePlayer = players[sameDeviceTurnIdx];

  return (
    <div className="min-h-screen bg-[#0A0D14] text-slate-100 flex flex-col">
      <GameTopBar
        title="أتوبيس كومبليت"
        subtitle="أجهزة متعددة محليًا · نفس الجهاز · ورقة وقلم"
        onBackHome={() => {
          closeSocket();
          onBackHome();
        }}
        soundEnabled={soundEnabled}
        onToggleSound={onToggleSound}
      />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 sm:py-8 space-y-6">
        {/* MULTI-DEVICE ACTIVE ROOM VIEW */}
        {playMode === 'multi_device' && roomState ? (
          <div className="space-y-5">
            {/* Room Header Bar */}
            <section className="bg-[#151B28] border border-cyan-400/30 rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-cyan-300 font-bold">
                  <Radio className="w-4 h-4 animate-pulse" aria-hidden="true" />
                  <span>غرفة جماعية متصلة · الجولة {roomState.roundNumber || 1}</span>
                </div>
                <div className="flex items-baseline gap-3">
                  <span className="text-xs text-slate-400">كود الغرفة:</span>
                  <span className="font-display text-3xl font-extrabold text-amber-400 tracking-wider tabular-nums">
                    {roomState.roomCode}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleShareRoomLink}
                  className="min-h-[42px] px-3.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-xs font-bold text-cyan-200 flex items-center gap-1.5"
                >
                  {copySuccess ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                      <span>تم نسخ الرابط!</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="w-4 h-4" aria-hidden="true" />
                      <span>مشاركة / بلوتوث / واتساب</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeSocket();
                    setRoomState(null);
                  }}
                  className="min-h-[42px] px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold text-slate-300"
                >
                  مغادرة الغرفة
                </button>
              </div>
            </section>

            {/* Lobby Phase */}
            {roomState.phase === 'lobby' && (
              <div className="space-y-5">
                {qrDataUrl && (
                  <section className="bg-[#151B28] border border-white/10 rounded-3xl p-5 flex flex-col sm:flex-row items-center gap-5">
                    <img
                      src={qrDataUrl}
                      alt={`باركود الانضمام للغرفة ${roomState.roomCode}`}
                      className="w-36 h-36 rounded-2xl border-4 border-white bg-white shrink-0"
                    />
                    <div className="space-y-2 text-center sm:text-right">
                      <h3 className="font-display text-lg font-extrabold text-white flex items-center justify-center sm:justify-start gap-2">
                        <QrCode className="w-5 h-5 text-amber-400" aria-hidden="true" />
                        <span>امسحوا الكود أو شاركوا الرابط</span>
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                        كل صاحب موبايل معاه يفتح الكاميرا على الـ QR أو يكتب الكود <strong className="text-amber-300 tabular-nums">{roomState.roomCode}</strong>. شغال عبر نقطة اتصال Wi-Fi (Hotspot) أو نفس الراوتر أو الإنترنت!
                      </p>
                    </div>
                  </section>
                )}

                <section className="bg-[#151B28] border border-white/10 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                      <Users className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                      <span>اللاعبون في الغرفة ({roomState.players.length})</span>
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {roomState.players.map((p) => (
                      <div
                        key={p.id}
                        className="bg-[#0D111A] border border-white/10 rounded-xl px-3.5 py-2.5 flex items-center justify-between text-sm"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                              p.connected ? 'bg-emerald-400' : 'bg-slate-600'
                            }`}
                          />
                          <span className="font-bold text-white truncate">
                            {p.name} {p.id === myPlayerId ? '(أنت)' : ''}
                          </span>
                          {p.isHost && (
                            <span className="text-[10px] px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 font-bold">
                              المضيف
                            </span>
                          )}
                        </div>
                        <span className="tabular-nums font-bold text-cyan-300 whitespace-nowrap">
                          {p.totalScore} نقطة
                        </span>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="bg-[#151B28] border border-white/10 rounded-2xl p-4 text-xs text-slate-300 flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-400">الخانات المفعّلة:</span>
                  {roomState.categoryIds.map((id) => (
                    <span
                      key={id}
                      className="px-2.5 py-1 rounded-lg bg-[#0D111A] border border-white/10 text-white font-semibold"
                    >
                      {getBusCategoryLabel(id)}
                    </span>
                  ))}
                </section>

                {isHost ? (
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playWhoosh();
                      sendWs({ type: 'start_round' });
                    }}
                    className="w-full min-h-[56px] rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-lg flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
                  >
                    <Play className="w-5 h-5" aria-hidden="true" />
                    <span>سحب حرف عشوائي وبدء الجولة!</span>
                  </button>
                ) : (
                  <div className="bg-[#151B28] border border-white/10 rounded-2xl p-4 text-center text-sm text-amber-300 font-semibold">
                    في انتظار المضيف يبدأ الجولة...
                  </div>
                )}
              </div>
            )}

            {/* Live Multi-Device Playing Phase */}
            {roomState.phase === 'playing' && (
              <section className="bg-[#151B28] border border-cyan-400/30 rounded-3xl p-5 sm:p-7 space-y-5">
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
                  <div className="flex items-center gap-3">
                    <div className="w-16 h-16 rounded-2xl bg-cyan-500/15 border-2 border-cyan-400 flex items-center justify-center">
                      <span className="font-display text-4xl font-extrabold text-cyan-300">
                        {roomState.currentLetter}
                      </span>
                    </div>
                    <div>
                      <div className="text-xs text-slate-400">حرف الجولة #{roomState.roundNumber}</div>
                      <div className="font-display text-lg font-extrabold text-white">
                        اكتب كل الخانات بحرف ({roomState.currentLetter})
                      </div>
                    </div>
                  </div>
                </div>

                {roomState.stoppedByPlayerName && (
                  <div className="bg-amber-500/20 border border-amber-400 rounded-2xl p-4 text-center text-sm font-extrabold text-amber-300">
                    ✋ {roomState.stoppedByPlayerName} ضغط «رفعت الأقلام!» — جاري تجميع الإجابات...
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {roomState.categoryIds.map((catId) => {
                    const spec = BUS_CATEGORIES.find((c) => c.id === catId);
                    return (
                      <div key={catId} className="space-y-1.5">
                        <label
                          htmlFor={`bus-multi-${catId}`}
                          className="block text-xs font-bold text-cyan-300"
                        >
                          {spec?.label ?? catId}
                        </label>
                        <input
                          id={`bus-multi-${catId}`}
                          type="text"
                          disabled={Boolean(roomState.stoppedByPlayerId)}
                          value={multiDraft[catId] ?? ''}
                          onChange={(e) => handleMultiDraftChange(catId, e.target.value)}
                          placeholder={spec?.placeholder ?? 'اكتب هنا...'}
                          className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0D111A] border border-white/15 focus:border-cyan-400 focus:outline-none text-white text-sm"
                        />
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={Boolean(roomState.stoppedByPlayerId)}
                  onClick={handleTriggerPensUpMulti}
                  className="w-full min-h-[60px] rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-extrabold text-xl flex items-center justify-center gap-2.5 shadow-lg shadow-amber-500/20 transition-transform active:scale-[0.97]"
                >
                  <Hand className="w-6 h-6" aria-hidden="true" />
                  <span>رفعت الأقلام!</span>
                </button>
              </section>
            )}

            {/* Multi-Device Review & Scoring Phase */}
            {roomState.phase === 'review' && roomState.roundResult && (
              <div className="space-y-5">
                <section className="bg-[#151B28] border border-amber-400/30 rounded-3xl p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <p className="text-xs text-amber-400 font-bold">
                        أعلن «رفعت الأقلام!»: {roomState.stoppedByPlayerName ?? 'أحد اللاعبين'}
                      </p>
                      <h2 className="font-display text-2xl font-extrabold text-white">
                        مراجعة إجابات حرف ({roomState.currentLetter})
                      </h2>
                    </div>
                    <span className="text-xs text-slate-400">
                      مختلف = 10 · متشابه = 5 · خطأ/فارغ = 0
                    </span>
                  </div>

                  {isHost && (
                    <p className="text-xs text-cyan-300">
                      تلميح للمضيف: تقدر تضغط على أي خلية لتعديل قبولها أو رفضها فورًا.
                    </p>
                  )}

                  <div className="overflow-x-auto">
                    <table className="w-full text-right border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-white/15 text-slate-400">
                          <th className="py-2 px-2">اللاعب</th>
                          {roomState.categoryIds.map((catId) => (
                            <th key={catId} className="py-2 px-2 whitespace-nowrap">
                              {getBusCategoryLabel(catId)}
                            </th>
                          ))}
                          <th className="py-2 px-2 whitespace-nowrap text-amber-300">الجولة</th>
                        </tr>
                      </thead>
                      <tbody>
                        {roomState.players.map((p) => (
                          <tr key={p.id} className="border-b border-white/10">
                            <td className="py-2.5 px-2 font-bold text-white whitespace-nowrap">
                              {p.name}
                            </td>
                            {roomState.categoryIds.map((catId) => {
                              const cell = roomState.roundResult?.cellsByPlayer[p.id]?.[catId];
                              const tone =
                                cell?.points === 10
                                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                                  : cell?.points === 5
                                  ? 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                                  : 'bg-rose-500/10 border-rose-400/25 text-rose-300';
                              return (
                                <td key={catId} className="py-2 px-1.5">
                                  <button
                                    type="button"
                                    disabled={!isHost}
                                    onClick={() =>
                                      sendWs({
                                        type: 'toggle_override',
                                        targetPlayerId: p.id,
                                        categoryId: catId,
                                      })
                                    }
                                    className={`w-full min-h-[38px] px-2 py-1 rounded-lg border text-right flex items-center justify-between gap-1.5 ${tone}`}
                                  >
                                    <span className="truncate max-w-[90px]">
                                      {cell?.rawText || '—'}
                                    </span>
                                    <span className="tabular-nums font-extrabold text-[11px] shrink-0">
                                      +{cell?.points ?? 0}
                                    </span>
                                  </button>
                                </td>
                              );
                            })}
                            <td className="py-2.5 px-2 tabular-nums font-extrabold text-amber-400 whitespace-nowrap">
                              {roomState.roundResult?.roundTotalsByPlayer[p.id] ?? 0}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                {isHost ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => sendWs({ type: 'finish_review', startNextRound: true })}
                      className="min-h-[52px] rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                      <span>اعتماد النقاط وجولة بحرف جديد</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => sendWs({ type: 'finish_review', startNextRound: false })}
                      className="min-h-[52px] rounded-2xl bg-white/10 hover:bg-white/15 text-white font-bold text-base"
                    >
                      اعتماد والعودة لصالة الغرفة
                    </button>
                  </div>
                ) : (
                  <p className="text-center text-sm text-amber-300 font-semibold">
                    في انتظار المضيف يعتمد النقاط ويبدأ الجولة الجاية...
                  </p>
                )}
              </div>
            )}
          </div>
        ) : localPhase === 'setup' ? (
          /* SETUP PHASE (CHOOSE MODE + ROOM OR LOCAL START) */
          <div className="space-y-6">
            <section className="bg-[#151B28] border border-white/10 rounded-3xl p-5 space-y-2">
              <h2 className="font-display text-xl font-extrabold text-cyan-400">
                حرف عشوائي، سرعة بديهة، و«رفعت الأقلام!»
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                اللعبة المحبوبة من زمان: اختاروا حرف عشوائي واكتبوا <strong className="text-white">ولد · بنت · حيوان · نبات · جماد · بلد</strong> قبل الباقي. تقدروا تلعبوا عبر موبايلات متعددة، أو على موبايل واحد، أو بورقة وقلم حقيقية!
              </p>
            </section>

            {/* 3 Play Modes */}
            <section className="bg-[#151B28] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-3">
              <span className="block text-xs font-bold text-slate-400">اختار طريقة اللعب:</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setPlayMode('multi_device');
                  }}
                  className={`p-3.5 rounded-2xl border text-right space-y-1 transition-colors ${
                    playMode === 'multi_device'
                      ? 'bg-cyan-500/15 border-cyan-400 text-white'
                      : 'bg-[#0D111A] border-white/10 text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-sm text-cyan-300">
                    <Wifi className="w-4 h-4" aria-hidden="true" />
                    <span>أجهزة متعددة محليًا</span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    كل واحد على موبايله عبر Hotspot / Wi-Fi ومشاركة الرابط أو QR
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setPlayMode('same_device');
                  }}
                  className={`p-3.5 rounded-2xl border text-right space-y-1 transition-colors ${
                    playMode === 'same_device'
                      ? 'bg-amber-500/15 border-amber-400 text-white'
                      : 'bg-[#0D111A] border-white/10 text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-sm text-amber-300">
                    <Smartphone className="w-4 h-4" aria-hidden="true" />
                    <span>نفس الجهاز</span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    كتابة على نفس الموبايل بالتمرير مع مؤقت وحساب نقاط تلقائي
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setPlayMode('paper_pen');
                  }}
                  className={`p-3.5 rounded-2xl border text-right space-y-1 transition-colors ${
                    playMode === 'paper_pen'
                      ? 'bg-emerald-500/15 border-emerald-400 text-white'
                      : 'bg-[#0D111A] border-white/10 text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-sm text-emerald-300">
                    <NotebookPen className="w-4 h-4" aria-hidden="true" />
                    <span>ورقة وقلم خارجية</span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    الموبايل يختار الحرف ويحسب الوقت وتكتبوا على ورقكم بره!
                  </p>
                </button>
              </div>
            </section>

            {/* Categories Checklist */}
            <section className="bg-[#151B28] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-400">
                  خانات الجولة ({selectedCategoryIds.length} خانات):
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {BUS_CATEGORIES.map((cat) => {
                  const active = selectedCategoryIds.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleCategory(cat.id)}
                      className={`min-h-[40px] px-3.5 rounded-xl text-xs sm:text-sm font-bold border transition-colors ${
                        active
                          ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                          : 'bg-[#0D111A] border-white/10 text-slate-300'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Mode-Specific Setup Panels */}
            {playMode === 'multi_device' ? (
              <section className="bg-[#151B28] border border-cyan-400/25 rounded-3xl p-5 space-y-5">
                <div className="bg-[#0D111A] border border-white/10 rounded-2xl p-3.5 text-xs text-slate-300 leading-relaxed">
                  <strong className="text-cyan-300">طريقة الربط المحلي:</strong> شغّلوا نقطة اتصال Wi-Fi (Hotspot) أو وصلوا الموبايلات بنفس الشبكة، وأنشئوا غرفة لمشاركة الكود أو الـ QR أو الرابط بالبلوتوث / واتساب — وكل ما حد يضغط «رفعت الأقلام!» الشاشات كلها بتقفل في نفس اللحظة!
                </div>

                <div>
                  <label htmlFor="bus-ws-name" className="block text-xs font-bold text-slate-300 mb-1.5">
                    اسمك في الغرفة:
                  </label>
                  <input
                    id="bus-ws-name"
                    type="text"
                    value={wsPlayerName}
                    onChange={(e) => setWsPlayerName(e.target.value)}
                    placeholder="اكتب اسمك..."
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0D111A] border border-white/15 text-white text-sm"
                  />
                </div>

                {wsError && (
                  <p role="alert" className="text-xs text-rose-400 font-semibold">
                    {wsError}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={wsStatus === 'connecting'}
                    onClick={handleCreateMultiRoom}
                    className="min-h-[52px] rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2"
                  >
                    <Radio className="w-5 h-5" aria-hidden="true" />
                    <span>{wsStatus === 'connecting' ? 'جاري الإنشاء...' : 'إنشاء غرفة جديدة'}</span>
                  </button>

                  <form onSubmit={handleJoinMultiRoom} className="flex gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value)}
                      placeholder="كود الغرفة (4 أرقام)"
                      aria-label="كود الغرفة"
                      className="flex-1 min-h-[52px] px-3.5 rounded-2xl bg-[#0D111A] border border-white/15 text-white text-sm text-center font-bold tabular-nums"
                    />
                    <button
                      type="submit"
                      disabled={wsStatus === 'connecting'}
                      className="min-h-[52px] px-5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm whitespace-nowrap"
                    >
                      انضمام
                    </button>
                  </form>
                </div>
              </section>
            ) : (
              <div className="space-y-5">
                <PlayerRosterEditor
                  players={players}
                  onChangePlayers={onChangePlayers}
                  minPlayers={1}
                  maxPlayers={15}
                  title="اللاعبون المشاركون"
                />

                {playMode === 'same_device' && (
                  <section className="bg-[#151B28] border border-white/10 rounded-2xl p-4 space-y-2">
                    <span className="block text-xs font-bold text-slate-400">وقت كتابة كل لاعب:</span>
                    <div className="grid grid-cols-4 gap-2">
                      {[45, 60, 90, 0].map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => {
                            soundFx.playClick();
                            setSameDeviceLimit(sec);
                          }}
                          className={`min-h-[42px] rounded-xl text-xs font-bold border tabular-nums ${
                            sameDeviceLimit === sec
                              ? 'bg-amber-500 text-slate-950 border-amber-400'
                              : 'bg-[#0D111A] border-white/10 text-slate-300'
                          }`}
                        >
                          {sec === 0 ? 'مفتوح' : `${sec} ث`}
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                <button
                  type="button"
                  onClick={() => startLocalRound(false)}
                  className="w-full min-h-[54px] rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-base sm:text-lg flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
                >
                  <Play className="w-5 h-5" aria-hidden="true" />
                  <span>
                    {playMode === 'paper_pen'
                      ? 'اختار الحرف وجهّزوا الورق والأقلام!'
                      : 'ابدأ أتوبيس كومبليت على نفس الجهاز'}
                  </span>
                </button>
              </div>
            )}
          </div>
        ) : playMode === 'same_device' && localPhase === 'playing' && currentSamePlayer ? (
          /* SAME-DEVICE PASS-AND-PLAY PLAYING PHASE */
          <PassPhonePrivacyGate
            key={`bus_local_${localRoundNum}_${currentSamePlayer.id}`}
            playerName={currentSamePlayer.name}
            playerIndex={sameDeviceTurnIdx}
            totalPlayers={players.length}
            accentColorClass="bg-amber-500 hover:bg-amber-400 text-slate-950"
            revealButtonLabel={`أنا ${currentSamePlayer.name} · افتح الحرف وابدأ الكتابة`}
            hideButtonLabel="رفعت الأقلام! · اعتمد إجاباتي"
            onCompletePlayer={() => handleSameDeviceFinishTurn(localDraft)}
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border-2 border-amber-400 flex items-center justify-center">
                    <span className="font-display text-3xl font-extrabold text-amber-300">
                      {localLetter}
                    </span>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-400">حرف الجولة #{localRoundNum}</div>
                    <div className="font-bold text-sm text-white">كل الكلمات تبدأ بحرف ({localLetter})</div>
                  </div>
                </div>
                {sameDeviceLimit > 0 && (
                  <div className="px-3 py-1.5 rounded-xl bg-[#0D111A] border border-white/15 tabular-nums font-extrabold text-amber-300 flex items-center gap-1.5">
                    <Timer className="w-4 h-4" aria-hidden="true" />
                    <span>{sameDeviceSeconds}ث</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-right">
                {selectedCategoryIds.map((catId) => {
                  const spec = BUS_CATEGORIES.find((c) => c.id === catId);
                  return (
                    <div key={catId} className="space-y-1">
                      <label htmlFor={`bus-same-${catId}`} className="block text-xs font-bold text-amber-300">
                        {spec?.label ?? catId}
                      </label>
                      <input
                        id={`bus-same-${catId}`}
                        type="text"
                        value={localDraft[catId] ?? ''}
                        onChange={(e) =>
                          setLocalDraft((prev) => ({ ...prev, [catId]: e.target.value }))
                        }
                        placeholder={spec?.placeholder ?? 'اكتب هنا...'}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#0D111A] border border-white/15 text-white text-sm"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </PassPhonePrivacyGate>
        ) : playMode === 'paper_pen' && localPhase === 'playing' ? (
          /* PAPER & PEN PLAYING PHASE */
          <section className="bg-[#151B28] border border-emerald-400/30 rounded-3xl p-6 sm:p-8 text-center space-y-6">
            <div className="flex items-center justify-between text-xs text-slate-400 pb-3 border-b border-white/10">
              <span>وضع الورقة والقلم الخارجية · الجولة #{localRoundNum}</span>
              <span className="tabular-nums font-bold text-emerald-300 flex items-center gap-1">
                <Timer className="w-4 h-4" aria-hidden="true" />
                {paperElapsed} ثانية
              </span>
            </div>

            <div className="space-y-2">
              <p className="text-sm text-slate-300">الحرف العشوائي للجولة هو:</p>
              <div className="w-28 h-28 rounded-3xl bg-emerald-500/15 border-2 border-emerald-400 flex items-center justify-center mx-auto">
                <span className="font-display text-6xl font-extrabold text-emerald-300">
                  {localLetter}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              {selectedCategoryIds.map((id) => (
                <span
                  key={id}
                  className="px-3.5 py-2 rounded-xl bg-[#0D111A] border border-white/10 text-sm font-bold text-white"
                >
                  {getBusCategoryLabel(id)}
                </span>
              ))}
            </div>

            {!paperStopped ? (
              <button
                type="button"
                onClick={() => handlePaperPensUp()}
                className="w-full min-h-[64px] rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-2xl flex items-center justify-center gap-3 shadow-xl shadow-amber-500/20 transition-transform active:scale-[0.97]"
              >
                <Hand className="w-7 h-7" aria-hidden="true" />
                <span>رفعت الأقلام!</span>
              </button>
            ) : (
              <div className="space-y-5 text-right bg-[#0D111A] border border-amber-400/35 rounded-2xl p-4 sm:p-5">
                <div className="text-center space-y-1">
                  <h3 className="font-display text-xl font-extrabold text-amber-300">
                    ✋ رفعت الأقلام! راجعوا الورق وسجّلوا درجات الجولة
                  </h3>
                  {paperStoppedBy && (
                    <p className="text-xs text-slate-400">أول من أنهى: {paperStoppedBy}</p>
                  )}
                </div>

                <div className="space-y-2.5">
                  {players.map((p) => (
                    <div
                      key={p.id}
                      className="bg-[#151B28] border border-white/10 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2"
                    >
                      <span className="font-bold text-sm text-white truncate">{p.name}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setPaperRoundPoints((prev) => ({
                              ...prev,
                              [p.id]: Math.max(0, (prev[p.id] ?? 0) - 5),
                            }))
                          }
                          className="min-h-[36px] px-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-300"
                        >
                          -5
                        </button>
                        <span className="tabular-nums font-extrabold text-base text-emerald-400 min-w-[36px] text-center">
                          {paperRoundPoints[p.id] ?? 0}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setPaperRoundPoints((prev) => ({
                              ...prev,
                              [p.id]: (prev[p.id] ?? 0) + 5,
                            }))
                          }
                          className="min-h-[36px] px-2.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-xs font-bold text-emerald-300"
                        >
                          +5
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPaperRoundPoints((prev) => ({
                              ...prev,
                              [p.id]: (prev[p.id] ?? 0) + 10,
                            }))
                          }
                          className="min-h-[36px] px-2.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-xs font-bold text-amber-300"
                        >
                          +10
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handlePaperSaveRoundScores}
                  className="w-full min-h-[50px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-base"
                >
                  حفظ درجات الجولة وعرض الترتيب
                </button>
              </div>
            )}
          </section>
        ) : (
          /* LOCAL REVIEW & STANDINGS PHASE */
          <div className="space-y-5">
            {localResult && (
              <section className="bg-[#151B28] border border-white/10 rounded-3xl p-5 space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                    مراجعة جولة حرف ({localLetter})
                  </h2>
                  <span className="text-xs text-slate-400">اضغط على أي خلية لتعديل القبول</span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-right border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-white/15 text-slate-400">
                        <th className="py-2 px-2">اللاعب</th>
                        {selectedCategoryIds.map((catId) => (
                          <th key={catId} className="py-2 px-2 whitespace-nowrap">
                            {getBusCategoryLabel(catId)}
                          </th>
                        ))}
                        <th className="py-2 px-2 text-amber-300 whitespace-nowrap">الجولة</th>
                      </tr>
                    </thead>
                    <tbody>
                      {players.map((p) => (
                        <tr key={p.id} className="border-b border-white/10">
                          <td className="py-2.5 px-2 font-bold text-white whitespace-nowrap">{p.name}</td>
                          {selectedCategoryIds.map((catId) => {
                            const cell = localResult.cellsByPlayer[p.id]?.[catId];
                            const tone =
                              cell?.points === 10
                                ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                                : cell?.points === 5
                                ? 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                                : 'bg-rose-500/10 border-rose-400/25 text-rose-300';
                            return (
                              <td key={catId} className="py-2 px-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleToggleLocalOverride(p.id, catId)}
                                  className={`w-full min-h-[38px] px-2 py-1 rounded-lg border text-right flex items-center justify-between gap-1.5 ${tone}`}
                                >
                                  <span className="truncate max-w-[90px]">{cell?.rawText || '—'}</span>
                                  <span className="tabular-nums font-extrabold text-[11px]">
                                    +{cell?.points ?? 0}
                                  </span>
                                </button>
                              </td>
                            );
                          })}
                          <td className="py-2.5 px-2 tabular-nums font-extrabold text-amber-400">
                            {localResult.roundTotalsByPlayer[p.id] ?? 0}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            <section className="bg-[#151B28] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-3">
              <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-400" aria-hidden="true" />
                <span>الترتيب التراكمي ({localRoundNum} جولات)</span>
              </h3>
              <div className="space-y-2">
                {[...players]
                  .sort((a, b) => (localTotals[b.id] ?? 0) - (localTotals[a.id] ?? 0))
                  .map((p, idx) => (
                    <div
                      key={p.id}
                      className="bg-[#0D111A] border border-white/10 rounded-xl px-4 py-2.5 flex items-center justify-between text-sm"
                    >
                      <span className="font-bold text-white tabular-nums">
                        #{idx + 1} · {p.name}
                      </span>
                      <span className="tabular-nums font-extrabold text-cyan-300">
                        {localTotals[p.id] ?? 0} نقطة
                      </span>
                    </div>
                  ))}
              </div>
            </section>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => startLocalRound(true)}
                className="min-h-[52px] rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>جولة جديدة بحرف جديد</span>
              </button>
              <button
                type="button"
                onClick={() => setLocalPhase('setup')}
                className="min-h-[52px] rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-bold text-base"
              >
                تغيير وضع اللعب أو الخانات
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
