/* Convertido a script clásico vanilla (sin módulos ES) para funcionar con file:// */
(function (SC16) {
'use strict';
/* ============================================================================
 * config.js — CONTRATO CANÓNICO (Agente Principal). NO modificar desde subagentes.
 * Stack: HTML5 + CSS3 + JavaScript vanilla (ES modules nativos).
 * ==========================================================================*/

const MODES = Object.freeze({
  FRIENDLY: 'friendly',
  LOCAL: 'local',
  WORLDCUP: 'worldcup'
});

const PHASES = Object.freeze({
  MENU: 'menu',
  MODE_SELECT: 'modeSelect',
  TEAM_SELECT: 'teamSelect',
  AIM: 'aim',
  SLIDE: 'slide',
  SWEEP: 'sweep',
  END_SCORE: 'endScore',
  MATCH_OVER: 'matchOver',
  TOURNAMENT_OVER: 'tournamentOver'
});

const MAX_ENDS = 8;
const STONES_PER_TEAM = 8;
const TOTAL_STONES = STONES_PER_TEAM * 2;
const HOUSE_RADII = Object.freeze([8, 24, 48, 72]);

const AI_PROFILES = Object.freeze({
  easy:   Object.freeze({ accuracy: 0.55, powerErr: 0.18, sweepSkill: 0.30, label: 'Fácil' }),
  normal: Object.freeze({ accuracy: 0.78, powerErr: 0.09, sweepSkill: 0.60, label: 'Normal' }),
  hard:   Object.freeze({ accuracy: 0.93, powerErr: 0.04, sweepSkill: 0.90, label: 'Difícil' })
});

/** 16 selecciones. México (id 0) por defecto. */
const TEAMS = Object.freeze([
  Object.freeze({ id: 0,  name: 'México',          short: 'MEX', c1: '#0b8f3a', c2: '#ffffff' }),
  Object.freeze({ id: 1,  name: 'Canadá',          short: 'CAN', c1: '#e02b2b', c2: '#ffffff' }),
  Object.freeze({ id: 2,  name: 'Escocia',         short: 'SCO', c1: '#1b3a8f', c2: '#ffffff' }),
  Object.freeze({ id: 3,  name: 'Suecia',          short: 'SWE', c1: '#2a6fdb', c2: '#f2c500' }),
  Object.freeze({ id: 4,  name: 'Suiza',           short: 'SUI', c1: '#e2231a', c2: '#ffffff' }),
  Object.freeze({ id: 5,  name: 'Estados Unidos',  short: 'USA', c1: '#2d4fa3', c2: '#d13434' }),
  Object.freeze({ id: 6,  name: 'Italia',          short: 'ITA', c1: '#1e8f4e', c2: '#ffffff' }),
  Object.freeze({ id: 7,  name: 'Corea del Sur',   short: 'KOR', c1: '#c8102e', c2: '#1b4fa0' }),
  Object.freeze({ id: 8,  name: 'Japón',           short: 'JPN', c1: '#bc002d', c2: '#ffffff' }),
  Object.freeze({ id: 9,  name: 'China',           short: 'CHN', c1: '#de2910', c2: '#ffde00' }),
  Object.freeze({ id: 10, name: 'Noruega',         short: 'NOR', c1: '#ba0c2f', c2: '#ffffff' }),
  Object.freeze({ id: 11, name: 'Alemania',        short: 'GER', c1: '#1a1a1a', c2: '#e6b422' }),
  Object.freeze({ id: 12, name: 'República Checa', short: 'CZE', c1: '#11457e', c2: '#d7141a' }),
  Object.freeze({ id: 13, name: 'Dinamarca',       short: 'DEN', c1: '#c60c30', c2: '#ffffff' }),
  Object.freeze({ id: 14, name: 'Australia',       short: 'AUS', c1: '#012169', c2: '#ffffff' }),
  Object.freeze({ id: 15, name: 'Finlandia',       short: 'FIN', c1: '#003580', c2: '#ffffff' })
]);

const FIELD = Object.freeze({
  W: 400, H: 720,
  laneLeft: 110, laneRight: 290,
  throwLineY: 690, houseY: 100, houseX: 200,
  stoneRadius: 10, hogLineY: 330
});

const PHYSICS = Object.freeze({
  fixedStep: 1 / 120, dtMax: 0.05,
  friction: 78, sweepFriction: 38,
  curlRate: 22, spinDecay: 0.55,
  restitution: 0.86, wallRestitution: 0.45,
  stopSpeed: 3.5, launchSpeedMin: 250, launchSpeedMax: 470
});

const SAVE = Object.freeze({
  PREFIX: 'sc16:save:', RECORDS_KEY: 'sc16:records',
  CODE_LEN: 5, PAYLOAD_DIGITS: 4, CHECK_SALT: 7
});

/* Pista en escala de grises; anillos de la casa con colores oficiales
 * (azul, blanco y rojo) según el reglamento de curling. */
const PALETTE = Object.freeze({
  ice: '#e8e8e8', iceDark: '#b4b4b4', lane: '#d2d2d2',
  houseRed: '#d63b3b', houseWhite: '#f7f7f7', houseBlue: '#2f5fb3',
  hud: '#1c1c1c', accent: '#2b2b2b', text: '#111111', danger: '#5a5a5a'
});

  SC16.MODES = MODES;
  SC16.PHASES = PHASES;
  SC16.MAX_ENDS = MAX_ENDS;
  SC16.STONES_PER_TEAM = STONES_PER_TEAM;
  SC16.TOTAL_STONES = TOTAL_STONES;
  SC16.HOUSE_RADII = HOUSE_RADII;
  SC16.AI_PROFILES = AI_PROFILES;
  SC16.TEAMS = TEAMS;
  SC16.FIELD = FIELD;
  SC16.PHYSICS = PHYSICS;
  SC16.SAVE = SAVE;
  SC16.PALETTE = PALETTE;
})(window.SC16 || (window.SC16 = {}));
