/* Convertido a script clásico vanilla (sin módulos ES) para funcionar con file:// */
(function (SC16) {
'use strict';
/* ============================================================================
 * ui.js — CAPA DE PRESENTACIÓN de SUPERCURLING 16 BITS
 *
 * Responsabilidades:
 *  · Construir TODO el DOM dentro de #app una sola vez (initUI).
 *  · Dibujar el estado en un ÚNICO canvas 2D (render), sin FX de partículas
 *    (ésos los dibuja physics.drawFX desde main.js).
 *  · Emitir intenciones al exterior (onIntent) sin mutar nunca el estado.
 *  · Actualizar el HUD del DOM sólo cuando state.dirty está a true.
 *
 * Seguridad: nunca se usa innerHTML. Todo nodo se crea con createElement y
 * todo texto se asigna con textContent.
 * ==========================================================================*/

const { MODES, PHASES, TEAMS, FIELD, HOUSE_RADII, AI_PROFILES, SAVE } = SC16;

/* Pista en escala de grises; casa con colores reglamentarios. */
const PALETTE = Object.freeze({
  ice: '#e8e8e8', iceDark: '#b4b4b4', lane: '#d2d2d2',
  hud: '#1c1c1c', danger: '#5a5a5a',
  houseRed: '#d63b3b', houseWhite: '#f7f7f7', houseBlue: '#2f5fb3',
  accent: '#2b2b2b', text: '#111111'
});
const GB = Object.freeze({ dark: '#2b2b2b', mid: '#8a8a8a', light: '#c8c8c8', lightest: '#f0f0f0' });

/* --------------------------------------------------------------------------
 * Estado privado del módulo (no es el estado del juego)
 * ------------------------------------------------------------------------ */
let rootEl = null;
let shell = null;
let canvas = null;
let ctx = null;
let emitIntent = () => {};

/** Último estado recibido en render(); se usa para inputs y feedback. */
let currentState = null;

/** 'menu' | 'mode' | 'team' | null. null = pantalla de juego visible. */
let activeScreen = null;

/** Selecciones del propio UI (no forman parte del estado del juego). */
let selectedMode = MODES.FRIENDLY;
let selectedTeamId = null;        /* equipo del jugador 1 / jugador único */
let selectedTeamIdB = null;       /* equipo del jugador 2 (1 vs 1) */
let pickingSlot = 0;              /* 0 = eligiendo J1, 1 = eligiendo J2 */
let menuIndex = 0;                /* opción activa del menú principal */
let selectedAiProfile = 'normal';
let modalKind = null;             /* 'save' | 'load' */
let muted = false;

/** Gestos en curso. */
let dragOrigin = null;            /* {x,y} al arrastrar para apuntar */
let sweepHeld = false;            /* barrido activo por puntero o teclado */
let sweepKeyHeld = false;
let codeCursor = 0;               /* posición activa en el diálogo de código */
const CODE_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** Referencias a nodos del DOM (se crean una sola vez). */
const dom = {
  top: {}, center: {}, tools: {}, bottom: {},
  screens: {}, menu: {}, mode: {}, team: {}, modal: {}, toast: null
};

/** Temporizador del toast. */
let toastTimer = 0;

const TAU = Math.PI * 2;
const ANGLE_LIMIT = 0.6;          /* rad, clamp contractual */
const STONE_R = FIELD.stoneRadius;

/* --------------------------------------------------------------------------
 * Utilidades
 * ------------------------------------------------------------------------ */
function clamp(v, lo, hi) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo;
}

function round3(v) { return Math.round(v * 1000) / 1000; }

/** Crea un elemento con clase y texto opcional. NUNCA innerHTML. */
function el(tag, className, text) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== undefined && text !== null) n.textContent = String(text);
  return n;
}

/** Escribe texto sólo si cambia (micro-optimización del HUD). */
function setText(node, value) {
  if (!node) return;
  const s = String(value);
  if (node.textContent !== s) node.textContent = s;
}

/** Emite una intención al exterior. */
function emit(type, extra) {
  const intent = { type };
  if (extra) for (const k in extra) intent[k] = extra[k];
  emitIntent(intent);
}

/** Fases en las que el canvas y los controles de juego están activos. */
function isPlaying(phase) {
  return phase === PHASES.AIM || phase === PHASES.SLIDE ||
         phase === PHASES.SWEEP || phase === PHASES.END_SCORE ||
         phase === PHASES.MATCH_OVER || phase === PHASES.TOURNAMENT_OVER;
}

/** Aim actual (copia segura de sólo lectura). */
function getAim() {
  const a = currentState && currentState.aim;
  return {
    angle: a && Number.isFinite(a.angle) ? a.angle : 0,
    power: a && Number.isFinite(a.power) ? a.power : 0.6,
    spin:  a && Number.isFinite(a.spin)  ? a.spin  : 0
  };
}

/** Emite AIM_CHANGE aplicando los clamp del contrato. */
function emitAim(patch) {
  const a = getAim();
  emit('AIM_CHANGE', {
    angle: round3(clamp(patch.angle !== undefined ? patch.angle : a.angle, -ANGLE_LIMIT, ANGLE_LIMIT)),
    power: round3(clamp(patch.power !== undefined ? patch.power : a.power, 0, 1)),
    spin:  round3(clamp(patch.spin  !== undefined ? patch.spin  : a.spin,  -1, 1))
  });
}

/* ==========================================================================
 * CONSTRUCCIÓN DEL DOM
 * ========================================================================== */

