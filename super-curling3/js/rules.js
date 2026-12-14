/* Convertido a script clásico vanilla (sin módulos ES) para funcionar con file:// */
(function (SC16) {
'use strict';
/* ============================================================================
 * rules.js — Reglas de curling y lógica de partido/torneo (Subagente 3).
 * Determinista: sin azar, sin DOM, sin física, sin estilos, sin ciclos infinitos.
 * ==========================================================================*/

const { PHASES, FIELD, HOUSE_RADII, MAX_ENDS, TOTAL_STONES, TEAMS } = SC16;
const { cloneTeam } = SC16;

/** WeakSet interno: marca el end final ya contabilizado (sin añadir campos al estado).
 *  Evita el bug de usar end===maxEnds: tras el end 7, end ya vale 8. */
const endFinalContabilizado = new WeakSet();

/** ¿Piedra dentro del pasillo y no más allá de la línea de lanzamiento? */
function isStoneInPlay(x, y) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  const r = FIELD.stoneRadius;
  return x >= FIELD.laneLeft - r && x <= FIELD.laneRight + r &&
         y >= -r && y <= FIELD.throwLineY + r;
}

/** Distancia euclidiana al botón; NaN/Infinity → 1e9. */
function distanceToButton(x, y) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return 1e9;
  const dx = x - FIELD.houseX, dy = y - FIELD.houseY;
  const d = Math.sqrt(dx * dx + dy * dy);
  return Number.isFinite(d) ? d : 1e9;
}

/** Array nuevo de {id,team,dist} para piedras activas y en juego.
 *  Orden ascendente por distancia, desempate por id. */
function measureStones(state) {
  const pool = state?.stones || [];
  const list = [];
  for (let i = 0; i < pool.length; i++) {
    const s = pool[i];
    if (!s || !s.active || !isStoneInPlay(s.x, s.y)) continue;
    list.push({ id: s.id, team: s.team, dist: distanceToButton(s.x, s.y) });
  }
  list.sort((a, b) => a.dist - b.dist || a.id - b.id);
  return list;
}

/** Evalúa el end sin mutar el estado. Compacta in situ el array medido
 *  (dist ≤ 72 = HOUSE_RADII[último]) sin crear otro array. */
function evaluateEnd(state) {
  const stones = measureStones(state);              // ya ordenado, array nuevo
  const limite = HOUSE_RADII[HOUSE_RADII.length - 1]; // 72
  let n = 0;
  for (let i = 0; i < stones.length; i++) {
    if (stones[i].dist <= limite) stones[n++] = stones[i];
  }
  stones.length = n;                                 // compactar en el mismo array
  if (n === 0) return { winner: null, points: 0, distances: stones };
  const winner = stones[0].team;
  let points = 0;
  while (points < n && stones[points].team === winner) points++;
  return { winner, points, distances: stones };
}

/** Turno: stonesThrown par → rival del martillo; impar → martillo. Devuelve índice. */
function nextTurn(state) {
  state.turn = ((state.stonesThrown | 0) % 2 === 0) ? 1 - state.hammer : state.hammer;
  return state.turn;
}

/** Cierra el end: suma, lastEnd (top6), apagado de piedras, martillo, turno y fase. */
function applyEndResult(state, result) {
  const endJugado = state.end;
  const winner = result && (result.winner === 0 || result.winner === 1) ? result.winner : null;
  const points = result && Number.isFinite(result.points) ? Math.max(0, result.points | 0) : 0;
  if (winner !== null) state.teams[winner].score += points;

  const ds = result && Array.isArray(result.distances) ? result.distances : [];
  state.lastEnd = {
    winner,
    points,
    distances: ds.slice(0, 6).map(d => ({ id: d.id, team: d.team, dist: d.dist }))
  };

  const pool = state.stones || [];
  const n = Math.min(pool.length, TOTAL_STONES);
  for (let i = 0; i < n; i++) {
    const s = pool[i];
    s.active = false; s.moving = false;
    s.vx = 0; s.vy = 0; s.spin = 0;
  }

  if (winner !== null) state.hammer = 1 - winner; // en blanco se mantiene
  nextTurn(state);                                 // turno inicial del próximo end

  const maxEnds = Number.isFinite(state.maxEnds) ? state.maxEnds : MAX_ENDS;
  if (state.end >= maxEnds) endFinalContabilizado.add(state); // se resolvió el end 8
  state.end = Math.min(state.end + 1, maxEnds);

  state.stonesThrown = 0;
  state.sweeping = false;
  state.phase = PHASES.END_SCORE;
  state.message = winner === null
    ? `End ${endJugado}: blanco`
    : `End ${endJugado}: +${points} ${state.teams[winner].short}`;
  state.dirty = true;
  checkMatchOver(state);
  return state;
}

