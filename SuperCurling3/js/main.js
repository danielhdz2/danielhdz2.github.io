/* ============================================================================
 * main.js — Bootstrap, bucle principal e integración (Agente Principal)
 * Un único requestAnimationFrame; dt acotado; DOM solo cuando state.dirty.
 * ==========================================================================*/

import { MODES, PHASES, TEAMS, TOTAL_STONES } from './config.js';
import { createInitialState, createMatchState, cloneTeam } from './state.js';
import * as ui from './ui.js';
import * as storage from './storage.js';
import * as rules from './rules.js';
import * as physics from './physics.js';
import * as audio from './audio.js';
import { computeAIShot, aiTeamIndex, aiShouldSweep } from './ai.js';

let state = createInitialState();
let api = null;
let ctx = null;
let lastTime = 0;
let aiTimer = 0;
let endTimer = 0;
let muted = false;

/* ---------------------------------------------------------------- helpers */

function cpuExists() {
  return aiTeamIndex(state) !== -1;
}

function markDirty() {
  state.dirty = true;
}

function resetAim() {
  state.aim.angle = 0;
  state.aim.power = 0.6;
  state.aim.spin = 0;
  aiTimer = 0;
  markDirty();
}

/** Coloca la selección del jugador en el primer partido de la llave. */
function ensurePlayerFirstMatch(wc) {
  if (!wc || !Array.isArray(wc.bracket) || wc.bracket.length === 0) return;
  const p = wc.playerTeam;
  if (wc.bracket[0].indexOf(p) !== -1) return;
  for (let i = 1; i < wc.bracket.length; i++) {
    if (wc.bracket[i].indexOf(p) !== -1) {
      const tmp = wc.bracket[0];
      wc.bracket[0] = wc.bracket[i];
      wc.bracket[i] = tmp;
      return;
    }
  }
}

/** Sincroniza state.teams con el cruce actual de la Copa Mundial. */
function setupCurrentMatchup() {
  if (!state.wc) return false;
  const m = rules.currentMatchup(state.wc);
  if (!m) return false;
  const p = state.wc.playerTeam;
  const humanId = m.a === p ? m.a : m.b === p ? m.b : m.a;
  const cpuId = humanId === m.a ? m.b : m.a;
  state.teams[0] = cloneTeam(TEAMS[humanId]);
  state.teams[0].isHuman = true;
  state.teams[1] = cloneTeam(TEAMS[cpuId]);
  state.teams[1].isHuman = false;
  markDirty();
  return true;
}

function startWorldCup(teamId, aiProfile) {
  const id = Number.isInteger(teamId) ? teamId : 0;
  state = createMatchState(MODES.WORLDCUP, { teamId: id, aiProfile, playerTeam: id });
  rules.initBracket(state.wc);
  ensurePlayerFirstMatch(state.wc);
  setupCurrentMatchup();
  resetAim();
  physics.resetFX();
  ui.hideModal();
  ui.showMessage(`Copa Mundial: ${state.teams[0].name} arranca en octavos`, 'ok');
}

function startMatch(mode, aiProfile, teamId) {
  const chosen = Number.isInteger(teamId) ? teamId : 0;
  const rival = chosen === 0 ? 1 : 0; // México es el rival por defecto
  state = createMatchState(mode, { aiProfile, teamA: chosen, teamB: rival });
  resetAim();
  physics.resetFX();
  ui.hideModal();
  const label = mode === MODES.FRIENDLY ? 'Amistoso vs CPU' : '1 vs 1 local';
  ui.showMessage(`${label} — ${state.teams[0].name} vs ${state.teams[1].name}`, 'info');
}

function doLaunch(shot) {
  if (state.phase !== PHASES.AIM) return;
  const stone = physics.launchStone(state, shot.angle, shot.power, shot.spin);
  if (!stone) return;
  state.lastLauncher = state.turn;
  rules.nextTurn(state); // turno alterno: la siguiente piedra lanza el otro equipo
  state.phase = PHASES.SLIDE;
  state.sweeping = cpuExists() && state.teams[state.lastLauncher] &&
    !state.teams[state.lastLauncher].isHuman ? aiShouldSweep(state) : false;
  aiTimer = 0;
  markDirty();
  // physics.launchStone ya emite el SFX 'launch': no duplicarlo.
}