function buildTopbar(parent) {
  const bar = el('div', 'sc-topbar');

  // Equipo A
  const teamA = el('div', 'sc-team sc-team--a');
  dom.top.nameA = el('span', 'sc-team-name', 'México');
  dom.top.scoreA = el('span', 'sc-team-score', '0');
  teamA.append(dom.top.nameA, dom.top.scoreA);

  // Centro: entrada, martillo y turno
  const center = el('div', 'sc-center');
  dom.center.end = el('div', 'sc-end', 'ENTRADA 1/8');
  dom.center.meta = el('div', 'sc-meta', 'MARTILLO: — · TURNO: —');
  center.append(dom.center.end, dom.center.meta);

  // Equipo B
  const teamB = el('div', 'sc-team sc-team--b');
  dom.top.nameB = el('span', 'sc-team-name', 'Canadá');
  dom.top.scoreB = el('span', 'sc-team-score', '0');
  teamB.append(dom.top.nameB, dom.top.scoreB);

  // Herramientas
  const tools = el('div', 'sc-tools');
  dom.tools.mute = el('button', 'sc-btn sc-btn--small', '♪ ON');
  dom.tools.mute.type = 'button';
  dom.tools.mute.setAttribute('aria-label', 'Activar o silenciar sonido');
  dom.tools.mute.addEventListener('click', () => emit('TOGGLE_MUTE'));

  dom.tools.save = el('button', 'sc-btn sc-btn--small', 'GUARDAR');
  dom.tools.save.type = 'button';
  dom.tools.save.addEventListener('click', () => emit('SAVE_REQUEST'));

  dom.tools.menu = el('button', 'sc-btn sc-btn--small', 'MENÚ');
  dom.tools.menu.type = 'button';
  dom.tools.menu.addEventListener('click', () => emit('BACK_TO_MENU'));

  tools.append(dom.tools.mute, dom.tools.save, dom.tools.menu);
  bar.append(teamA, center, teamB, tools);
  parent.append(bar);
}

function buildStage(parent) {
  const stage = el('div', 'sc-stage');

  canvas = el('canvas', 'sc-canvas');
  canvas.width = FIELD.W;
  canvas.height = FIELD.H;
  canvas.setAttribute('aria-label', 'Pista de curling');
  ctx = canvas.getContext('2d', { alpha: false });
  ctx.imageSmoothingEnabled = false;

  const canvasWrap = el('div', 'sc-canvas-wrap');
  canvasWrap.append(canvas);

  const screens = el('div', 'sc-screens');
  dom.screens.container = screens;
  buildMenuScreen(screens);
  buildModeScreen(screens);
  buildTeamScreen(screens);

  stage.append(canvasWrap, screens);
  parent.append(stage);
  return screens;
}

/** Menú principal estilo pantalla de consola portátil. */
function buildMenuScreen(container) {
  const screen = el('div', 'sc-screen sc-screen--menu');
  const title = el('h1', 'sc-title');
  title.append(document.createTextNode('SUPER CURLING'), el('br'), document.createTextNode('3'));

  const actions = el('div', 'sc-menu-actions');
  const menuOptions = [
    { label: 'JUGAR', run: () => showModeSelect() },
    { label: 'CARGAR PARTIDA', run: () => emit('LOAD_REQUEST') }
  ];
  dom.menu.options = [];
  menuOptions.forEach((opt, i) => {
    const b = el('button', 'sc-btn sc-menu-option', opt.label);
    b.type = 'button';
    b._run = opt.run;
    b.addEventListener('click', () => { menuIndex = i; refreshMenuSelection(); opt.run(); });
    dom.menu.options.push(b);
    actions.append(b);
  });

  const help = el('p', 'sc-menu-help', '▲▼ ELIGE · A / START CONFIRMA');
  screen.append(title, actions, help);
  container.append(screen);
  dom.screens.menu = screen;
  refreshMenuSelection();
}

function moveMenu(delta) {
  if (activeScreen !== 'menu' || !dom.menu.options) return;
  const n = dom.menu.options.length;
  menuIndex = (menuIndex + delta + n) % n;
  refreshMenuSelection();
}

function activateMenu() {
  if (activeScreen !== 'menu' || !dom.menu.options) return;
  const opt = dom.menu.options[menuIndex];
  if (opt && typeof opt._run === 'function') opt._run();
}

function refreshMenuSelection() {
  if (!dom.menu.options) return;
  for (let i = 0; i < dom.menu.options.length; i++) {
    dom.menu.options[i].classList.toggle('is-selected', i === menuIndex);
  }
}

function buildModeScreen(container) {
  const screen = el('div', 'sc-screen');
  screen.append(el('h2', 'sc-section-title', 'SELECCIONA MODO'));

  const cards = el('div', 'sc-cards');
  const definitions = [
    { mode: MODES.FRIENDLY, label: 'AMISTOSO', hint: 'CONTRA IA' },
    { mode: MODES.LOCAL, label: 'LOCAL', hint: '2 JUGADORES' },
    { mode: MODES.WORLDCUP, label: 'MUNDIAL', hint: 'TORNEO' }
  ];
  dom.mode.cards = [];
  definitions.forEach((def) => {
    const card = el('button', 'sc-btn sc-card');
    card.type = 'button';
    card.append(el('span', '', def.label), el('small', '', def.hint));
    card.addEventListener('click', () => {
      selectedMode = def.mode;
      refreshModeSelection();
    });
    cards.append(card);
    dom.mode.cards.push({ button: card, mode: def.mode });
  });

  // El nivel se elige antes de la selección, para los tres modos.
  const difficulty = el('div', 'sc-difficulty');
  difficulty.append(el('span', 'sc-difficulty-label', 'NIVEL'));
  dom.mode.difficulty = difficulty;
  dom.mode.diffButtons = [];
  ['easy', 'normal', 'hard'].forEach((key) => {
    const b = el('button', 'sc-btn sc-btn--small', AI_PROFILES[key].label.toUpperCase());
    b.type = 'button';
    b.addEventListener('click', () => {
      selectedAiProfile = key;
      refreshModeSelection();
    });
    difficulty.append(b);
    dom.mode.diffButtons.push({ button: b, key });
  });

  const row = el('div', 'sc-row');
  const confirm = el('button', 'sc-btn sc-btn--primary', 'CONFIRMAR');
  confirm.type = 'button';
  confirm.addEventListener('click', () => {
    if (selectedMode === null) {
      showMessage('ELIGE UN MODO DE JUEGO', 'error');
      return;
    }
    if (selectedAiProfile === null) {
      showMessage('ELIGE UN NIVEL', 'error');
      return;
    }
    // Modo y nivel ya elegidos: ahora se selecciona la/se las selecciones.
    showTeamSelect(selectedMode);
  });
  const back = el('button', 'sc-btn', 'VOLVER');
  back.type = 'button';
  back.addEventListener('click', () => showMenu());
  row.append(confirm, back);

  screen.append(cards, difficulty, row);
  container.append(screen);
  dom.screens.mode = screen;
}