/** Victoria: primero a 5 puntos o tras el end 8. Idempotente. */
function checkMatchOver(state) {
  if (!state) return false;
  if (state.phase === PHASES.MATCH_OVER || state.phase === PHASES.TOURNAMENT_OVER) return true;
  const a = state.teams?.[0]?.score ?? 0;
  const b = state.teams?.[1]?.score ?? 0;
  if (a < 5 && b < 5 && !endFinalContabilizado.has(state)) return false;
  state.phase = PHASES.MATCH_OVER;
  state.dirty = true;
  if (a === b) {
    state.message = 'Empate';
  } else {
    state.message = `¡${state.teams[a > b ? 0 : 1].name} gana el partido!`;
  }
  return true;
}

/** Ganador 0|1|null, sólo si el partido/torneo terminó (empate → null). */
function getWinningTeamIndex(state) {
  if (!state || (state.phase !== PHASES.MATCH_OVER &&
                 state.phase !== PHASES.TOURNAMENT_OVER)) return null;
  const champ = state.wc?.champ;
  if (state.phase === PHASES.TOURNAMENT_OVER && champ != null) {
    if (state.teams?.[0]?.id === champ) return 0;
    if (state.teams?.[1]?.id === champ) return 1;
  }
  const a = state.teams?.[0]?.score ?? 0;
  const b = state.teams?.[1]?.score ?? 0;
  if (a === b) return null;
  return a > b ? 0 : 1;
}

/** Llave de 8 partidos fijos: [0,1] … [14,15]. */
function initBracket(wc) {
  wc.bracket = [];
  for (let i = 0; i < 16; i += 2) wc.bracket.push([i, i + 1]);
  wc.winners = [];
  wc.round = 0;
  wc.champ = null;
  return wc.bracket;
}

/** Par del jugador en la ronda actual, o null si campeón/eliminado. */
function currentMatchup(wc) {
  if (!wc || wc.champ != null || !Array.isArray(wc.bracket)) return null;
  const p = wc.playerTeam;
  for (let i = 0; i < wc.bracket.length; i++) {
    const par = wc.bracket[i];
    if (Array.isArray(par) && (par[0] === p || par[1] === p)) {
      return { a: par[0], b: par[1], round: wc.round | 0 };
    }
  }
  return null;
}

/** Reinicia marcador/end/turnos y el pool para el siguiente partido. */
function resetMatch(state) {
  state.end = 1;
  state.maxEnds = MAX_ENDS;
  state.stonesThrown = 0;
  state.hammer = 1;
  state.lastEnd = null;
  state.aim = { angle: 0, power: 0.6, spin: 0 };
  state.sweeping = false;
  const pool = state.stones || [];
  const n = Math.min(pool.length, TOTAL_STONES);
  for (let i = 0; i < n; i++) {
    const s = pool[i];
    s.x = 0; s.y = 0; s.vx = 0; s.vy = 0; s.spin = 0;
    s.active = false; s.moving = false;
  }
  nextTurn(state);
}

/** Avanza la llave: registra ganadores de la ronda, arma la siguiente y
 *  prepara state.teams (team0 = jugador). Idempotente si ya hay campeón. */
