'use strict';

const { RoomError } = require('./rooms');
const { parsePrefs, selectDishes, publicDish } = require('./dishes');
const { sanitizeName, sanitizeText, normalizeRoomCode, parseCoords, clamp, createRateLimiter } = require('./utils');

/**
 * Protocolo (todos los eventos cliente→servidor usan acknowledgement: `{ ok, ...}` o `{ ok:false, error, message }`):
 *   room:create  { name, prefs, location?: {lat,lng,label}, radiusKm }   → { code, playerId, token }
 *   room:location { location: {lat,lng,label}, radiusKm }
 *   room:join    { code, name }                                            → { code, playerId, token }
 *   room:resume  { code, playerId, token }                                 → { code }
 *   room:leave   {}
 *   game:start   {}
 *   swipe        { itemId, liked }                                         → { roundDone }
 *   swipe:undo   {}
 *   tournament:start | results:more | results:random {}
 *   duel:vote    { side: 'a' | 'b' }                                       → { resolved }
 *   results:pick { itemId }
 * Servidor→cliente: `room:state` (estado personalizado), `room:event` (avisos), `session:replaced`.
 */
function registerSockets(io, { rooms, config, logger = console }) {
  const graceTimers = new Map();

  function broadcast(room) {
    for (const p of room.players.values()) {
      if (p.socketId) io.to(p.socketId).emit('room:state', room.stateFor(p.id));
    }
    scheduleReveal(room);
  }

  /** Cuando un duelo se resuelve, se enseña el resultado unos segundos y se pasa al siguiente. */
  function scheduleReveal(room) {
    if (room.phase !== 'tournament' || !room.tournament.revealing || room.revealTimer) return;
    room.revealTimer = setTimeout(() => {
      room.revealTimer = null;
      if (rooms.get(room.code) === room && room.advanceTournament()) broadcast(room);
    }, config.revealMs ?? 2600);
    room.revealTimer.unref?.();
  }

  function notify(room, event, exceptPlayerId) {
    for (const p of room.players.values()) {
      if (p.socketId && p.id !== exceptPlayerId) io.to(p.socketId).emit('room:event', event);
    }
  }

  function scheduleCountdown(room) {
    clearTimeout(room.countdownTimer);
    room.countdownTimer = setTimeout(() => {
      if (rooms.get(room.code) === room && room.beginSwiping()) broadcast(room);
    }, Math.max(0, room.countdownEndsAt - Date.now()));
  }

  function removePlayer(room, playerId, reason) {
    const player = room.players.get(playerId);
    if (!player) return;
    clearTimeout(graceTimers.get(playerId));
    clearTimeout(player.offlineTimer);
    graceTimers.delete(playerId);
    const wasHost = room.hostId === playerId;
    room.removePlayer(playerId);
    if (room.isEmpty) {
      rooms.delete(room.code);
      logger.info(`[room ${room.code}] eliminada (vacía)`);
      return;
    }
    notify(room, { type: reason === 'left' ? 'player:left' : 'player:timeout', name: player.name });
    if (wasHost && room.hostId) {
      notify(room, { type: 'host:changed', name: room.players.get(room.hostId).name });
    }
    broadcast(room);
  }

  io.on('connection', (socket) => {
    const allow = createRateLimiter({ capacity: 25, refillPerSec: 10 });
    /** @type {{ code: string, playerId: string } | null} */
    let session = null;

    const current = () => {
      if (!session) throw new RoomError('NO_SESSION', 'No estás en ninguna sala');
      const room = rooms.get(session.code);
      const player = room && room.players.get(session.playerId);
      if (!room || !player) {
        session = null;
        throw new RoomError('SESSION_EXPIRED', 'La sala ya no existe');
      }
      return { room, player };
    };

    function attach(room, player) {
      if (session && (session.code !== room.code || session.playerId !== player.id)) detach('left');
      clearTimeout(graceTimers.get(player.id));
      graceTimers.delete(player.id);
      // Si el jugador tenía otra pestaña abierta, esa deja de controlarle.
      if (player.socketId && player.socketId !== socket.id) {
        const old = io.sockets.sockets.get(player.socketId);
        if (old) {
          old.emit('session:replaced');
          old.leave(room.code);
        }
      }
      // Sólo avisamos de que "ha vuelto" si antes avisamos de que se fue (recargas rápidas = silencio).
      clearTimeout(player.offlineTimer);
      const wasDisconnected = Boolean(player.offlineNotified);
      player.offlineNotified = false;
      player.socketId = socket.id;
      player.connected = true;
      socket.join(room.code);
      session = { code: room.code, playerId: player.id };
      return wasDisconnected;
    }

    function detach(reason) {
      if (!session) return;
      const room = rooms.get(session.code);
      const playerId = session.playerId;
      socket.leave(session.code);
      session = null;
      if (room) removePlayer(room, playerId, reason);
    }

    const on = (event, handler) => {
      socket.on(event, async (payload, ack) => {
        const reply = typeof ack === 'function' ? ack : () => {};
        if (!allow()) return reply({ ok: false, error: 'RATE_LIMIT', message: 'Vas demasiado rápido, espera un momento' });
        try {
          const data = payload && typeof payload === 'object' ? payload : {};
          const result = await handler(data);
          reply({ ok: true, ...(result || {}) });
        } catch (err) {
          if (err instanceof RoomError) {
            reply({ ok: false, error: err.code, message: err.message });
          } else {
            logger.error(`[socket] error en ${event}:`, err);
            reply({ ok: false, error: 'INTERNAL', message: 'Algo ha fallado en el servidor. Inténtalo de nuevo.' });
          }
        }
      });
    };

    on('room:create', async ({ name, prefs, location, radiusKm }) => {
      const cleanName = sanitizeName(name);
      if (!cleanName) throw new RoomError('INVALID_NAME', 'Escribe tu nombre');
      const cleanPrefs = parsePrefs(prefs);
      const { dishes, notice } = selectDishes(cleanPrefs);
      if (dishes.length < 2) {
        throw new RoomError('TOO_STRICT', 'Con esa combinación de dieta casi no quedan platos. Quita alguna restricción.');
      }
      const coords = location && parseCoords(location.lat, location.lng);
      const room = rooms.create({
        settings: {
          prefs: cleanPrefs,
          origin: coords || null,
          label: coords ? sanitizeText(location.label, 80) || 'Tu ubicación' : null,
          radiusKm: clamp(Number(radiusKm) || 2, 0.5, 10),
        },
        items: dishes.map(publicDish),
        source: 'dishes',
        notice,
      });
      const player = room.addPlayer(cleanName);
      attach(room, player);
      logger.info(`[room ${room.code}] creada · ${dishes.length} platos`);
      broadcast(room);
      return { code: room.code, playerId: player.id, token: player.token };
    });

    // Cualquiera de la sala puede fijar (o cambiar) la zona para buscar restaurantes.
    on('room:location', async ({ location, radiusKm }) => {
      const { room } = current();
      const coords = location && parseCoords(location.lat, location.lng);
      if (!coords) throw new RoomError('BAD_LOCATION', 'Ubicación no válida');
      room.settings.origin = coords;
      room.settings.label = sanitizeText(location.label, 80) || 'Tu ubicación';
      room.settings.radiusKm = clamp(Number(radiusKm) || room.settings.radiusKm || 2, 0.5, 10);
      room.touch();
      broadcast(room);
    });

    on('room:join', async ({ code, name }) => {
      const cleanCode = normalizeRoomCode(code);
      const room = cleanCode && rooms.get(cleanCode);
      if (!room) throw new RoomError('NOT_FOUND', 'No existe ninguna sala con ese código');
      const cleanName = sanitizeName(name);
      if (!cleanName) throw new RoomError('INVALID_NAME', 'Escribe tu nombre');
      const player = room.addPlayer(cleanName);
      attach(room, player);
      notify(room, { type: 'player:joined', name: player.name }, player.id);
      broadcast(room);
      return { code: room.code, playerId: player.id, token: player.token };
    });

    on('room:resume', async ({ code, playerId, token }) => {
      const cleanCode = normalizeRoomCode(code);
      const room = cleanCode && rooms.get(cleanCode);
      const player = room && room.authenticate(playerId, token);
      if (!player) throw new RoomError('SESSION_EXPIRED', 'Esa sesión ya no existe');
      const wasDisconnected = attach(room, player);
      if (wasDisconnected) notify(room, { type: 'player:back', name: player.name }, player.id);
      broadcast(room);
      return { code: room.code };
    });

    on('room:leave', async () => {
      detach('left');
    });

    on('game:start', async () => {
      const { room, player } = current();
      room.start(player.id, config.countdownMs);
      scheduleCountdown(room);
      broadcast(room);
    });

    on('swipe', async ({ itemId, liked }) => {
      const { room, player } = current();
      if (typeof itemId !== 'string') throw new RoomError('BAD_REQUEST', 'Petición no válida');
      const { roundDone } = room.swipe(player.id, itemId, liked === true);
      broadcast(room);
      return { roundDone };
    });

    on('swipe:undo', async () => {
      const { room, player } = current();
      room.undo(player.id);
      broadcast(room);
    });

    on('tournament:start', async () => {
      const { room, player } = current();
      room.startTournament(player.id);
      broadcast(room);
    });

    on('duel:vote', async ({ side }) => {
      const { room, player } = current();
      const { resolved } = room.duelVote(player.id, side);
      broadcast(room);
      return { resolved };
    });

    on('results:more', async () => {
      const { room, player } = current();
      room.moreOptions(player.id);
      broadcast(room);
    });

    on('results:random', async () => {
      const { room, player } = current();
      room.randomWinner(player.id);
      broadcast(room);
    });

    on('results:pick', async ({ itemId }) => {
      const { room, player } = current();
      room.pickWinner(player.id, String(itemId));
      broadcast(room);
    });

    socket.on('disconnect', () => {
      if (!session) return;
      const room = rooms.get(session.code);
      const player = room && room.players.get(session.playerId);
      if (!player || player.socketId !== socket.id) return;
      player.connected = false;
      player.socketId = null;
      room.touch();
      player.offlineTimer = setTimeout(() => {
        if (player.connected || !room.players.has(player.id)) return;
        player.offlineNotified = true;
        notify(room, { type: 'player:offline', name: player.name });
      }, 4000);
      player.offlineTimer.unref?.();
      broadcast(room);
      // Que la sala no se quede bloqueada esperando a un anfitrión desconectado,
      // pero dándole unos segundos por si sólo ha recargado la página.
      if (room.hostId === player.id) {
        clearTimeout(room.hostHandoffTimer);
        room.hostHandoffTimer = setTimeout(() => {
          if (room.hostId !== player.id || player.connected || !room.players.has(player.id)) return;
          const next = [...room.players.values()].find((p) => p.connected);
          if (!next) return;
          room.hostId = next.id;
          notify(room, { type: 'host:changed', name: next.name });
          broadcast(room);
        }, config.hostHandoffMs ?? 10_000);
        room.hostHandoffTimer.unref?.();
      }
      // Margen para recargas o cortes de red; después se le saca de la sala.
      graceTimers.set(
        player.id,
        setTimeout(() => removePlayer(room, player.id, 'timeout'), config.reconnectGraceMs).unref(),
      );
    });
  });
}

module.exports = { registerSockets };