function buildTeamScreen(container) {
  const screen = el('div', 'sc-screen');
  screen.append(el('h2', 'sc-section-title', 'ELIGE TU SELECCIÓN'));

  // En 1 vs 1 se eligen dos selecciones; en los otros modos solo una.
  dom.team.slots = el('div', 'sc-slot-row');
  dom.team.slotButtons = [];
  for (let slot = 0; slot < 2; slot++) {
    const b = el('button', 'sc-btn sc-btn--small sc-slot-btn', 'JUGADOR ' + (slot + 1));
    b.type = 'button';
    b.addEventListener('click', () => { pickingSlot = slot; refreshTeamSelection(); });
    dom.team.slotButtons.push(b);
    dom.team.slots.append(b);
  }
  dom.team.hint = el('p', 'sc-team-hint', 'ELIGE UN EQUIPO DE LA REJILLA');
  screen.append(dom.team.slots, dom.team.hint);

  const grid = el('div', 'sc-grid');
  dom.team.cells = [];
  TEAMS.forEach((team) => {
    const cell = el('button', 'sc-grid-cell');
    cell.type = 'button';
    cell.style.setProperty('--c1', team.c1);
    cell.style.setProperty('--c2', team.c2);
    cell.setAttribute('aria-label', team.name);

    const code = el('span', 'sc-code', team.short);
    const name = el('span', 'sc-name', team.name);
    cell.append(code, name);

    cell.addEventListener('click', () => {
      if (selectedMode === MODES.LOCAL) {
        if (pickingSlot === 0) {
          selectedTeamId = team.id;
          pickingSlot = 1; // pasar automáticamente a elegir al jugador 2
        } else {
          selectedTeamIdB = team.id;
        }
      } else {
        selectedTeamId = team.id;
      }
      refreshTeamSelection();
    });
    grid.append(cell);
    dom.team.cells.push(cell);
  });

  const row = el('div', 'sc-row');
  const confirm = el('button', 'sc-btn sc-btn--primary', 'CONFIRMAR');
  confirm.type = 'button';
  confirm.addEventListener('click', () => {
    if (selectedTeamId === null) {
      showMessage('ELIGE UNA SELECCIÓN ANTES DE CONTINUAR', 'error');
      return;
    }
    if (selectedMode === MODES.LOCAL) {
      if (selectedTeamIdB === null) {
        showMessage('ELIGE LA SELECCIÓN DEL JUGADOR 2', 'error');
        pickingSlot = 1;
        refreshTeamSelection();
        return;
      }
      if (selectedTeamIdB === selectedTeamId) {
        showMessage('LOS JUGADORES DEBEN ELEGIR EQUIPOS DIFERENTES', 'error');
        return;
      }
      emit('START_MODE', {
        mode: selectedMode,
        aiProfile: selectedAiProfile,
        teamId: selectedTeamId,
        teamIdB: selectedTeamIdB
      });
    } else if (selectedMode === MODES.WORLDCUP) {
      emit('START_WORLDCUP', { teamId: selectedTeamId, aiProfile: selectedAiProfile });
    } else {
      emit('START_MODE', {
        mode: selectedMode,
        aiProfile: selectedAiProfile,
        teamId: selectedTeamId
      });
    }
    // El juego va a comenzar: mostramos canvas + HUD.
    setActiveScreen(null);
  });
  const back = el('button', 'sc-btn', 'VOLVER');
  back.type = 'button';
  back.addEventListener('click', () => showModeSelect());
  row.append(confirm, back);

  screen.append(grid, row);
  container.append(screen);
  dom.screens.team = screen;
}

function buildBottomBar(parent) {
  const bar = el('div', 'sc-bottombar');

  const readout = el('div', 'sc-aim-readout');
  dom.bottom.angle = el('span', '');
  dom.bottom.power = el('span', '');
  dom.bottom.spin = el('span', '');
  dom.bottom.phase = el('span', '');
  readout.append(dom.bottom.angle, dom.bottom.power, dom.bottom.spin, dom.bottom.phase);

  const spinCtl = el('div', 'sc-spin-control');
  spinCtl.append(el('span', '', 'GIRO'));
  dom.bottom.spinInput = document.createElement('input');
  dom.bottom.spinInput.type = 'range';
  dom.bottom.spinInput.className = 'sc-spin-input';
  dom.bottom.spinInput.min = '-1';
  dom.bottom.spinInput.max = '1';
  dom.bottom.spinInput.step = '0.1';
  dom.bottom.spinInput.value = '0';
  dom.bottom.spinInput.setAttribute('aria-label', 'Giro de la piedra');
  dom.bottom.spinInput.addEventListener('input', () => {
    emitAim({ spin: Number(dom.bottom.spinInput.value) });
  });
  spinCtl.append(dom.bottom.spinInput);

  // Panel de control estilo consola de 16 bits (táctil + teclado).
  const pad = el('div', 'sc-pad');
  const dpad = el('div', 'sc-dpad');
  const bindDir = (label, cls, action) => {
    const b = el('button', 'sc-btn sc-dpad-btn ' + cls, label);
    b.type = 'button';
    let timer = 0;
    const stop = () => { if (timer) { clearInterval(timer); timer = 0; } };
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      action();
      timer = setInterval(action, 90); // repetición mientras se mantiene pulsado
    });
    b.addEventListener('pointerup', stop);
    b.addEventListener('pointerleave', stop);
    b.addEventListener('pointercancel', stop);
    dpad.append(b);
  };
  bindDir('▲', 'sc-dpad-up', () => emitAim({ power: getAim().power + 0.08 }));
  bindDir('◄', 'sc-dpad-left', () => emitAim({ angle: getAim().angle - 0.05 }));
  bindDir('▼', 'sc-dpad-down', () => emitAim({ power: getAim().power - 0.08 }));
  bindDir('►', 'sc-dpad-right', () => emitAim({ angle: getAim().angle + 0.05 }));

  const actions = el('div', 'sc-pad-actions');
  const start = el('button', 'sc-btn sc-start-btn', 'START');
  start.type = 'button';
  start.addEventListener('click', startAction);

  const launch = el('button', 'sc-btn sc-btn--primary sc-action-btn sc-action-a', 'A');
  launch.type = 'button';
  launch.addEventListener('click', () => emit('LAUNCH'));

  const sweep = el('button', 'sc-btn sc-action-btn sc-action-b', 'B');
  sweep.type = 'button';
  sweep.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sweepHeld = true;
    sweep.classList.add('is-held');
    emit('SWEEP', { active: true });
  });
  const releaseSweep = () => {
    if (!sweepHeld) return;
    sweepHeld = false;
    sweep.classList.remove('is-held');
    emit('SWEEP', { active: false });
  };
  sweep.addEventListener('pointerup', releaseSweep);
  sweep.addEventListener('pointerleave', releaseSweep);
  sweep.addEventListener('pointercancel', releaseSweep);
  dom.bottom.sweepButton = sweep;

  // El paso al siguiente end se hace con START (no hay más botones en el pad).
  actions.append(start, launch, sweep);
  // Todo el control en un solo bloque centrado: D-pad + giro + START/A/B.
  pad.classList.add('sc-control-center');
  pad.append(dpad, spinCtl, actions);
  bar.append(readout, pad);
  parent.append(bar);
}

