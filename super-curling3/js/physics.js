/* Convertido a script clásico vanilla (sin módulos ES) para funcionar con file:// */
(function (SC16) {
'use strict';
/* ============================================================================
 * physics.js — Simulación de piedras + FX 16-bit (Subagente 4)
 * JavaScript vanilla, ES modules, sin dependencias externas.
 * Convención: 0 = recto a la casa (-Y); +=hacia +X.
 *   vx = speed * sin(angulo);  vy = -speed * cos(angulo)
 * CERO asignaciones en el bucle caliente: se reutilizan las piedras del pool
 * del estado y el pool fijo de partículas de este módulo.
 * ==========================================================================*/

const { FIELD, PHYSICS, PALETTE, HOUSE_RADII } = SC16;
const { playSfx } = SC16;

/** clamp finito: NaN no contamina la simulación. */
const clamp = (v, lo, hi) => (Number.isFinite(v) ? (v < lo ? lo : v > hi ? hi : v) : lo);

const RADIUS = FIELD.stoneRadius;
const DIAMETER = RADIUS * 2;
const MIN_DIST2 = DIAMETER * DIAMETER;
const STOP2 = PHYSICS.stopSpeed * PHYSICS.stopSpeed;
// Fuera de juego: tras el anillo exterior de la casa y tras la línea de tiro.
const Y_TOP = FIELD.houseY - HOUSE_RADII[3] - RADIUS;
const Y_BOTTOM = FIELD.H - RADIUS;

/* --------------------------------------------------------------------------
 * Pool fijo de partículas (192) con cursor circular. Nunca se hace push/splice.
 * ------------------------------------------------------------------------ */
const FX_MAX = 192;
const particles = new Array(FX_MAX);
for (let i = 0; i < FX_MAX; i++) {
  particles[i] = { x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0, color: '', size: 0 };
}
let fxCursor = 0;
// Colores de estela por equipo (se actualizan al lanzar, sin importar state.js).
const trailColors = [PALETTE.houseRed, PALETTE.houseBlue];

/** Toma la siguiente partícula del pool y la inicializa (sin asignaciones). */
function spawn(x, y, vx, vy, life, color, size) {
  const p = particles[fxCursor];
  fxCursor = (fxCursor + 1) % FX_MAX;
  p.x = x; p.y = y; p.vx = vx; p.vy = vy;
  p.life = life; p.maxLife = life; p.color = color; p.size = size;
}

/** Golpe con velocidad en px/s. Umbral de 20: evita spam de FX/SFX en pared. */
function impactAt(x, y, speed, sfx) {
  if (speed < 20) return;
  const t = clamp(speed / PHYSICS.launchSpeedMax, 0, 1);
  const n = 3 + ((t * 8) | 0);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 40 + Math.random() * 120 * t;
    spawn(x, y, Math.cos(a) * v, Math.sin(a) * v,
      0.18 + Math.random() * 0.22,
      i % 3 === 0 ? PALETTE.accent : PALETTE.text,
      2 + ((Math.random() * 3) | 0));
  }
  playSfx(sfx);
}

/** FX público de impacto: intensidad 0..1 (o px/s si >1). */
function emitImpact(x, y, intensity) {
  const speed = intensity > 1 ? intensity : intensity * PHYSICS.launchSpeedMax;
  impactAt(x, y, speed, 'impact');
}

/** Estela de una piedra en movimiento; color del equipo lanzador. */
function emitTrail(x, y, team) {
  const c = team === 1 ? trailColors[1] : trailColors[0];
  spawn(x + (Math.random() * 8 - 4), y + (Math.random() * 8 - 4),
    Math.random() * 12 - 6, Math.random() * 12 - 6,
    0.22 + Math.random() * 0.16, c, 2);
}

/** Ráfaga inicial en la línea de lanzamiento. (El SFX lo emite launchStone). */
function emitLaunch(x, y, team) {
  const c = team === 1 ? trailColors[1] : trailColors[0];
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 60 + Math.random() * 160;
    spawn(x, y, Math.cos(a) * v, Math.sin(a) * v - 40,
      0.25 + Math.random() * 0.3,
      i % 4 === 0 ? PALETTE.text : c,
      2 + ((Math.random() * 4) | 0));
  }
}