function advanceTournament(state, winnerTeamIndex) {
  if (!state) return state;
  let wc = state.wc;
  if (!wc) {
    wc = { round: 0, bracket: [], winners: [],
           playerTeam: state.teams?.[0]?.id ?? 0, champ: null };
    state.wc = wc;
  }
  if (wc.champ != null) {                          // idempotente
    state.phase = PHASES.TOURNAMENT_OVER;
    return state;
  }
  if (!Array.isArray(wc.bracket) || wc.bracket.length === 0) initBracket(wc);

  const playerId = wc.playerTeam ?? state.teams?.[0]?.id ?? 0;
  const mu = currentMatchup(wc);
  if (!mu) {                                       // campeón/eliminado: nada que jugar
    state.phase = PHASES.TOURNAMENT_OVER;
    state.message = `${TEAMS[playerId]?.name ?? 'Tu equipo'} no participa en esta ronda`;
    state.dirty = true;
    return state;
  }
  const a = mu.a, b = mu.b;

  // 0|1 = índice de equipo (0 = jugador, 1 = rival); 2..15 = id de selección.
  // Si el id no coincide con el par, cae al id menor (determinista).
  let ganadorJugador;
  if (winnerTeamIndex === 0) ganadorJugador = playerId;
  else if (winnerTeamIndex === 1) ganadorJugador = (a === playerId ? b : a);
  else if (winnerTeamIndex === a || winnerTeamIndex === b) ganadorJugador = winnerTeamIndex;
  else ganadorJugador = Math.min(a, b);
  if (!Number.isFinite(ganadorJugador)) ganadorJugador = Math.min(a, b);

  // Partidos ajenos: gana siempre el id menor.
  const ganadoresRonda = [];
  for (let i = 0; i < wc.bracket.length; i++) {
    const par = wc.bracket[i];
    if (!Array.isArray(par) || par.length < 2) continue;
    const delJugador = par[0] === playerId || par[1] === playerId;
    ganadoresRonda.push(delJugador ? ganadorJugador : Math.min(par[0], par[1]));
  }
  wc.winners = ganadoresRonda.slice();

  const siguiente = [];
  for (let i = 0; i + 1 < ganadoresRonda.length; i += 2) {
    siguiente.push([ganadoresRonda[i], ganadoresRonda[i + 1]]);
  }
  wc.bracket = siguiente;
  wc.round = (wc.round | 0) + 1;

  const jugadorVivo = ganadoresRonda.indexOf(playerId) !== -1;
  const esFinal = ganadoresRonda.length === 1;
  if (esFinal) wc.champ = ganadoresRonda[0];

  if (jugadorVivo && !esFinal) {
    const par = siguiente.find(p => p[0] === playerId || p[1] === playerId);
    const rival = par ? (par[0] === playerId ? par[1] : par[0]) : (playerId === 0 ? 1 : 0);
    state.teams[0] = cloneTeam(TEAMS[playerId] || TEAMS[0]);
    state.teams[1] = cloneTeam(TEAMS[rival] || TEAMS[1]);
    state.teams[0].isHuman = true;
    state.teams[1].isHuman = false;
    resetMatch(state);                             // marcador/end/turnos a cero
    state.phase = PHASES.AIM;
    state.message = `Ronda ${wc.round}: ${state.teams[0].short} vs ${state.teams[1].short}`;
  } else {
    state.phase = PHASES.TOURNAMENT_OVER;
    if (esFinal) {
      const nom = TEAMS[wc.champ]?.name ?? wc.champ;
      state.message = jugadorVivo ? `¡Campeón ${nom}!` : `Campeón ${nom}`;
    } else {
      state.message = `${TEAMS[playerId]?.name ?? 'Tu equipo'} quedó eliminado`;
    }
  }
  state.dirty = true;
  return state;
}

  SC16.isStoneInPlay = isStoneInPlay;
  SC16.distanceToButton = distanceToButton;
  SC16.measureStones = measureStones;
  SC16.evaluateEnd = evaluateEnd;
  SC16.nextTurn = nextTurn;
  SC16.applyEndResult = applyEndResult;
  SC16.checkMatchOver = checkMatchOver;
  SC16.getWinningTeamIndex = getWinningTeamIndex;
  SC16.initBracket = initBracket;
  SC16.currentMatchup = currentMatchup;
  SC16.advanceTournament = advanceTournament;
  SC16.rules = { isStoneInPlay, distanceToButton, measureStones, evaluateEnd, nextTurn, applyEndResult, checkMatchOver, getWinningTeamIndex, initBracket, currentMatchup, advanceTournament };
})(window.SC16 || (window.SC16 = {}));