/* ---------- Diálogo de código: 5 caracteres editables con flechas --------- */
function codeValue() {
  if (!dom.modal.input) return '00000';
  const clean = dom.modal.input.value.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, SAVE.CODE_LEN);
  return clean.padEnd(SAVE.CODE_LEN, '0'); // siempre 5 caracteres alfanuméricos
}

function writeCode(value) {
  dom.modal.input.value = value.toUpperCase().slice(0, SAVE.CODE_LEN);
  dom.modal.input.setSelectionRange(codeCursor, codeCursor + 1);
}

function setCodeChar(ch) {
  const v = codeValue();
  writeCode(v.slice(0, codeCursor) + ch + v.slice(codeCursor + 1));
}

function changeCodeChar(delta) {
  const idx = CODE_ALPHABET.indexOf(codeValue().charAt(codeCursor));
  const next = (idx + delta + CODE_ALPHABET.length) % CODE_ALPHABET.length;
  setCodeChar(CODE_ALPHABET.charAt(next));
}

function moveCodeCursor(delta) {
  codeCursor = Math.max(0, Math.min(SAVE.CODE_LEN - 1, codeCursor + delta));
  writeCode(codeValue());
}

function buildModal(parent) {
  const layer = el('div', 'sc-modal-layer');
  const box = el('div', 'sc-modal');
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');

  dom.modal.title = el('h2', '', 'GUARDAR PARTIDA');
  dom.modal.hint = el('p', '', '▲/▼ CAMBIA EL CARÁCTER (0-9, A-Z) · ◄/► MUEVE · 5 CARACTERES');

  dom.modal.input = document.createElement('input');
  dom.modal.input.className = 'sc-input';
  dom.modal.input.type = 'text';
  dom.modal.input.inputMode = 'numeric';
  dom.modal.input.autocomplete = 'off';
  dom.modal.input.maxLength = SAVE.CODE_LEN;
  dom.modal.input.setAttribute('pattern', '[0-9A-Za-z]{' + SAVE.CODE_LEN + '}');
  dom.modal.input.setAttribute('aria-label', 'Código de partida de 5 letras o números');
  dom.modal.input.addEventListener('input', () => {
    // Sólo letras/números y como máximo CODE_LEN.
    const clean = codeValue().slice(0, SAVE.CODE_LEN);
    if (dom.modal.input.value !== clean) writeCode(clean);
  });
  dom.modal.input.addEventListener('keydown', (e) => {
    switch (e.key) {
      case 'ArrowUp':      e.preventDefault(); changeCodeChar(1); return;
      case 'ArrowDown':    e.preventDefault(); changeCodeChar(-1); return;
      case 'ArrowLeft':    e.preventDefault(); moveCodeCursor(-1); return;
      case 'ArrowRight':   e.preventDefault(); moveCodeCursor(1); return;
      case 'Enter':        e.preventDefault(); confirmModal(); return;
      case 'Backspace':    e.preventDefault(); setCodeChar('0'); moveCodeCursor(-1); return;
      default:
        if (/^[0-9a-zA-Z]$/.test(e.key)) {
          e.preventDefault();
          setCodeChar(e.key.toUpperCase());
          moveCodeCursor(1);
        }
    }
  });

  // Panel táctil retro: las mismas flechas del teclado.
  const codePad = el('div', 'sc-code-pad');
  const codeKey = (label, action) => {
    const b = el('button', 'sc-btn sc-btn--small sc-code-key', label);
    b.type = 'button';
    b.addEventListener('click', () => { action(); dom.modal.input.focus(); });
    codePad.append(b);
  };
  codeKey('◀', () => moveCodeCursor(-1));
  codeKey('▲', () => changeCodeChar(1));
  codeKey('▼', () => changeCodeChar(-1));
  codeKey('▶', () => moveCodeCursor(1));

  const row = el('div', 'sc-row');
  const confirm = el('button', 'sc-btn sc-btn--primary', 'CONFIRMAR');
  confirm.type = 'button';
  confirm.addEventListener('click', confirmModal);
  const cancel = el('button', 'sc-btn', 'CANCELAR');
  cancel.type = 'button';
  cancel.addEventListener('click', hideModal);
  row.append(confirm, cancel);

  box.append(dom.modal.title, dom.modal.hint, dom.modal.input, codePad, row);
  layer.append(box);
  parent.append(layer);
  dom.modal.layer = layer;
}