/** Avanza las partículas (cursor circular, sin crear nada). */
function updateFX(dt) {
  const h = clamp(dt, 0, PHYSICS.dtMax);
  const drag = 1 - Math.min(0.9, h * 2.5);
  for (let i = 0; i < FX_MAX; i++) {
    const p = particles[i];
    if (p.life <= 0) continue;
    p.life -= h;
    if (p.life <= 0) { p.size = 0; continue; }
    p.x += p.vx * h;
    p.y += p.vy * h;
    p.vx *= drag;
    p.vy = p.vy * drag + 30 * h; // leve caída retro
  }
}

/** Dibuja cuadrados 16-bit; las partículas grandes llevan destello en cruz. */
function drawFX(ctx) {
  for (let i = 0; i < FX_MAX; i++) {
    const p = particles[i];
    if (p.life <= 0) continue;
    const s = p.size | 0;
    if (!s) continue;
    const px = Math.round(p.x);
    const py = Math.round(p.y);
    ctx.fillStyle = p.color;
    ctx.fillRect(px - (s >> 1), py - (s >> 1), s, s); // píxel entero 16-bit
    if (s >= 4) {
      ctx.fillRect(px - s, py - 1, s * 2 + 2, 2); // destello horizontal
      ctx.fillRect(px - 1, py - s, 2, s * 2 + 2); // destello vertical
    }
  }
}

/** Reinicia el pool y el cursor. NO toca el acumulador de física. */
function resetFX() {
  for (let i = 0; i < FX_MAX; i++) {
    const p = particles[i];
    p.x = 0; p.y = 0; p.vx = 0; p.vy = 0;
    p.life = 0; p.maxLife = 0; p.color = ''; p.size = 0;
  }
  fxCursor = 0;
}

/* --------------------------------------------------------------------------
 * Lanzamiento y simulación
 * ------------------------------------------------------------------------ */

/** Primera piedra libre del pool del estado; devuelve null si no hay hueco. */
function launchStone(state, angle, power, spin) {
  let st = null;
  const stones = state.stones;
  for (let i = 0; i < stones.length; i++) {
    if (!stones[i].active) { st = stones[i]; break; }
  }
  if (!st) return null;

  const a = Number.isFinite(angle) ? angle : 0;
  const speed = PHYSICS.launchSpeedMin +
    (PHYSICS.launchSpeedMax - PHYSICS.launchSpeedMin) * clamp(power, 0, 1);

  st.team = state.turn === 1 ? 1 : 0;
  st.x = FIELD.houseX;
  st.y = FIELD.throwLineY;
  st.vx = speed * Math.sin(a);
  st.vy = -speed * Math.cos(a);
  st.spin = Number.isFinite(spin) ? clamp(spin, -1, 1) : 0;
  st.active = true;
  st.moving = true;
  state.stonesThrown++;

  // Cache de colores reales del equipo (los lee del estado, no lo modifica).
  const team = state.teams[st.team];
  if (team && team.c1) trailColors[st.team] = team.c1;

  emitLaunch(st.x, st.y, st.team);
  playSfx('launch');
  return st;
}

/** Apaga una piedra si su velocidad cae por debajo del umbral. */
function settle(st) {
  if (st.vx * st.vx + st.vy * st.vy < STOP2) {
    st.vx = 0; st.vy = 0; st.moving = false;
  } else {
    st.moving = true;
  }
}

