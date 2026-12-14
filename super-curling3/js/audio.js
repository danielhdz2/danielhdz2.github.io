/* Convertido a script clásico vanilla (sin módulos ES) para funcionar con file:// */
(function (SC16) {
'use strict';
/* ============================================================================
 * audio.js — SFX sintéticos con Web Audio puro (Subagente 4)
 * Sin archivos de sonido. AudioContext lazy (prefijo webkit), master gain,
 * ruido blanco generado una vez. Nodos por evento, desconectados en onended.
 * Nunca lanza y es Node-safe (no toca window si no existe).
 * ==========================================================================*/

const VOLUME = 0.35;
let ctx = null;
let master = null;
let noiseBuffer = null;
let muted = false;

/** Constructor del contexto, con prefijo webkit. Devuelve null en Node. */
function contextCtor() {
  if (typeof window === 'undefined') return null;
  return window.AudioContext || window.webkitAudioContext || null;
}

/**
 * Crea el contexto solo cuando se necesita (o lo reanuda si está suspendido).
 * Nunca propaga errores: si el navegador no ofrece audio, devuelve null.
 */
function ensureAudio() {
  if (ctx) {
    try { if (ctx.state === 'suspended' && ctx.resume) ctx.resume(); } catch (_) { /* no-op */ }
    return ctx;
  }
  const AC = contextCtor();
  if (!AC) return null;
  try {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : VOLUME;
    master.connect(ctx.destination);

    // Ruido blanco compartido, generado una sola vez.
    const len = Math.max(1, (ctx.sampleRate * 0.5) | 0);
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return ctx;
  } catch (_) {
    ctx = null; master = null; noiseBuffer = null;
    return null;
  }
}

/** Inicialización explícita (llamada desde un gesto del usuario). */
function initAudio() {
  return ensureAudio();
}

function setMuted(value) {
  muted = !!value;
  if (master && ctx) {
    try {
      master.gain.setTargetAtTime(muted ? 0 : VOLUME, ctx.currentTime, 0.01);
    } catch (_) { /* no-op */ }
  }
}

function isMuted() {
  return muted;
}

/** Oscilador con envolvente y deslizamiento opcional de frecuencia. */
function tone(freq, dur, type, vol, endFreq) {
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t + dur);
  g.gain.setValueAtTime(Math.max(0.0001, vol), t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g);
  g.connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
  osc.onended = function () {
    try { osc.disconnect(); g.disconnect(); } catch (_) { /* no-op */ }
  };
}

/** Ráfaga de ruido filtrado (swoosh / golpe). */
function burst(dur, vol, type, freq) {
  if (!noiseBuffer) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(Math.max(0.0001, vol), t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter);
  filter.connect(g);
  g.connect(master);
  src.start(t);
  src.stop(t + dur);
  src.onended = function () {
    try { src.disconnect(); filter.disconnect(); g.disconnect(); } catch (_) { /* no-op */ }
  };
}

/**
 * Reproduce un efecto por nombre: launch|collide|score|impact|ui.
 * Crea el contexto perezosamente y jamás lanza excepciones.
 */
function playSfx(name) {
  if (muted) return;
  if (!ensureAudio()) return;
  try {
    switch (name) {
      case 'launch':
        // Deslizamiento de hielo: ruido filtrado + tono que sube.
        burst(0.22, 0.20, 'bandpass', 900);
        tone(180, 0.20, 'triangle', 0.12, 420);
        break;
      case 'collide':
        // Chasquido de piedras: clic seco + cuerpo metálico.
        burst(0.07, 0.28, 'highpass', 1800);
        tone(760, 0.09, 'square', 0.09, 300);
        break;
      case 'impact':
        // Golpe de pared: thud grave, sin ruido agudo (evita fatiga).
        burst(0.10, 0.16, 'lowpass', 500);
        tone(150, 0.14, 'sine', 0.12, 70);
        break;
      case 'score':
        // Pequeño arpeggio deTriada al anotar.
        tone(523.25, 0.14, 'triangle', 0.11);
        tone(659.25, 0.14, 'triangle', 0.10);
        tone(783.99, 0.24, 'triangle', 0.10);
        break;
      case 'ui':
        // Blip de menú.
        tone(880, 0.06, 'square', 0.07, 1200);
        break;
      default:
        break;
    }
  } catch (_) { /* audio nunca rompe el juego */ }
}

  SC16.ensureAudio = ensureAudio;
  SC16.initAudio = initAudio;
  SC16.setMuted = setMuted;
  SC16.isMuted = isMuted;
  SC16.playSfx = playSfx;
  SC16.audio = { ensureAudio, initAudio, setMuted, isMuted, playSfx };
})(window.SC16 || (window.SC16 = {}));