/** Confirmación común de los modales de guardar/cargar. */
function confirmModal() {
  const code = codeValue();
  if (!new RegExp('^[0-9A-Z]{' + SAVE.CODE_LEN + '}$').test(code)) {
    showMessage('EL CÓDIGO DEBE TENER ' + SAVE.CODE_LEN + ' LETRAS O NÚMEROS', 'error');
    dom.modal.input.focus();
    return;
  }
  const kind = modalKind;
  hideModal();
  if (kind === 'save') emit('SAVE_CONFIRM', { code });
  else if (kind === 'load') {
    setActiveScreen(null);       // carga con éxito ⇒ entrada en juego
    emit('LOAD_CONFIRM', { code });
  }
}

/* ==========================================================================
 * ENTRADA: puntero y teclado
 * ========================================================================== */

/** Convierte coordenadas de cliente a coordenadas lógicas del canvas. */
function canvasPoint(e) {
  const r = canvas.getBoundingClientRect();
  if (!r.width || !r.height) return { x: 0, y: 0 };
  return {
    x: (e.clientX - r.left) * (FIELD.W / r.width),
    y: (e.clientY - r.top) * (FIELD.H / r.height)
  };
}

/** ¿Hay alguna piedra en movimiento cerca de este punto? */
function movingStoneNear(p) {
  const stones = currentState && currentState.stones;
  if (!stones) return false;
  const reach = STONE_R * 3;
  for (const s of stones) {
    if (!s.active || !s.moving) continue;
    const dx = s.x - p.x, dy = s.y - p.y;
    if (dx * dx + dy * dy <= reach * reach) return true;
  }
  return false;
}

/** Apunta y carga en función de la posición del puntero dentro del canvas. */
function aimFromPoint(p) {
  // 0 = recto hacia la casa (-Y); + = hacia la derecha; clamp ±0.6.
  const angle = (p.x - FIELD.houseX) / 200;
  // Arrastrar hacia la casa aumenta la potencia; cerca de la línea de tiro, mínima.
  const power = (FIELD.throwLineY - p.y) / 340;
  emitAim({ angle, power });
}

function onCanvasDown(e) {
  // Sólo se interactúa con el canvas cuando NO hay una pantalla de menú activa.
  if (activeScreen || !currentState) return;
  e.preventDefault();
  const p = canvasPoint(e);

  if (currentState.phase === PHASES.AIM) {
    dragOrigin = p;
    aimFromPoint(p);
    try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* no crítico */ }
  } else if (movingStoneNear(p)) {
    // Mantener presionado sobre una piedra en movimiento = barrer.
    sweepHeld = true;
    emit('SWEEP', { active: true });
    try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* no crítico */ }
  }
}

function onCanvasMove(e) {
  if (!dragOrigin || !currentState) return;
  e.preventDefault();
  aimFromPoint(canvasPoint(e));
}

function onCanvasUp() {
  if (dragOrigin) {
    dragOrigin = null;
    return;                       // no lanza automáticamente
  }
  if (sweepHeld && !sweepKeyHeld) {
    sweepHeld = false;
    emit('SWEEP', { active: false });
    dom.bottom.sweepButton.classList.remove('is-held');
  }
}

/** START/Enter: confirma menús, continúa el end o vuelve al menú al terminar. */
function startAction() {
  if (dom.modal.layer && dom.modal.layer.classList.contains('is-open')) {
    confirmModal();
    return;
  }
  if (activeScreen) {
    const screen = dom.screens[activeScreen];
    const primary = screen && screen.querySelector('.sc-btn--primary');
    if (primary) primary.click();
    return;
  }
  if (!currentState) return;
  if (currentState.phase === PHASES.END_SCORE) { emit('NEXT_END'); return; }
  if (currentState.phase === PHASES.MATCH_OVER || currentState.phase === PHASES.TOURNAMENT_OVER) {
    emit('BACK_TO_MENU');
  }
}

function onKeyDown(e) {
  const tag = e.target && e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

  // Navegación del menú principal con D-pad / A / START / B.
  if (activeScreen === 'menu') {
    switch (e.key) {
      case 'ArrowUp': case 'ArrowLeft':  e.preventDefault(); moveMenu(-1); return;
      case 'ArrowDown': case 'ArrowRight': e.preventDefault(); moveMenu(1); return;
      case 'a': case 'A': case 'Enter': case ' ':
        e.preventDefault(); activateMenu(); return;
      case 'b': case 'B':
        e.preventDefault(); return;
      default: break;
    }
  }

  if (e.key === 'Enter') {
    if (tag === 'BUTTON') return; // el botón con foco ya responde por sí solo
    e.preventDefault();
    startAction();
    return;
  }
  if (!currentState || activeScreen) return;

  const a = getAim();
  switch (e.key) {
    case 'ArrowLeft':  e.preventDefault(); emitAim({ angle: a.angle - 0.03 }); break;
    case 'ArrowRight': e.preventDefault(); emitAim({ angle: a.angle + 0.03 }); break;
    case 'ArrowUp':    e.preventDefault(); emitAim({ power: a.power + 0.04 }); break;
    case 'ArrowDown':  e.preventDefault(); emitAim({ power: a.power - 0.04 }); break;
    case 'q': case 'Q': emitAim({ spin: a.spin - 0.1 }); break;
    case 'e': case 'E': emitAim({ spin: a.spin + 0.1 }); break;
    case ' ': case 'Spacebar':
    case 'a': case 'A':
      e.preventDefault();
      if (currentState.phase === PHASES.AIM) emit('LAUNCH');
      break;
    case 's': case 'S':
    case 'b': case 'B':
      if (!sweepKeyHeld) {
        sweepKeyHeld = true;
        if (!sweepHeld) {
          sweepHeld = true;
          emit('SWEEP', { active: true });
        }
      }
      break;
    case 'Escape': emit('BACK_TO_MENU'); break;
    default: break;
  }
}