/** Un sub-paso de integration + colisiones. Sin new/literales/cierres. */
function substep(state, h, sweeping) {
  const stones = state.stones;
  let i, st, speed, dec, f, curl, nx, ny;

  // --- Fricción, curl y movimiento ---
  for (i = 0; i < stones.length; i++) {
    st = stones[i];
    if (!st.active || !st.moving) continue;

    speed = Math.sqrt(st.vx * st.vx + st.vy * st.vy);
    dec = (sweeping ? PHYSICS.sweepFriction : PHYSICS.friction) * h;
    if (speed <= dec) {
      st.vx = 0; st.vy = 0; st.moving = false;
      continue;
    }

    // Curl lateral perpendicular a la velocidad (spin>0 → hacia +X).
    curl = PHYSICS.curlRate * st.spin *
      (1 - Math.min(1, speed / PHYSICS.launchSpeedMax));
    if (curl !== 0 && speed > 0.0001) {
      nx = -st.vy / speed; // perpendicular izquierda
      ny = st.vx / speed;
      st.vx += nx * curl * h;
      st.vy += ny * curl * h;
    }

    f = (speed - dec) / speed;
    st.vx *= f;
    st.vy *= f;

    // Decaimiento del spin (Euler estable con h pequeño).
    st.spin -= st.spin * PHYSICS.spinDecay * h;

    st.x += st.vx * h;
    st.y += st.vy * h;
    settle(st);

    // Paredes laterales.
    if (st.x < FIELD.laneLeft + RADIUS) {
      st.x = FIELD.laneLeft + RADIUS;
      speed = Math.abs(st.vx);
      st.vx = -st.vx * PHYSICS.wallRestitution;
      if (Math.abs(st.vx) < PHYSICS.stopSpeed) st.vx = 0;
      impactAt(st.x, st.y, speed, 'impact');
    } else if (st.x > FIELD.laneRight - RADIUS) {
      st.x = FIELD.laneRight - RADIUS;
      speed = Math.abs(st.vx);
      st.vx = -st.vx * PHYSICS.wallRestitution;
      if (Math.abs(st.vx) < PHYSICS.stopSpeed) st.vx = 0;
      impactAt(st.x, st.y, speed, 'impact');
    }

    // Límites verticales: piedra fuera de juego.
    if (st.y <= Y_TOP || st.y >= Y_BOTTOM) {
      st.vx = 0; st.vy = 0; st.moving = false; st.active = false;
    }
  }

  // --- Colisiones piedra-piedra (masas iguales, restitución y solape) ---
  let a, b, dx, dy, d2, d, overlap, rv, j;
  for (i = 0; i < stones.length; i++) {
    a = stones[i];
    if (!a.active) continue;
    for (let k = i + 1; k < stones.length; k++) {
      b = stones[k];
      if (!b.active) continue;
      dx = b.x - a.x;
      dy = b.y - a.y;
      d2 = dx * dx + dy * dy;
      if (d2 >= MIN_DIST2) continue;

      d = Math.sqrt(d2);
      if (d < 0.0001) { nx = 1; ny = 0; d = 0.0001; }
      else { nx = dx / d; ny = dy / d; }

      // Separar solape a partes iguales.
      overlap = (DIAMETER - d) * 0.5;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;

      // Impulso normal (solo si se están acercando).
      rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rv < 0) {
        j = -(1 + PHYSICS.restitution) * rv * 0.5;
        a.vx -= j * nx; a.vy -= j * ny;
        b.vx += j * nx; b.vy += j * ny;
        settle(a); settle(b);
        impactAt(a.x + nx * RADIUS, a.y + ny * RADIUS, -rv, 'collide');
      }
    }
  }
}

/** Paso fijo con acumulador: dt acotado y máximo 8 sub-pasos por llamada. */
let accumulator = 0;

function stepPhysics(state, dt, sweeping) {
  accumulator += clamp(dt, 0, PHYSICS.dtMax);
  const h = PHYSICS.fixedStep;
  let steps = 0;
  while (accumulator >= h && steps < 8) {
    substep(state, h, sweeping === true);
    accumulator -= h;
    steps++;
  }
  // Si llegamos al tope, descartamos deuda para no acelerar el siguiente frame.
  if (steps === 8) accumulator = 0;
}

/** true cuando ninguna piedra activa sigue desplazándose. */
function allStonesStopped(state) {
  const stones = state.stones;
  for (let i = 0; i < stones.length; i++) {
    if (stones[i].active && stones[i].moving) return false;
  }
  return true;
}

  SC16.emitImpact = emitImpact;
  SC16.emitTrail = emitTrail;
  SC16.emitLaunch = emitLaunch;
  SC16.updateFX = updateFX;
  SC16.drawFX = drawFX;
  SC16.resetFX = resetFX;
  SC16.launchStone = launchStone;
  SC16.stepPhysics = stepPhysics;
  SC16.allStonesStopped = allStonesStopped;
  SC16.physics = { emitImpact, emitTrail, emitLaunch, updateFX, drawFX, resetFX, launchStone, stepPhysics, allStonesStopped };
})(window.SC16 || (window.SC16 = {}));
