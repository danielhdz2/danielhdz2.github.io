/* Convertido a script clásico vanilla (sin módulos ES) para funcionar con file:// */
(function (SC16) {
'use strict';
/* ============================================================================
 * storage.js — SUBAGENTE 2 (Storage & Client Safety)
 * JavaScript vanilla · ES modules · sin dependencias · SIN DOM.
 *
 * CÓDIGO DE 5 CARACTERES ALFANUMÉRICOS (base36: 0-9, A-Z):
 *   bits 0..1 modo | 2..4 scoreA | 5..7 scoreB | 8..10 endMinus1
 *   bit 11 hammer | bit 12 wcPhase
 *   payload = mode | scoreA<<2 | scoreB<<5 | endMinus1<<8 | hammer<<11 | wcPhase<<12
 *   código  = payload en base36 (4 chars) + carácter de control en base36
 *   El usuario puede elegir CUALQUIER combinación de 5 letras/números: esos
 *   códigos se guardan como alias (custom:true) y cargan por clave + checksum.
 *   Se mantienen los códigos numéricos antiguos por retrocompatibilidad.
 *
 * DECISIONES:
 *  - Colisiones: SE SOBRESCRIBE la clave (setItem simple, última escritura gana).
 *  - checksum = FNV-1a 32 bits en hex (offset 0x811c9dc5, primo 0x01000193)
 *    sobre JSON.stringify({ essential, state }); se usa charCodeAt (UTF-16),
 *    idéntico al guardar y al verificar. Si está presente y no coincide ⇒ CORRUPTO.
 *  - forcedCode se acepta sólo si es "plenamente válido": formato + dígito de
 *    control + payload 13 bits. Si no, se usa encodeState(state).
 *  - Toda lectura/escritura de localStorage va en try/catch; sin eval, sin DOM,
 *    sin NaN/Infinity en la salida y sin claves __proto__/constructor/prototype.
 * ==========================================================================*/

const { SAVE, MODES, PHASES, TOTAL_STONES, MAX_ENDS, TEAMS } = SC16;
const { essentialSummary } = SC16;

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const CODE_RE = /^[0-9A-Z]{5}$/;
const FOUR_RE = /^[0-9A-Z]{4}$/;
const LEGACY_CODE_RE = /^\d{5}$/;
const LEGACY_FOUR_RE = /^\d{4}$/;
const HEX_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MODE_LIST = [MODES.FRIENDLY, MODES.LOCAL, MODES.WORLDCUP];
const PHASE_SET = new Set(Object.values(PHASES));
const PROFILE_SET = new Set(['easy', 'normal', 'hard']);
const SUMMARY_KEYS = ['mode', 'scoreA', 'scoreB', 'endMinus1', 'hammer', 'wcPhase'];
const MAX_RECORDS = 20;
const TEAM_MAX = TEAMS.length - 1;

/* ---------------------------------- utils --------------------------------- */

function clampInt(v, lo, hi, fb = lo) {
  try {
    const n = Number(v);
    if (!Number.isFinite(n)) return fb;
    const i = Math.trunc(n);
    return i < lo ? lo : i > hi ? hi : i;
  } catch (_) { return fb; }
}

function clampNum(v, lo, hi, fb = 0) {
  try {
    const n = Number(v);
    if (!Number.isFinite(n)) return fb;
    return n < lo ? lo : n > hi ? hi : n;
  } catch (_) { return fb; }
}

/** Texto sin HTML, sin controles y sin claves peligrosas incrustadas. */
function cleanText(v, max = 80) {
  if (typeof v !== 'string') return '';
  return v.replace(/[<>&"'`\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ').trim().slice(0, max);
}

function nowISO() {
  try { return new Date().toISOString(); } catch (_) { return ''; }
}

function safeStringify(v) {
  try { return JSON.stringify(v); } catch (_) { return ''; }
}

/** FNV-1a 32-bit → 8 hex en minúsculas. */
function fnv1a32(str) {
  let h = 0x811c9dc5;
  const s = typeof str === 'string' ? str : '';
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/* ---------------------------- localStorage seguro -------------------------- */

function ls() {
  try {
    if (typeof localStorage === 'undefined' || !localStorage) return null;
    return localStorage;
  } catch (_) { return null; }
}

function lsGet(key) {
  try { const s = ls(); return s ? s.getItem(key) : null; } catch (_) { return null; }
}

function isQuota(e) {
  if (!e) return false;
  return e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 || e.code === 1014;
}

function lsSet(key, value) {
  const s = ls();
  if (!s) return { ok: false, quota: false };
  try { s.setItem(key, value); return { ok: true }; }
  catch (e) { return { ok: false, quota: isQuota(e) }; }
}

/* ------------------------------- código ----------------------------------- */

/** Normaliza a 5 caracteres MAYúsculos [0-9A-Z]; null si no es válido. */
function normCode(v) {
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) return null;
    const s = String(v);
    return LEGACY_CODE_RE.test(s) ? s : null;
  }
  if (typeof v !== 'string') return null;
  const s = v.toUpperCase();
  return CODE_RE.test(s) ? s : null;
}

function toBase36(n, len) {
  let s = '';
  let v = Math.max(0, Math.floor(n));
  do { s = ALPHABET[v % 36] + s; v = Math.floor(v / 36); } while (v > 0);
  return s.padStart(len, '0');
}

function fromBase36(s) {
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const d = ALPHABET.indexOf(s.charAt(i));
    if (d < 0) return NaN;
    n = n * 36 + d;
  }
  return n;
}

function summaryFromPayload(payload) {
  return {
    mode: payload & 3,
    scoreA: (payload >> 2) & 7,
    scoreB: (payload >> 5) & 7,
    endMinus1: (payload >> 8) & 7,
    hammer: (payload >> 11) & 1,
    wcPhase: (payload >> 12) & 1
  };
}

/** Carácter de control base36 sobre 4 caracteres (legacy: número → carácter). */
function computeCheckDigit(fourDigits) {
  let s = '';
  if (typeof fourDigits === 'string') s = fourDigits.toUpperCase();
  else if (typeof fourDigits === 'number' && Number.isFinite(fourDigits)) {
    const n = Math.trunc(fourDigits);
    if (n >= 0 && n <= 9999) s = String(n).padStart(SAVE.PAYLOAD_DIGITS, '0');
  }
  if (!FOUR_RE.test(s)) return '0';
  let sum = SAVE.CHECK_SALT;
  for (let i = 0; i < SAVE.PAYLOAD_DIGITS; i++) sum += ALPHABET.indexOf(s.charAt(i)) * (i + 1);
  return ALPHABET[sum % 36];
}

function isValidCode(v) {
  return normCode(v) !== null;
}

/** Nunca lanza: cualquier fallo devuelve '00000'. */
function encodeState(state) {
  try {
    const es = essentialSummary(state);
    if (!es || typeof es !== 'object') return '00000';
    const mode = clampInt(es.mode, 0, 3, 0) & 3;
    const a = clampInt(es.scoreA, 0, 7, 0) & 7;
    const b = clampInt(es.scoreB, 0, 7, 0) & 7;
    const e = clampInt(es.endMinus1, 0, 7, 0) & 7;
    const h = es.hammer === 1 ? 1 : 0;
    const w = es.wcPhase === 1 ? 1 : 0;
    const payload = mode | (a << 2) | (b << 5) | (e << 8) | (h << 11) | (w << 12);
    const four = toBase36(payload, SAVE.PAYLOAD_DIGITS);
    return four + computeCheckDigit(four);
  } catch (_) { return '00000'; }
}

/** Resumen esencial o null. Acepta base36 nuevo y códigos numéricos legacy. */
function decodeCode(code) {
  const s = normCode(code);
  if (!s) return null;
  const four = s.slice(0, SAVE.PAYLOAD_DIGITS);
  if (s.charAt(SAVE.PAYLOAD_DIGITS) === computeCheckDigit(four)) {
    const payload = fromBase36(four);
    if (Number.isFinite(payload) && payload >= 0 && payload <= 8191) return summaryFromPayload(payload);
  }
  // Retrocompatibilidad: códigos de 5 dígitos con checksum decimal antiguo.
  if (LEGACY_CODE_RE.test(s)) {
    const oldFour = s.slice(0, SAVE.PAYLOAD_DIGITS);
    let sum = SAVE.CHECK_SALT;
    for (let i = 0; i < SAVE.PAYLOAD_DIGITS; i++) sum += Number(oldFour.charAt(i)) * (i + 1);
    if (sum % 10 === Number(s.charAt(SAVE.PAYLOAD_DIGITS))) {
      const payload = Number(oldFour);
      if (Number.isFinite(payload) && payload <= 8191) return summaryFromPayload(payload);
    }
  }
  return null;
}

/* ----------------------------- sanitización ------------------------------- */

/** Copia genérica y segura: sin prototipos extraños, sin HTML, profundidad limitada. */
function safeLoose(v, depth = 0) {
  if (v === null || v === undefined) return null;
  const t = typeof v;
  if (t === 'number') return Number.isFinite(v) ? clampNum(v, -1e9, 1e9, 0) : 0;
  if (t === 'string') return cleanText(v, 120);
  if (t === 'boolean') return v;
  if (t === 'object' && depth < 3) {
    try {
      if (Array.isArray(v)) {
        const out = [];
        for (let i = 0; i < Math.min(v.length, 32); i++) out.push(safeLoose(v[i], depth + 1));
        return out;
      }
      const out = {};
      let n = 0;
      for (const k of Object.keys(v)) {
        if (BAD_KEYS.has(k) || n >= 24) continue;
        try { out[k] = safeLoose(v[k], depth + 1); n++; } catch (_) { /* clave omitida */ }
      }
      return out;
    } catch (_) { return null; }
  }
  return null;
}

function safeArray(v, max = 32) {
  if (!Array.isArray(v)) return [];
  const out = [];
  for (let i = 0; i < Math.min(v.length, max); i++) out.push(safeLoose(v[i]));
  return out;
}

function sanitizeEssential(v, fb) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return fb;
  return {
    mode: clampInt(v.mode, 0, 3, 0),
    scoreA: clampInt(v.scoreA, 0, 7, 0),
    scoreB: clampInt(v.scoreB, 0, 7, 0),
    endMinus1: clampInt(v.endMinus1, 0, 7, 0),
    hammer: clampInt(v.hammer, 0, 1, 0),
    wcPhase: clampInt(v.wcPhase, 0, 1, 0)
  };
}

function sanitizeTeam(raw, idx, mode) {
  const o = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
  const id = clampInt(o.id, 0, TEAM_MAX, idx);
  const base = TEAMS[id] || TEAMS[0];
  const humanDefault = idx === 0 ? true : mode === MODES.LOCAL;
  return {
    id,
    name: (typeof o.name === 'string' && o.name.trim()) ? cleanText(o.name, 40) : base.name,
    short: (typeof o.short === 'string' && o.short.trim()) ? cleanText(o.short, 8) : base.short,
    c1: (typeof o.c1 === 'string' && HEX_RE.test(o.c1)) ? o.c1 : base.c1,
    c2: (typeof o.c2 === 'string' && HEX_RE.test(o.c2)) ? o.c2 : base.c2,
    score: clampInt(o.score, 0, 99, 0),
    isHuman: typeof o.isHuman === 'boolean' ? o.isHuman : humanDefault
  };
}

function sanitizeStone(raw, i) {
  const o = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
  return {
    id: i, // id canónico por posición: 0..TOTAL_STONES-1
    team: clampInt(o.team, 0, 1, 0),
    x: clampNum(o.x, -1000, 1000, 0),
    y: clampNum(o.y, -1000, 1000, 0),
    vx: clampNum(o.vx, -2000, 2000, 0),
    vy: clampNum(o.vy, -2000, 2000, 0),
    spin: clampNum(o.spin, -20, 20, 0),
    active: o.active === true,
    moving: o.moving === true
  };
}

function sanitizeWc(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const champ = (raw.champ === null || raw.champ === undefined || raw.champ === '')
    ? null
    : (typeof raw.champ === 'number' && Number.isFinite(raw.champ))
      ? clampInt(raw.champ, 0, TEAM_MAX, 0)
      : null;
  return {
    round: clampInt(raw.round, 0, 3, 0),
    bracket: safeArray(raw.bracket),
    winners: safeArray(raw.winners),
    playerTeam: clampInt(raw.playerTeam, 0, TEAM_MAX, 0),
    champ
  };
}

function sanitizeAim(raw) {
  const o = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
  return {
    angle: clampNum(o.angle, -360, 360, 0),
    power: clampNum(o.power, 0, 1, 0.6),
    spin: clampNum(o.spin, -1, 1, 0)
  };
}

function sanitizeLastEnd(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  return {
    winner: (raw.winner === null || raw.winner === undefined) ? null : clampInt(raw.winner, 0, 1, 0),
    scores: safeArray(raw.scores, 2),
    hammer: clampInt(raw.hammer, 0, 1, 0)
  };
}

/** Estado nuevo, con claves fijas y valores finitos; nunca propaga objetos del JSON. */
function sanitizeState(raw) {
  const o = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
  const mode = MODE_LIST.indexOf(o.mode) >= 0 ? o.mode : null;
  const teamsRaw = Array.isArray(o.teams) && o.teams.length === 2 ? o.teams : [null, null];
  const stones = [];
  for (let i = 0; i < TOTAL_STONES; i++) {
    stones.push(sanitizeStone(Array.isArray(o.stones) ? o.stones[i] : null, i));
  }
  return {
    v: 1,
    mode,
    phase: PHASE_SET.has(o.phase) ? o.phase : PHASES.MENU,
    end: clampInt(o.end, 1, MAX_ENDS, 1),
    maxEnds: clampInt(o.maxEnds, 1, MAX_ENDS, MAX_ENDS),
    stonesThrown: clampInt(o.stonesThrown, 0, TOTAL_STONES, 0),
    hammer: o.hammer === 1 ? 1 : 0,
    turn: o.turn === 1 ? 1 : 0,
    teams: [sanitizeTeam(teamsRaw[0], 0, mode), sanitizeTeam(teamsRaw[1], 1, mode)],
    aiProfile: (typeof o.aiProfile === 'string' && PROFILE_SET.has(o.aiProfile)) ? o.aiProfile : 'normal',
    wc: sanitizeWc(o.wc),
    stones,
    lastEnd: sanitizeLastEnd(o.lastEnd),
    message: cleanText(o.message, 200),
    aim: sanitizeAim(o.aim),
    sweeping: o.sweeping === true,
    dirty: true
  };
}

function sameSummary(a, b) {
  if (!a || !b) return false;
  for (const k of SUMMARY_KEYS) {
    const x = a[k], y = b[k];
    if (!Number.isFinite(x) || !Number.isFinite(y) || (x | 0) !== (y | 0)) return false;
  }
  return true;
}

/* ------------------------------- guardados -------------------------------- */

function saveGame(state, forcedCode) {
  const forced = normCode(forcedCode);
  let code;
  let custom = false;
  if (forced) {
    code = forced;
    custom = !decodeCode(forced); // cualquier combinación 0-9/A-Z válida se usa como alias
  } else {
    code = encodeState(state);
  }
  try {
    const essential = essentialSummary(state);
    if (!essential || typeof essential !== 'object') return { ok: false, code, reason: 'ESTADO_INVALIDO' };
    const serialized = JSON.stringify({ essential, state });
    const record = {
      code,
      custom,
      checksum: fnv1a32(serialized),
      savedAt: nowISO(),
      essential,
      state
    };
    const res = lsSet(SAVE.PREFIX + code, JSON.stringify(record));
    if (!res.ok) return { ok: false, code, reason: res.quota ? 'ALMACENAMIENTO_LLENO' : 'ERROR' };
    return { ok: true, code };
  } catch (e) {
    return { ok: false, code, reason: isQuota(e) ? 'ALMACENAMIENTO_LLENO' : 'ESTADO_INVALIDO' };
  }
}

function loadGame(code) {
  const s = normCode(code);
  if (!s) return { ok: false, reason: 'CODIGO_INVALIDO' };
  const decoded = decodeCode(s);
  const raw = lsGet(SAVE.PREFIX + s);
  if (raw === null) return { ok: false, reason: 'NO_ENCONTRADO' };

  let obj;
  try { obj = JSON.parse(raw); } catch (_) { return { ok: false, reason: 'CORRUPTO' }; }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, reason: 'CORRUPTO' };
  if (typeof obj.code === 'string' && normCode(obj.code) !== s) return { ok: false, reason: 'CORRUPTO' };
  if (!obj.state || typeof obj.state !== 'object' || Array.isArray(obj.state)) {
    return { ok: false, reason: 'CORRUPTO' };
  }
  if (typeof obj.checksum === 'string' &&
      obj.checksum !== fnv1a32(safeStringify({ essential: obj.essential, state: obj.state }))) {
    return { ok: false, reason: 'CORRUPTO' };
  }

  const state = sanitizeState(obj.state);
  if (decoded) {
    if (!sameSummary(essentialSummary(state), decoded)) return { ok: false, reason: 'ESTADO_INVALIDO' };
  } else if (obj.custom !== true) {
    return { ok: false, reason: 'CODIGO_INVALIDO' };
  }
  return { ok: true, state, code: s };
}