function onKeyUp(e) {
  if (e.key !== 's' && e.key !== 'S' && e.key !== 'b' && e.key !== 'B') return;
  sweepKeyHeld = false;
  if (sweepHeld && !isPointerSweep()) {
    sweepHeld = false;
    emit('SWEEP', { active: false });
    dom.bottom.sweepButton.classList.remove('is-held');
  }
}

/** Distingue el barrido por botón/puntero del barrido por teclado. */
function isPointerSweep() {
  return dom.bottom.sweepButton.classList.contains('is-held');
}

function registerInput() {
  canvas.addEventListener('pointerdown', onCanvasDown);
  window.addEventListener('pointermove', onCanvasMove);
  window.addEventListener('pointerup', onCanvasUp);
  window.addEventListener('pointercancel', onCanvasUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  // Evita el menú contextual al mantener pulsado en móvil.
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

/* ==========================================================================
 * GESTIÓN DE PANTALLAS Y MODALES
 * ========================================================================== */

function setActiveScreen(name) {
  activeScreen = name;
  dom.screens.container.classList.toggle('is-visible', name !== null);
  dom.screens.menu.classList.toggle('is-active', name === 'menu');
  dom.screens.mode.classList.toggle('is-active', name === 'mode');
  dom.screens.team.classList.toggle('is-active', name === 'team');
  shell.classList.toggle('is-playing', name === null);
}

function refreshModeSelection() {
  for (const c of dom.mode.cards) c.button.classList.toggle('is-selected', c.mode === selectedMode);
  for (const d of dom.mode.diffButtons) d.button.classList.toggle('is-selected', d.key === selectedAiProfile);
  // El nivel siempre se muestra y se elige antes de la selección de equipo.
  dom.mode.difficulty.hidden = false;
}

function refreshTeamSelection() {
  const local = selectedMode === MODES.LOCAL;
  for (let i = 0; i < dom.team.cells.length; i++) {
    const cell = dom.team.cells[i];
    cell.classList.toggle('is-selected', i === selectedTeamId);
    cell.classList.toggle('is-selected-b', local && i === selectedTeamIdB);
  }
  if (!dom.team.slots) return;
  dom.team.slots.hidden = !local;
  if (dom.team.slotButtons) {
    const names = [selectedTeamId, selectedTeamIdB]
      .map((id) => (id === null ? '—' : (TEAMS[id] && TEAMS[id].short) || '—'));
    dom.team.slotButtons[0].textContent = 'JUGADOR 1: ' + names[0];
    dom.team.slotButtons[1].textContent = 'JUGADOR 2: ' + names[1];
    dom.team.slotButtons[0].classList.toggle('is-active', local && pickingSlot === 0);
    dom.team.slotButtons[1].classList.toggle('is-active', local && pickingSlot === 1);
  }
  if (dom.team.hint) {
    dom.team.hint.textContent = local
      ? 'ELIGIENDO: ' + (pickingSlot === 0 ? 'JUGADOR 1' : 'JUGADOR 2') +
        ' · PUEDE CAMBIAR DE JUGADOR ARRIBA'
      : 'ELIGE UN EQUIPO DE LA REJILLA';
  }
}

function showMenu() {
  hideModal();
  menuIndex = 0;
  refreshMenuSelection();
  setActiveScreen('menu');
}

function showModeSelect() {
  hideModal();
  selectedMode = null;
  selectedAiProfile = null;
  refreshModeSelection();
  setActiveScreen('mode');
}

function showTeamSelect(mode) {
  hideModal();
  if (mode) selectedMode = mode;
  selectedTeamId = null;          // el jugador elige, sin equipo preseleccionado
  selectedTeamIdB = null;
  pickingSlot = 0;
  refreshTeamSelection();
  setActiveScreen('team');
}

function openModal(kind, title, hint, suggestedCode) {
  modalKind = kind;
  setText(dom.modal.title, title);
  setText(dom.modal.hint, hint);
  codeCursor = 0;
  writeCode(suggestedCode || '00000');
  dom.modal.layer.classList.add('is-open');
  // Enfocar en el siguiente marco para que el border del modal ya esté visible.
  dom.modal.input.focus();
}

function showSaveModal(suggestedCode) {
  openModal('save', 'GUARDAR PARTIDA', 'FLECHAS ▲▼ PARA ELEGIR, ◄► PARA MOVERSE · ' + SAVE.CODE_LEN + ' CARACTERES (0-9/A-Z).', suggestedCode);
}

function showLoadModal() {
  openModal('load', 'CARGAR PARTIDA', 'FLECHAS ▲▼ PARA ELEGIR, ◄► PARA MOVERSE · ' + SAVE.CODE_LEN + ' CARACTERES (0-9/A-Z).');
}

function hideModal() {
  modalKind = null;
  if (dom.modal.layer) dom.modal.layer.classList.remove('is-open');
}

function showMessage(text, kind) {
  const toast = dom.toast;
  if (!toast) return;
  setText(toast, text == null ? '' : text);
  toast.className = 'sc-toast is-visible' + (kind ? ' sc-toast--' + kind : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.classList.remove('is-visible'); }, 2600);
}

function setMuted(value) {
  muted = !!value;
  setText(dom.tools.mute, muted ? '♪ OFF' : '♪ ON');
}

/* ==========================================================================
 * HUD (DOM) — se actualiza SÓLO si state.dirty
 * ========================================================================== */

function updateHUD(state) {
  const teams = state.teams || [];
  const a = teams[0] || { name: '—', score: 0 };
  const b = teams[1] || { name: '—', score: 0 };

  setText(dom.top.nameA, a.name);
  setText(dom.top.scoreA, a.score);
  setText(dom.top.nameB, b.name);
  setText(dom.top.scoreB, b.score);

  setText(dom.center.end, 'ENTRADA ' + state.end + '/' + state.maxEnds);

  const hammerIdx = state.hammer === 1 ? 1 : 0;
  const hammerName = (teams[hammerIdx] && teams[hammerIdx].short) || '—';
  const turnName = state.turn === 1 ? 'IA' : 'TÚ';
  setText(dom.center.meta, 'MARTILLO: ' + hammerName + ' · TURNO: ' + turnName);

  const aim = getAim();
  const deg = Math.round(aim.angle * 180 / Math.PI);
  setText(dom.bottom.angle, 'ÁNGULO ' + (deg >= 0 ? '+' : '') + deg + '°');
  setText(dom.bottom.power, 'POTENCIA ' + Math.round(aim.power * 100) + '%');
  setText(dom.bottom.spin, 'GIRO ' + (aim.spin >= 0 ? '+' : '') + aim.spin.toFixed(1));
  setText(dom.bottom.phase, state.sweeping ? 'BARRIENDO' : '');

  if (Number(dom.bottom.spinInput.value) !== aim.spin) {
    dom.bottom.spinInput.value = String(aim.spin);
  }
  dom.bottom.sweepButton.classList.toggle('is-held', !!state.sweeping || sweepHeld);
}

/* ==========================================================================
 * DIBUJO DEL CANVAS
 * ========================================================================== */

/** Línea discontinua horizontal/vertical genérica. */
function dashedLine(x1, y1, x2, y2, color, width, dash, gap) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width || 1;
  ctx.setLineDash([dash || 6, gap || 6]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

function drawIce() {
  // Fondo de hielo con tramado 16-bit (puntos cada 8×16 px).
  ctx.fillStyle = PALETTE.ice;
  ctx.fillRect(0, 0, FIELD.W, FIELD.H);
  ctx.fillStyle = PALETTE.iceDark;
  ctx.globalAlpha = 0.35;
  for (let y = 0; y < FIELD.H; y += 8) {
    const shift = ((y / 8) % 2) * 8;
    for (let x = 0; x < FIELD.W; x += 16) ctx.fillRect(x + shift, y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function drawLane() {
  const lw = FIELD.laneRight - FIELD.laneLeft;
  ctx.fillStyle = PALETTE.lane;
  ctx.fillRect(FIELD.laneLeft, 0, lw, FIELD.H);

  // Bordes duros del carril.
  ctx.fillStyle = PALETTE.hud;
  ctx.fillRect(FIELD.laneLeft - 3, 0, 3, FIELD.H);
  ctx.fillRect(FIELD.laneRight, 0, 3, FIELD.H);

  // Línea central discontinua.
  dashedLine(FIELD.houseX, FIELD.houseY - 80, FIELD.houseX, FIELD.throwLineY,
             PALETTE.iceDark, 1, 4, 8);

  // Línea de hog (roja) y línea de tiro (azul).
  ctx.fillStyle = PALETTE.danger;
  ctx.fillRect(FIELD.laneLeft, FIELD.hogLineY, lw, 3);
  ctx.fillStyle = PALETTE.houseBlue;
  ctx.fillRect(FIELD.laneLeft, FIELD.throwLineY, lw, 3);

  // Marcas de hog intermedias (punteadas).
  dashedLine(FIELD.laneLeft, FIELD.hogLineY + 60, FIELD.laneRight, FIELD.hogLineY + 60,
             PALETTE.iceDark, 1, 2, 6);

  // Etiquetas diminutas, estilo arcade.
  ctx.fillStyle = PALETTE.hud;
  ctx.font = '8px monospace';
  ctx.fillText('HOG', FIELD.laneLeft + 4, FIELD.hogLineY - 4);
  ctx.fillText('TIRAR', FIELD.laneLeft + 4, FIELD.throwLineY - 4);
}

function drawHouse() {
  const cx = FIELD.houseX, cy = FIELD.houseY;
  // De fuera hacia dentro para que los anillos queden concéntricos.
  // Reglamento: 12 pie azul, 8 pie blanco, 4 pie rojo, botón blanco.
  const rings = [
    { r: HOUSE_RADII[3], color: PALETTE.houseBlue },
    { r: HOUSE_RADII[2], color: PALETTE.houseWhite },
    { r: HOUSE_RADII[1], color: PALETTE.houseRed },
    { r: HOUSE_RADII[0], color: PALETTE.houseWhite }
  ];
  for (const ring of rings) {
    ctx.beginPath();
    ctx.arc(cx, cy, ring.r, 0, TAU);
    ctx.fillStyle = ring.color;
    ctx.fill();
  }
  // Contorno pixelado del anillo exterior.
  ctx.strokeStyle = PALETTE.hud;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, HOUSE_RADII[3], 0, TAU);
  ctx.stroke();

  // Cruz central (botón) en rojo reglamentario.
  ctx.fillStyle = PALETTE.houseRed;
  ctx.fillRect(cx - 1, cy - 4, 2, 8);
  ctx.fillRect(cx - 4, cy - 1, 8, 2);
}

/** Dibuja una piedra con los colores del equipo y su asa. */
function drawStone(x, y, team, isReady) {
  if (!team) return;
  const r = STONE_R;

  // Estela sutil si está en movimiento.
  if (!isReady) {
    ctx.fillStyle = 'rgba(13,27,42,0.12)';
    ctx.beginPath();
    ctx.arc(x, y + 3, r, 0, TAU);
    ctx.fill();
  }

  // En LCD de 4 tonos: J1 oscuro, J2 tono medio, asa clara en ambos.
  ctx.fillStyle = team.id === 0 ? GB.dark : GB.mid;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();

  ctx.fillStyle = GB.lightest;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.45, 0, TAU);
  ctx.fill();

  // Brillo y sombra pixelados.
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(x - r + 2, y - r + 2, 3, 3);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(x - r + 2, y + r - 3, r * 2 - 4, 2);

  if (isReady) {
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, r + 3, 0, TAU);
    ctx.stroke();
  }
}

function drawStones(state) {
  const stones = state.stones || [];
  const teams = state.teams || [];
  for (const s of stones) {
    if (!s.active) continue;
    drawStone(s.x, s.y, teams[s.team], false);
  }
}

function drawAim(state) {
  const aim = getAim();
  const sx = FIELD.houseX, sy = FIELD.throwLineY;
  const dx = Math.sin(aim.angle);
  const dy = -Math.cos(aim.angle);
  const len = 80 + aim.power * 230;
  const ex = sx + dx * len, ey = sy + dy * len;

  // Trayectoria punteada.
  dashedLine(sx, sy, ex, ey, PALETTE.accent, 2, 6, 6);

  // Punta de flecha.
  const perpX = -dy, perpY = dx;
  ctx.fillStyle = PALETTE.accent;
  ctx.beginPath();
  ctx.moveTo(ex, ey);
  ctx.lineTo(ex - dx * 10 + perpX * 5, ey - dy * 10 + perpY * 5);
  ctx.lineTo(ex - dx * 10 - perpX * 5, ey - dy * 10 - perpY * 5);
  ctx.closePath();
  ctx.fill();

  // Indicador de giro: arco curvo alrededor de la piedra lista.
  if (Math.abs(aim.spin) > 0.05) {
    const dir = aim.spin > 0 ? 1 : -1;
    ctx.save();
    ctx.strokeStyle = PALETTE.houseBlue;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, STONE_R + 8, dir > 0 ? -0.8 : 2.2,
            dir > 0 ? 1.0 : 3.8);
    ctx.stroke();
    ctx.restore();
  }

  // Piedra lista en la línea de tiro, con el color del equipo al turno.
  const teams = state.teams || [];
  drawStone(sx, sy, teams[state.turn], true);

  ctx.font = '9px monospace';
  ctx.fillStyle = PALETTE.hud;
  ctx.fillText('GIRO ' + (aim.spin >= 0 ? '+' : '') + aim.spin.toFixed(1), sx + 16, sy + 4);
}

function drawSweepFeedback(state) {
  const stones = state.stones || [];
  let target = null;
  for (const s of stones) {
    if (s.active && s.moving && (!target || s.y > target.y)) target = s;
  }
  if (!target) return;

  const t = performance.now() / 1000;
  const pulse = 0.5 + 0.5 * Math.sin(t * 10);

  // Destello ámbar en los bordes del carril.
  ctx.fillStyle = PALETTE.accent;
  ctx.globalAlpha = 0.15 + pulse * 0.18;
  ctx.fillRect(FIELD.laneLeft - 3, target.y - 26, 4, 52);
  ctx.fillRect(FIELD.laneRight, target.y - 26, 4, 52);
  ctx.globalAlpha = 1;

  // Escobillas a ambos lados de la piedra.
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 2;
  for (const side of [-1, 1]) {
    const bx = target.x + side * (STONE_R + 10);
    ctx.beginPath();
    ctx.moveTo(bx, target.y - 10);
    ctx.lineTo(bx + side * 6, target.y + 10);
    ctx.stroke();
  }

  ctx.font = '9px monospace';
  ctx.fillStyle = PALETTE.hud;
  ctx.fillText('BARRIENDO', FIELD.laneLeft + 6, Math.max(12, target.y - 18));
}

function drawCanvas(state) {
  if (!ctx) return;
  drawIce();
  drawLane();
  drawHouse();

  // La guía de apuntado sólo en la fase de apuntado.
  if (state.phase === PHASES.AIM) drawAim(state);

  drawStones(state);

  if (state.sweeping || sweepHeld) drawSweepFeedback(state);
}

/* ==========================================================================
 * API PÚBLICA
 * ========================================================================== */

/**
 * Construye todo el DOM dentro de root, registra eventos y devuelve la API.
 * @param {HTMLElement} root contenedor (#app)
 * @param {(intent:object)=>void} callback receptor de intenciones
 */
function initUI(root, onIntent) {
  rootEl = root;
  emitIntent = typeof onIntent === 'function' ? onIntent : () => {};
  // Si se reinicia, permitimos reconstruir sobre un root vacío.
  while (rootEl.firstChild) rootEl.removeChild(rootEl.firstChild);

  shell = el('div', 'sc-shell');
  buildTopbar(shell);
  buildStage(shell);
  buildBottomBar(shell);
  buildModal(shell);
  dom.toast = el('div', 'sc-toast');
  shell.append(dom.toast);

  rootEl.append(shell);
  registerInput();

  // Estado visual inicial (sin emitir intenciones).
  showMenu();
  refreshTeamSelection();
  setMuted(false);

  return {
    getCanvas,
    render,
    showMenu,
    showModeSelect,
    showTeamSelect,
    showSaveModal,
    showLoadModal,
    showMessage,
    hideModal,
    setMuted
  };
}

/** El canvas único, compartido con main.js y physics.drawFX. */
function getCanvas() { return canvas; }

/**
 * Dibuja un frame. El HUD DOM se actualiza únicamente si state.dirty.
 * main.js es responsable de poner dirty=false tras llamar a render.
 */
function render(state) {
  if (!state || !ctx) return;
  currentState = state;

  if (state.dirty) updateHUD(state);

  // Recuperación: si una carga falló, el estado sigue en MENU y debemos
  // volver a mostrar el menú en lugar de dejar el canvas vacío.
  if (activeScreen === null && state.phase === PHASES.MENU) showMenu();

  // Con una pantalla de menú activa no gastamos ciclos dibujando el hielo.
  if (activeScreen) return;
  if (!isPlaying(state.phase)) return;

  drawCanvas(state);
}



  SC16.initUI = initUI;
  SC16.getCanvas = getCanvas;
  SC16.render = render;
  SC16.showMenu = showMenu;
  SC16.showModeSelect = showModeSelect;
  SC16.showTeamSelect = showTeamSelect;
  SC16.showSaveModal = showSaveModal;
  SC16.showLoadModal = showLoadModal;
  SC16.showMessage = showMessage;
  SC16.hideModal = hideModal;
  SC16.setMuted = setMuted;
  SC16.ui = { initUI, getCanvas, render, showMenu, showModeSelect, showTeamSelect, showSaveModal, showLoadModal, showMessage, hideModal, setMuted };
})(window.SC16 || (window.SC16 = {}));
