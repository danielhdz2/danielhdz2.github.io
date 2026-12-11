/* Convertido a script clásico vanilla (sin módulos ES) para funcionar con file:// */
(function (SC16) {
'use strict';
/* ============================================================================
 * state.js — FORMA CANÓNICA DEL ESTADO (Agente Principal). NO modificar.
 * ==========================================================================*/

const { MODES, PHASES, TEAMS, TOTAL_STONES, MAX_ENDS } = SC16;

/** Piedra del pool: { id, team, x, y, vx, vy, spin, active, moving } */
function makeStone(id) {
  return { id, team: 0, x: 0, y: 0, vx: 0, vy: 0, spin: 0, active: false, moving: false };
}

/** Pool fijo de piedras: cero asignaciones en el bucle caliente. */
function createStonePool() {
  const pool = new Array(TOTAL_STONES);
  for (let i = 0; i < TOTAL_STONES; i++) pool[i] = makeStone(i);
  return pool;
}

function createInitialState() {
  return {
    v: 1,
    mode: null,
    phase: PHASES.MENU,
    end: 1,
    maxEnds: MAX_ENDS,
    stonesThrown: 0,
    hammer: 0,
    turn: 0,
    teams: [cloneTeam(TEAMS[0]), cloneTeam(TEAMS[1])],
    aiProfile: 'normal',
    wc: null,
    stones: createStonePool(),
    lastEnd: null,
    message: '',
    aim: { angle: 0, power: 0.6, spin: 0 },
    sweeping: false,
    dirty: true
  };
}

function cloneTeam(team) {
  return { id: team.id, name: team.name, short: team.short, c1: team.c1, c2: team.c2, score: 0, isHuman: true };
}

function createMatchState(mode, opts = {}) {
  const s = createInitialState();
  s.mode = mode;
  s.phase = PHASES.AIM;
  s.aiProfile = opts.aiProfile || 'normal';

  s.teams[0] = cloneTeam(TEAMS[opts.teamA ?? 0]);
  s.teams[1] = cloneTeam(TEAMS[opts.teamB ?? 1]);

  if (mode === MODES.FRIENDLY) {
    s.teams[0].isHuman = true;
    s.teams[1].isHuman = false;
  } else if (mode === MODES.LOCAL) {
    s.teams[0].isHuman = true;
    s.teams[1].isHuman = true;
  } else if (mode === MODES.WORLDCUP) {
    const human = opts.playerTeam ?? 0;
    s.teams[0] = cloneTeam(TEAMS[human]);
    s.teams[0].isHuman = true;
    s.teams[1] = cloneTeam(TEAMS[opts.teamB ?? 1]);
    s.teams[1].isHuman = false;
    s.wc = { round: 0, bracket: [], winners: [], playerTeam: human, champ: null };
  }

  s.hammer = 1;
  s.turn = 0;
  return s;
}

/** Resumen esencial para el código de 5 dígitos. Siempre enteros finitos. */
function essentialSummary(state) {
  const clamp3 = (n) => {
    n = Number(n);
    return Number.isFinite(n) ? Math.max(0, Math.min(7, n | 0)) : 0;
  };
  const modeCode = state.mode === MODES.FRIENDLY ? 0
    : state.mode === MODES.LOCAL ? 1
    : state.mode === MODES.WORLDCUP ? 2 : 3;
  return {
    mode: modeCode,
    scoreA: clamp3(state.teams?.[0]?.score),
    scoreB: clamp3(state.teams?.[1]?.score),
    endMinus1: Number.isFinite(state.end) ? Math.max(0, Math.min(7, (state.end | 0) - 1)) : 0,
    hammer: state.hammer === 1 ? 1 : 0,
    wcPhase: state.wc ? 1 : 0
  };
}

  SC16.makeStone = makeStone;
  SC16.createStonePool = createStonePool;
  SC16.createInitialState = createInitialState;
  SC16.cloneTeam = cloneTeam;
  SC16.createMatchState = createMatchState;
  SC16.essentialSummary = essentialSummary;
})(window.SC16 || (window.SC16 = {}));
