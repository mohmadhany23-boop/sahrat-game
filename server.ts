import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';
import {
  type BusClientMessage,
  type BusRoomPlayer,
  type BusRoomPublicState,
  type BusRoundScoreResult,
  type BusServerMessage,
  INITIAL_BUS_CATEGORIES,
  pickBusLetter,
  scoreBusRound,
} from './src/engine/busEngine.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface InternalPlayer extends BusRoomPlayer {
  ws: WebSocket | null;
}

interface InternalRoom {
  roomCode: string;
  hostId: string;
  phase: 'lobby' | 'playing' | 'review';
  categoryIds: string[];
  roundNumber: number;
  currentLetter: string;
  usedLetters: string[];
  stoppedByPlayerId: string | null;
  stoppedByPlayerName: string | null;
  players: Map<string, InternalPlayer>;
  answersByPlayerId: Record<string, Record<string, string>>;
  overrides: Record<string, boolean>;
  roundResult: BusRoundScoreResult | null;
  stopGraceTimer: ReturnType<typeof setTimeout> | null;
  lastActivityAt: number;
}

const rooms = new Map<string, InternalRoom>();

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 50; attempt++) {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    if (!rooms.has(code)) return code;
  }
  return String(Math.floor(10000 + Math.random() * 89999));
}