function deleteSave(code) {
  const norm = normCode(code);
  if (!norm) return false;
  try {
    const s = ls();
    if (!s) return false;
    s.removeItem(SAVE.PREFIX + norm);
    return true;
  } catch (_) { return false; }
}

/** Sólo metadatos: NUNCA devuelve el estado completo. */
function listSaves() {
  const out = [];
  try {
    const s = ls();
    if (!s) return out;
    for (let i = 0; i < s.length; i++) {
      let key;
      try { key = s.key(i); } catch (_) { continue; }
      if (typeof key !== 'string' || key.indexOf(SAVE.PREFIX) !== 0) continue;
      let raw;
      try { raw = s.getItem(key); } catch (_) { continue; }
      if (raw === null) continue;
      let obj;
      try { obj = JSON.parse(raw); } catch (_) { continue; }
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) continue;
      const suffix = key.slice(SAVE.PREFIX.length);
      const code = normCode(obj.code) || normCode(suffix);
      if (!code) continue;
      out.push({
        code,
        savedAt: typeof obj.savedAt === 'string' ? cleanText(obj.savedAt, 40) : '',
        essential: sanitizeEssential(obj.essential, decodeCode(code))
      });
    }
  } catch (_) { /* lista vacía ante cualquier fallo */ }
  return out;
}