function finishEnd() {
  const result = rules.evaluateEnd(state);
  rules.applyEndResult(state, result);
  audio.playSfx('score');
  endTimer = 0;
  markDirty();
}

/** Transición desde END_SCORE hacia el siguiente end o al fin de partida. */
function afterEndScore() {
  if (state.phase === PHASES.MATCH_OVER) {
    handleMatchOver();
    return;
  }
  if (state.phase === PHASES.END_SCORE) {
    state.phase = PHASES.AIM;
    resetAim();
  }
}

function handleMatchOver() {
  endTimer = 0;
  const winner = rules.getWinningTeamIndex(state);

  if (state.mode === MODES.WORLDCUP) {
    // Empate se resuelve por id menor para garantizar progreso determinista.
    const winnerId = winner === null
      ? Math.min(state.teams[0].id, state.teams[1].id)
      : state.teams[winner].id;
    const champBefore = state.wc && state.wc.champ;
    rules.advanceTournament(state, winnerId);
    if (champBefore == null && state.wc && state.wc.champ != null) {
      ui.showMessage(`🏆 Campeón: ${TEAMS[state.wc.champ].name}`, 'ok');
      audio.playSfx('score');
      return;
    }
    if (setupCurrentMatchup()) {
      state.phase = PHASES.AIM;
      resetAim();
      ui.showMessage(`Siguiente partido: ${state.teams[0].name} vs ${state.teams[1].name}`, 'info');
    } else {
      ui.showMessage('Has quedado eliminado del torneo', 'error');
    }
    return;
  }

  storage.saveRecord({
    mode: state.mode,
    result: winner === null ? 'Empate' : `Equipo ${winner + 1}`,
    scoreA: state.teams[0].score,
    scoreB: state.teams[1].score,
    date: new Date().toISOString()
  });
}

function backToMenu() {
  state = createInitialState();
  aiTimer = 0;
  endTimer = 0;
  physics.resetFX();
  ui.hideModal();
  ui.showMenu();
}

/* ---------------------------------------------------------------- intents */

function onIntent(intent) {
  if (!intent || !intent.type) return;
  audio.initAudio();
  switch (intent.type) {
    case 'START_MODE':
      startMatch(intent.mode, intent.aiProfile || 'normal', intent.teamId);
      break;

    case 'SELECT_TEAM':
      ui.showMessage(`${TEAMS[intent.teamId]?.name || 'Selección'} lista para jugar`, 'info');
      break;

    case 'START_WORLDCUP':
      startWorldCup(intent.teamId, intent.aiProfile || 'normal');
      break;

    case 'AIM_CHANGE':
      if (state.phase === PHASES.AIM && !(cpuExists() && state.turn === aiTeamIndex(state))) {
        state.aim.angle = Number.isFinite(intent.angle) ? Math.max(-0.6, Math.min(0.6, intent.angle)) : 0;
        state.aim.power = Number.isFinite(intent.power) ? Math.max(0, Math.min(1, intent.power)) : 0.6;
        state.aim.spin = Number.isFinite(intent.spin) ? Math.max(-1, Math.min(1, intent.spin)) : 0;
        markDirty();
      }
      break;

    case 'LAUNCH':
      if (cpuExists() && state.turn === aiTeamIndex(state)) break;
      doLaunch(state.aim);
      break;

    case 'SWEEP':
      if (state.phase === PHASES.SLIDE || state.phase === PHASES.SWEEP) {
        state.sweeping = !!intent.active;
        state.phase = state.sweeping ? PHASES.SWEEP : PHASES.SLIDE;
        markDirty();
      }
      break;

    case 'SAVE_REQUEST':
      ui.showSaveModal();
      break;

    case 'SAVE_CONFIRM': {
      const r = storage.saveGame(state, intent.code);
      ui.showMessage(r.ok ? `Partida guardada con código ${r.code}` : saveError(r.reason), r.ok ? 'ok' : 'error');
      break;
    }

    case 'LOAD_REQUEST':
      ui.showLoadModal();
      break;

    case 'LOAD_CONFIRM': {
      const r = storage.loadGame(intent.code);
      if (!r.ok) {
        ui.showMessage(loadError(r.reason), 'error');
        break;
      }
      state = r.state;
      endTimer = 0;
      aiTimer = 0;
      physics.resetFX();
      ui.hideModal();
      ui.showMessage(`Partida restaurada (${r.code})`, 'ok');
      markDirty();
      break;
    }

    case 'NEXT_END':
      if (state.phase === PHASES.END_SCORE) afterEndScore();
      break;

    case 'BACK_TO_MENU':
      backToMenu();
      break;

    case 'TOGGLE_MUTE':
      muted = !muted;
      audio.setMuted(muted);
      ui.setMuted(muted);
      break;

    default:
      break;
  }
}

