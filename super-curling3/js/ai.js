/* Convertido a script clásico vanilla (sin módulos ES) para funcionar con file:// */
(function (SC16) {
'use strict';
/* ============================================================================
 * ai.js — Perfiles de lanzamiento de la CPU (Agente Principal)
 * Calcula tiro solo al cambiar de turno: sin asignaciones por frame.
 * ==========================================================================*/

const { AI_PROFILES, FIELD, PHYSICS, HOUSE_RADII } = SC16;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** Índice del equipo controlado por CPU, o -1 si no hay. */
function aiTeamIndex(state) {
  for (let i = 0; i < state.teams.length; i++) if (!state.teams[i].isHuman) return i;
  return -1;
}

/**
 * Ángulo 0 = recto a la casa (-Y); +=derecha.
 * Distancia aproximada d = v²/(2a) → v ≈ sqrt(2*a*d).
 */
function computeAIShot(state, profileName) {
  const profile = AI_PROFILES[profileName] || AI_PROFILES.normal;
  const ai = aiTeamIndex(state);

  let bestOppDist = Infinity, oppX = FIELD.houseX, hasOppStone = false;
  for (let i = 0; i < state.stones.length; i++) {
    const st = state.stones[i];
    if (!st.active || st.team === ai) continue;
    const dx = st.x - FIELD.houseX;
    const dy = st.y - FIELD.houseY;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d <= HOUSE_RADII[3] && d < bestOppDist) {
      bestOppDist = d;
      oppX = st.x;
      hasOppStone = true;
    }
  }

  const takeout = hasOppStone && bestOppDist < 44 && state.stonesThrown >= 6;
  const targetX = takeout ? oppX : FIELD.houseX;
  const dy = FIELD.throwLineY - FIELD.houseY;
  let angle = Math.atan2(targetX - FIELD.houseX, dy);
  angle = clamp(angle + (Math.random() * 2 - 1) * (1 - profile.accuracy) * 0.13, -0.42, 0.42);

  const idealSpeed = Math.sqrt(2 * PHYSICS.friction * (takeout ? dy + 60 : dy));
  let power = (idealSpeed - PHYSICS.launchSpeedMin) /
              (PHYSICS.launchSpeedMax - PHYSICS.launchSpeedMin);
  power += (Math.random() * 2 - 1) * profile.powerErr;
  power = clamp(power, 0.12, 1);

  const spin = clamp((Math.random() * 2 - 1) * (1 - profile.accuracy) * 0.9, -1, 1);
  return { angle, power, spin, takeout };
}

/** ¿Debe la CPU barrer la piedra lanzada? Decisión fija por perfil. */
function aiShouldSweep(state) {
  const p = AI_PROFILES[state.aiProfile] || AI_PROFILES.normal;
  return p.sweepSkill >= 0.6;
}

  SC16.aiTeamIndex = aiTeamIndex;
  SC16.computeAIShot = computeAIShot;
  SC16.aiShouldSweep = aiShouldSweep;
  SC16.ai = { aiTeamIndex, computeAIShot, aiShouldSweep };
})(window.SC16 || (window.SC16 = {}));