function makePlayerId(): string {
  return `bp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function serializeRoom(room: InternalRoom): BusRoomPublicState {
  const players: BusRoomPlayer[] = Array.from(room.players.values()).map((p) => ({
    id: p.id,
    name: p.name,
    isHost: p.isHost,
    connected: p.connected,
    totalScore: p.totalScore,
    hasSubmitted: p.hasSubmitted,
  }));

  return {
    roomCode: room.roomCode,
    phase: room.phase,
    hostId: room.hostId,
    categoryIds: room.categoryIds,
    roundNumber: room.roundNumber,
    currentLetter: room.currentLetter,
    stoppedByPlayerId: room.stoppedByPlayerId,
    stoppedByPlayerName: room.stoppedByPlayerName,
    players,
    roundResult: room.roundResult,
    overrides: room.overrides,
  };
}

function sendMsg(ws: WebSocket | null, payload: BusServerMessage): void {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify(payload));
}

function broadcastRoom(room: InternalRoom, payload?: BusServerMessage): void {
  const msg: BusServerMessage = payload ?? {
    type: 'room_state',
    state: serializeRoom(room),
  };
  for (const player of room.players.values()) {
    sendMsg(player.ws, msg);
  }
}

function finalizeCollectingToReview(room: InternalRoom): void {
  if (room.stopGraceTimer) {
    clearTimeout(room.stopGraceTimer);
    room.stopGraceTimer = null;
  }
  if (room.phase !== 'playing') return;

  // Ensure every room player has an entry map
  const submissions: Record<string, Record<string, string>> = {};
  for (const pid of room.players.keys()) {
    submissions[pid] = room.answersByPlayerId[pid] ?? {};
  }

  room.roundResult = scoreBusRound(
    submissions,
    room.categoryIds,
    room.currentLetter,
    room.overrides
  );
  room.phase = 'review';
  room.lastActivityAt = Date.now();
  broadcastRoom(room);
}

function startNewRound(room: InternalRoom): void {
  if (room.stopGraceTimer) {
    clearTimeout(room.stopGraceTimer);
    room.stopGraceTimer = null;
  }
  const nextLetter = pickBusLetter(room.usedLetters);
  room.usedLetters = [...room.usedLetters.slice(-24), nextLetter];
  room.currentLetter = nextLetter;
  room.roundNumber += 1;
  room.phase = 'playing';
  room.stoppedByPlayerId = null;
  room.stoppedByPlayerName = null;
  room.answersByPlayerId = {};
  room.overrides = {};
  room.roundResult = null;
  for (const p of room.players.values()) {
    p.hasSubmitted = false;
    room.answersByPlayerId[p.id] = {};
  }
  room.lastActivityAt = Date.now();
  broadcastRoom(room);
}

// Cleanup inactive rooms every 15 minutes
setInterval(() => {
  const cutoff = Date.now() - 2 * 60 * 60 * 1000;
  for (const [code, room] of rooms.entries()) {
    const anyConnected = Array.from(room.players.values()).some((p) => p.connected);
    if (!anyConnected && room.lastActivityAt < cutoff) {
      if (room.stopGraceTimer) clearTimeout(room.stopGraceTimer);
      rooms.delete(code);
    }
  }
}, 15 * 60 * 1000);

async function bootstrap() {
  const app = express();
  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const reqPath = (request.url ?? '').split('?')[0];
    if (reqPath === '/ws/bus') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', (ws) => {
    let joinedRoomCode: string | null = null;
    let joinedPlayerId: string | null = null;

    ws.on('message', (raw) => {
      let msg: BusClientMessage;
      try {
        msg = JSON.parse(raw.toString()) as BusClientMessage;
      } catch {
        sendMsg(ws, { type: 'error', message: 'رسالة غير صالحة.' });
        return;
      }

      if (msg.type === 'ping') {
        sendMsg(ws, { type: 'pong' });
        return;
      }

      if (msg.type === 'create_room') {
        const cleanName = msg.playerName.trim().slice(0, 20) || 'المضيف';
        const roomCode = generateRoomCode();
        const hostId = makePlayerId();
        const categories =
          Array.isArray(msg.categoryIds) && msg.categoryIds.length >= 3
            ? msg.categoryIds
            : INITIAL_BUS_CATEGORIES;

        const hostPlayer: InternalPlayer = {
          id: hostId,
          name: cleanName,
          isHost: true,
          connected: true,
          totalScore: 0,
          hasSubmitted: false,
          ws,
        };

        const room: InternalRoom = {
          roomCode,
          hostId,
          phase: 'lobby',
          categoryIds: categories,
          roundNumber: 0,
          currentLetter: 'أ',
          usedLetters: [],
          stoppedByPlayerId: null,
          stoppedByPlayerName: null,
          players: new Map([[hostId, hostPlayer]]),
          answersByPlayerId: {},
          overrides: {},
          roundResult: null,
          stopGraceTimer: null,
          lastActivityAt: Date.now(),
        };
        rooms.set(roomCode, room);
        joinedRoomCode = roomCode;
        joinedPlayerId = hostId;

        sendMsg(ws, {
          type: 'joined',
          playerId: hostId,
          roomCode,
          state: serializeRoom(room),
        });
        return;
      }

      if (msg.type === 'join_room') {
        const code = msg.roomCode.trim();
        const room = rooms.get(code);
        if (!room) {
          sendMsg(ws, {
            type: 'error',
            message: 'كود الغرفة غير صحيح أو الغرفة انتهت.',
          });
          return;
        }

        const cleanName = msg.playerName.trim().slice(0, 20) || 'لاعب';

        if (msg.reconnectPlayerId && room.players.has(msg.reconnectPlayerId)) {
          const existing = room.players.get(msg.reconnectPlayerId)!;
          existing.ws = ws;
          existing.connected = true;
          existing.name = cleanName;
          joinedRoomCode = code;
          joinedPlayerId = existing.id;
          room.lastActivityAt = Date.now();
          sendMsg(ws, {
            type: 'joined',
            playerId: existing.id,
            roomCode: code,
            state: serializeRoom(room),
          });
          broadcastRoom(room);
          return;
        }

        if (room.players.size >= 15) {
          sendMsg(ws, {
            type: 'error',
            message: 'الغرفة وصلت للحد الأقصى (15 لاعب).',
          });
          return;
        }

        const pid = makePlayerId();
        const player: InternalPlayer = {
          id: pid,
          name: cleanName,
          isHost: false,
          connected: true,
          totalScore: 0,
          hasSubmitted: false,
          ws,
        };
        room.players.set(pid, player);
        room.answersByPlayerId[pid] = {};
        room.lastActivityAt = Date.now();

        joinedRoomCode = code;
        joinedPlayerId = pid;

        sendMsg(ws, {
          type: 'joined',
          playerId: pid,
          roomCode: code,
          state: serializeRoom(room),
        });
        broadcastRoom(room);
        return;
      }

      if (!joinedRoomCode || !joinedPlayerId) {
        sendMsg(ws, { type: 'error', message: 'لازم تنضم لغرفة الأول.' });
        return;
      }

      const room = rooms.get(joinedRoomCode);
      const actor = room?.players.get(joinedPlayerId);
      if (!room || !actor) {
        sendMsg(ws, { type: 'error', message: 'الغرفة غير موجودة.' });
        return;
      }

      room.lastActivityAt = Date.now();

      if (msg.type === 'update_categories') {
        if (!actor.isHost || room.phase !== 'lobby') return;
        if (Array.isArray(msg.categoryIds) && msg.categoryIds.length >= 2) {
          room.categoryIds = msg.categoryIds;
          broadcastRoom(room);
        }
        return;
      }

      if (msg.type === 'start_round') {
        if (!actor.isHost) return;
        startNewRound(room);
        return;
      }

      if (msg.type === 'sync_draft') {
        if (room.phase !== 'playing') return;
        room.answersByPlayerId[actor.id] = msg.answers ?? {};
        return;
      }

      if (msg.type === 'stop_round') {
        if (room.phase !== 'playing' || room.stoppedByPlayerId) return;
        room.answersByPlayerId[actor.id] = msg.answers ?? {};
        actor.hasSubmitted = true;
        room.stoppedByPlayerId = actor.id;
        room.stoppedByPlayerName = actor.name;

        broadcastRoom(room, {
          type: 'round_stopped',
          stoppedByPlayerId: actor.id,
          stoppedByPlayerName: actor.name,
        });
        broadcastRoom(room);

        const connectedPlayers = Array.from(room.players.values()).filter((p) => p.connected);
        if (connectedPlayers.every((p) => p.hasSubmitted)) {
          finalizeCollectingToReview(room);
        } else {
          room.stopGraceTimer = setTimeout(() => {
            finalizeCollectingToReview(room);
          }, 900);
        }
        return;
      }

      if (msg.type === 'submit_answers') {
        if (room.phase !== 'playing') return;
        room.answersByPlayerId[actor.id] = msg.answers ?? {};
        actor.hasSubmitted = true;
        const connectedPlayers = Array.from(room.players.values()).filter((p) => p.connected);
        if (room.stoppedByPlayerId && connectedPlayers.every((p) => p.hasSubmitted)) {
          finalizeCollectingToReview(room);
        } else {
          broadcastRoom(room);
        }
        return;
      }

      if (msg.type === 'toggle_override') {
        if (!actor.isHost || room.phase !== 'review' || !room.roundResult) return;
        const cell = room.roundResult.cellsByPlayer[msg.targetPlayerId]?.[msg.categoryId];
        if (!cell) return;
        const key = `${msg.targetPlayerId}::${msg.categoryId}`;
        room.overrides[key] = !cell.valid;

        const submissions: Record<string, Record<string, string>> = {};
        for (const pid of room.players.keys()) {
          submissions[pid] = room.answersByPlayerId[pid] ?? {};
        }
        room.roundResult = scoreBusRound(
          submissions,
          room.categoryIds,
          room.currentLetter,
          room.overrides
        );
        broadcastRoom(room);
        return;
      }

      if (msg.type === 'finish_review') {
        if (!actor.isHost || room.phase !== 'review' || !room.roundResult) return;
        for (const [pid, pts] of Object.entries(room.roundResult.roundTotalsByPlayer)) {
          const p = room.players.get(pid);
          if (p) p.totalScore += pts;
        }
        if (msg.startNextRound) {
          startNewRound(room);
        } else {
          room.phase = 'lobby';
          room.roundResult = null;
          room.stoppedByPlayerId = null;
          room.stoppedByPlayerName = null;
          broadcastRoom(room);
        }
      }
    });

    ws.on('close', () => {
      if (!joinedRoomCode || !joinedPlayerId) return;
      const room = rooms.get(joinedRoomCode);
      if (!room) return;
      const player = room.players.get(joinedPlayerId);
      if (player) {
        player.connected = false;
        player.ws = null;
        broadcastRoom(room);
      }
    });
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeBusRooms: rooms.size });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT ?? 3000);
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`SAHRAT server listening on http://0.0.0.0:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start SAHRAT server:', err);
  process.exit(1);
});