/* --------------------------------- récords -------------------------------- */

function getRecords() {
  try {
    const raw = lsGet(SAVE.RECORDS_KEY);
    if (raw === null) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out = [];
    for (let i = 0; i < Math.min(parsed.length, MAX_RECORDS); i++) {
      const r = parsed[i];
      if (r && typeof r === 'object' && !Array.isArray(r)) out.push(safeLoose(r));
    }
    return out;
  } catch (_) { return []; }
}

/** Máximo 20, más reciente primero (unshift). */
function saveRecord(record) {
  try {
    if (!record || typeof record !== 'object' || Array.isArray(record)) return false;
    const rec = safeLoose(record);
    if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return false;
    if (typeof rec.savedAt !== 'string' || !rec.savedAt) rec.savedAt = nowISO();
    const arr = getRecords();
    arr.unshift(rec);
    if (arr.length > MAX_RECORDS) arr.length = MAX_RECORDS;
    return lsSet(SAVE.RECORDS_KEY, JSON.stringify(arr)).ok;
  } catch (_) { return false; }
}

/** Borra ÚNICAMENTE nuestras claves (prefijo de guardado + récords). */
function clearAll() {
  let ok = true;
  try {
    const s = ls();
    if (!s) return false;
    const keys = [];
    for (let i = 0; i < s.length; i++) {
      try {
        const k = s.key(i);
        if (typeof k === 'string' && (k.indexOf(SAVE.PREFIX) === 0 || k === SAVE.RECORDS_KEY)) keys.push(k);
      } catch (_) { ok = false; }
    }
    for (const k of keys) {
      try { s.removeItem(k); } catch (_) { ok = false; }
    }
  } catch (_) { ok = false; }
  return ok;
}

  SC16.computeCheckDigit = computeCheckDigit;
  SC16.isValidCode = isValidCode;
  SC16.encodeState = encodeState;
  SC16.decodeCode = decodeCode;
  SC16.saveGame = saveGame;
  SC16.loadGame = loadGame;
  SC16.deleteSave = deleteSave;
  SC16.listSaves = listSaves;
  SC16.getRecords = getRecords;
  SC16.saveRecord = saveRecord;
  SC16.clearAll = clearAll;
  SC16.storage = { computeCheckDigit, isValidCode, encodeState, decodeCode, saveGame, loadGame, deleteSave, listSaves, getRecords, saveRecord, clearAll };
})(window.SC16 || (window.SC16 = {}));