function saveError(reason) {
  if (reason === 'ALMACENAMIENTO_LLENO') return 'Sin espacio para guardar';
  if (reason === 'CODIGO_INVALIDO') return 'El código debe tener 5 dígitos';
  return 'No se pudo guardar';
}

function loadError(reason) {
  switch (reason) {
    case 'CODIGO_INVALIDO': return 'Código inválido: 5 dígitos y checksum correcto';
    case 'NO_ENCONTRADO': return 'No existe ninguna partida con ese código';
    case 'CORRUPTO': return 'La partida está corrupta';
    case 'ESTADO_INVALIDO': return 'Estado inválido o manipulado';
    default: return 'No se pudo cargar';
  }
}

/* ------------------------------------------------------------------ update */

function update(dt) {
  switch (state.phase) {
    case PHASES.SLIDE:
    case PHASES.SWEEP: {
      physics.stepPhysics(state, dt, state.sweeping);
      if (physics.allStonesStopped(state)) {
        if (state.stonesThrown < TOTAL_STONES) {
          // Solo paró la piedra actual: continúa el end con el siguiente turno.
          state.phase = PHASES.AIM;
          resetAim();
        } else {
          finishEnd(); // 16 piedras lanzadas → evaluar y puntuar
        }
      }
      break;
    }
    case PHASES.END_SCORE:
      endTimer += dt;
      if (endTimer >= 2.4) afterEndScore();
      break;
    case PHASES.AIM: {
      const ai = cpuExists() ? aiTeamIndex(state) : -1;
      if (ai !== -1 && state.turn === ai) {
        aiTimer += dt;
        if (aiTimer >= 0.9) {
          doLaunch(computeAIShot(state, state.aiProfile));
          aiTimer = 0;
        }
      }
      break;
    }
    case PHASES.MATCH_OVER:
      endTimer += dt;
      if (endTimer >= 4.5 && state.mode !== MODES.WORLDCUP) {
        handleMatchOver();
        backToMenu();
      } else if (endTimer >= 2.6 && state.mode === MODES.WORLDCUP) {
        handleMatchOver();
      }
      break;
    case PHASES.TOURNAMENT_OVER:
      break;
    default:
      break;
  }
  physics.updateFX(dt);
}

function frame(now) {
  const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 0;
  lastTime = now;
  update(dt);
  if (api) {
    api.render(state);
    state.dirty = false;
    if (ctx) physics.drawFX(ctx);
  }
  requestAnimationFrame(frame);
}

/* ------------------------------------------------------------------- init */

function boot() {
  const root = document.getElementById('app');
  api = ui.initUI(root, onIntent);
  const canvas = api.getCanvas();
  ctx = canvas ? canvas.getContext('2d') : null;
  audio.setMuted(muted);
  ui.showMenu();
  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
