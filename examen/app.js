/* ============================================================
   IA-Zero · lógica de la WebApp (sin frameworks, sin fetch local)
   Lee window.EXAMEN, cargado por examen-config.js antes de este archivo.
   ============================================================ */

/* ------------------------------------------------------------
   CONFIGURACIÓN DE DESPLIEGUE
   ------------------------------------------------------------
   WEBAPP_URL: URL de la WebApp de Google Apps Script (entregable de
   [c], Code.gs), terminada en /exec. Déjala vacía ("") para probar
   la interfaz en MODO DEMOSTRACIÓN: no se hace ningún fetch.
   bloquearCopia: true activa el anti-copia SOLO en el área de
   preguntas (user-select:none + bloqueo del menú contextual).
   Actívalo / desactívalo aquí según la política del examen.
   NUNCA se aplica a los campos de nombre/salón (se puede pegar).
   ------------------------------------------------------------ */
const CONFIG = {
  WEBAPP_URL: "",
  bloquearCopia: true
};

/* Clave de la cola de reintentos en localStorage (ver CONTRATO.md §5) */
const COLA_KEY = 'iazero_cola_envios';

/* window.EXAMEN es inyectado por examen-config.js */
const EXAMEN = window.EXAMEN || null;

/* Estado en memoria de la sesión */
const estado = { nombre: '', salon: '', enviando: false };

const $ = (id) => document.getElementById(id);
const esperar = (ms) => new Promise((res) => setTimeout(res, ms));

/* ============================================================
   Inicialización
   ============================================================ */
function init() {
  if (!EXAMEN || !Array.isArray(EXAMEN.preguntas) || !Array.isArray(EXAMEN.campos_identificacion)) {
    const aviso = $('aviso-config');
    if (aviso) {
      aviso.hidden = false;
      aviso.textContent = 'No se pudo cargar la configuración del examen. Verifica que examen-config.js esté junto a index.html.';
    }
    return;
  }

  aplicarTextosConfig();
  renderCamposIdentificacion();
  renderPreguntas();
  configurarAntiCopia();
  configurarEventos();
  configurarContador();
  actualizarAvisoConfig();

  /* Drenar envíos pendientes de sesiones anteriores (CONTRATO.md §5) */
  setTimeout(() => { drenarCola().catch(() => {}); }, 300);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

/* ============================================================
   Pantalla 1: identificación
   ============================================================ */
function aplicarTextosConfig() {
  const c = EXAMEN.config || {};
  if (c.titulo) $('exam-titulo').textContent = c.titulo;
  if (c.materia) $('exam-materia').textContent = c.materia;
  if (c.tema) $('exam-tema').textContent = c.tema;
  if (c.descripcion) $('exam-descripcion').textContent = c.descripcion;
  if (c.regla_local) {
    $('regla-local').textContent = c.regla_local;
    $('bloque-regla').hidden = false;
  }
}

function renderCamposIdentificacion() {
  const cont = $('campos-identificacion');
  cont.innerHTML = '';

  EXAMEN.campos_identificacion.forEach((campo) => {
    const wrap = document.createElement('div');
    wrap.className = 'campo';

    const label = document.createElement('label');
    label.className = 'campo-label';
    label.htmlFor = 'id-' + campo.id;
    label.textContent = campo.etiqueta + (campo.obligatorio ? ' *' : '');

    const input = document.createElement('input');
    input.type = campo.tipo || 'text';
    input.id = 'id-' + campo.id;
    input.name = campo.id;
    input.placeholder = campo.placeholder || '';
    input.className = 'campo-input';
    input.autocomplete = 'off';
    if (campo.obligatorio) input.required = true;

    /* Limpiar error al corregir el campo */
    input.addEventListener('input', () => {
      input.setAttribute('aria-invalid', 'false');
      input.classList.remove('invalido');
      const error = $('error-identificacion');
      if (error && error.textContent) error.textContent = '';
    });

    wrap.append(label, input);
    cont.appendChild(wrap);
  });
}

function validarIdentificacion() {
  const valores = {};
  let primeroInvalido = null;

  EXAMEN.campos_identificacion.forEach((campo) => {
    const input = $('id-' + campo.id);
    const valor = (input.value || '').trim();       // normalización con trim()
    valores[campo.id] = valor;
    const valido = valor.length > 0;

    input.setAttribute('aria-invalid', valido ? 'false' : 'true');
    input.classList.toggle('invalido', !valido);
    if (!valido && !primeroInvalido) primeroInvalido = input;
  });

  if (primeroInvalido) {
    $('error-identificacion').textContent = 'Completa todos los campos antes de continuar.';
    primeroInvalido.focus();
    return false;
  }

  $('error-identificacion').textContent = '';
  const campos = EXAMEN.campos_identificacion;
  estado.nombre = valores.nombre_completo || (campos[0] && valores[campos[0].id]) || '';
  estado.salon = valores.salon_grupo || (campos[1] && valores[campos[1].id]) || '';
  return true;
}

/* ============================================================
   Pantalla 2: preguntas
   ============================================================ */
function renderPreguntas() {
  const lista = $('lista-preguntas');
  lista.innerHTML = '';
  const total = EXAMEN.preguntas.length;

  EXAMEN.preguntas.forEach((p, idx) => {
    const numero = (p.numero !== undefined && p.numero !== null) ? p.numero : (idx + 1);

    const fieldset = document.createElement('fieldset');
    fieldset.className = 'pregunta';
    fieldset.id = 'pregunta-' + p.id;
    fieldset.dataset.id = p.id;
    fieldset.dataset.numero = String(numero);

    const legend = document.createElement('legend');
    legend.className = 'pregunta-legend';

    const badge = document.createElement('span');
    badge.className = 'numero';
    badge.textContent = String(numero);

    const meta = document.createElement('span');
    meta.className = 'pregunta-meta';
    meta.textContent = 'Pregunta ' + numero + ' de ' + total +
      (p.tipo === 'double' ? ' · Elige 2 opciones' : ' · Elige 1 opción');

    const enunciado = document.createElement('p');
    enunciado.className = 'enunciado';
    enunciado.textContent = p.enunciado || '';

    legend.append(badge, meta, enunciado);
    fieldset.appendChild(legend);

    const opciones = document.createElement('div');
    opciones.className = 'opciones';

    /* tipo "single" => radios (1 selección); "double" => checkboxes (2) */
    const tipoInput = p.tipo === 'double' ? 'checkbox' : 'radio';

    (p.opciones || []).forEach((op) => {
      const label = document.createElement('label');
      label.className = 'opcion';
      label.htmlFor = p.id + '-' + op.clave;

      const input = document.createElement('input');
      input.type = tipoInput;
      input.name = p.id;            // p. ej. name="P1"
      input.value = op.clave;       // A / B / C
      input.id = p.id + '-' + op.clave;
      input.className = 'opcion-input';
      input.addEventListener('change', () => onOpcionChange(input, p));

      const clave = document.createElement('span');
      clave.className = 'clave';
      clave.textContent = op.clave;

      const texto = document.createElement('span');
      texto.className = 'texto';
      texto.textContent = op.texto || '';

      label.append(input, clave, texto);
      opciones.appendChild(label);
    });

    fieldset.appendChild(opciones);
    lista.appendChild(fieldset);
  });
}

function onOpcionChange(input, pregunta) {
  const fieldset = $('pregunta-' + pregunta.id);

  /* Resaltado visual de las opciones elegidas (compatible con :has) */
  fieldset.querySelectorAll('.opcion').forEach((label) => {
    const inp = label.querySelector('input');
    label.classList.toggle('marcada', !!inp && inp.checked);
  });
  fieldset.classList.remove('incompleta');

  if ($('error-examen').textContent) $('error-examen').textContent = '';

  /* Límite estricto de 2 selecciones en preguntas "double" */
  if (pregunta.tipo === 'double') {
    const marcados = fieldset.querySelectorAll('input:checked');
    if (marcados.length > 2) {
      input.checked = false;
      input.closest('.opcion').classList.remove('marcada');
      anunciarLimite('Solo se pueden seleccionar 2 opciones en esta pregunta.');
    }
  }
}

let timerLimite = null;
function anunciarLimite(mensaje) {
  const el = $('mensaje-limite');
  el.textContent = mensaje;
  clearTimeout(timerLimite);
  timerLimite = setTimeout(() => { el.textContent = ''; }, 4500);
}

function validarExamen() {
  let primeraIncompleta = null;

  EXAMEN.preguntas.forEach((p) => {
    const fieldset = $('pregunta-' + p.id);
    const marcados = fieldset.querySelectorAll('input:checked');
    const requerido = p.tipo === 'double' ? 2 : 1;
    const ok = marcados.length === requerido;

    fieldset.classList.toggle('incompleta', !ok);
    if (!ok && !primeraIncompleta) primeraIncompleta = fieldset;
  });

  if (primeraIncompleta) {
    $('error-examen').textContent =
      'Responde todas las preguntas: las de una sola respuesta requieren 1 opción y las de dos requieren exactamente 2.';
    primeraIncompleta.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const primerInput = primeraIncompleta.querySelector('input');
    if (primerInput) primerInput.focus({ preventScroll: true });
    return false;
  }

  $('error-examen').textContent = '';
  return true;
}

/* Contador "1 de 10" que sigue a la pregunta visible */
function configurarContador() {
  const total = EXAMEN.preguntas.length;
  const contador = $('contador');
  const barra = $('barra-progreso');

  const actualizar = () => {
    const preguntas = Array.from(document.querySelectorAll('.pregunta'));
    let actual = 1;
    preguntas.forEach((p) => {
      if (p.getBoundingClientRect().top <= 140) {
        actual = Number(p.dataset.numero) || 1;
      }
    });
    contador.textContent = actual + ' de ' + total;
    barra.style.width = Math.round((actual / total) * 100) + '%';
  };

  actualizar();
  window.addEventListener('scroll', actualizar, { passive: true });
  window.addEventListener('resize', actualizar);
}

/* ============================================================
   Cálculo privado del puntaje y construcción del payload
   (respuestas_correctas / ia_trap_note NUNCA se muestran en la UI)
   ============================================================ */
function respuestasDelAlumno() {
  const respuestas = {};
  EXAMEN.preguntas.forEach((p) => {
    const marcados = $('pregunta-' + p.id).querySelectorAll('input:checked');
    respuestas[p.id] = Array.from(marcados).map((i) => i.value);
  });
  return respuestas;
}

function calcularPuntaje(respuestas) {
  let puntos = 0;
  EXAMEN.preguntas.forEach((p) => {
    const correctas = (p.respuestas_correctas || []).slice().sort();
    const dadas = (respuestas[p.id] || []).slice().sort();
    const coincide = correctas.length === dadas.length &&
      correctas.every((valor, i) => valor === dadas[i]);
    if (coincide) puntos += 1;
  });
  return puntos;
}

function generarEnvioId() {
  try {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
  } catch (e) { /* crypto.randomUUID puede no estar en file:// */ }
  return String(Date.now()) + '-' + Math.random().toString(36).slice(2, 10);
}

function construirPayload() {
  const respuestas = respuestasDelAlumno();
  /* Llaves exactas exigidas por CONTRATO.md §3 */
  return {
    envio_id: generarEnvioId(),
    timestamp: new Date().toISOString(),
    nombre_completo: estado.nombre,
    salon_grupo: estado.salon,
    respuestas: respuestas,
    puntaje_total: calcularPuntaje(respuestas),
    total_preguntas: EXAMEN.preguntas.length
  };
}

/* ============================================================
   Envío, cola de reintentos y verificación JSONP (CONTRATO.md §5)
   ============================================================ */
function leerCola() {
  try {
    const datos = JSON.parse(localStorage.getItem(COLA_KEY) || '[]');
    return Array.isArray(datos) ? datos : [];
  } catch (e) {
    return [];
  }
}

function guardarEnCola(payload) {
  const cola = leerCola().filter((x) => x && x.envio_id !== payload.envio_id);
  cola.push({ envio_id: payload.envio_id, payload: payload, intentos: 0 });
  localStorage.setItem(COLA_KEY, JSON.stringify(cola));
}

function quitarDeCola(envioId) {
  const cola = leerCola().filter((x) => x && x.envio_id !== envioId);
  localStorage.setItem(COLA_KEY, JSON.stringify(cola));
}

function marcarIntento(envioId) {
  const cola = leerCola().map((x) => (
    x && x.envio_id === envioId ? { ...x, intentos: (x.intentos || 0) + 1 } : x
  ));
  localStorage.setItem(COLA_KEY, JSON.stringify(cola));
}

/** Verificación JSONP de un solo intento. La función global iazeroCallback
 *  lee data.encontrado, tal como la devuelve doGet(e) en Code.gs. */
function verificarUnaVez(envioId) {
  return new Promise((resolve) => {
    let terminado = false;
    const previo = window.iazeroCallback;
    let script = null;
    let temporizador = null;

    const finalizar = (valor) => {
      if (terminado) return;
      terminado = true;
      if (temporizador) clearTimeout(temporizador);
      if (script && script.parentNode) script.parentNode.removeChild(script);
      window.iazeroCallback = previo || function () {};
      resolve(valor);
    };

    /* Callback global exigido por el protocolo */
    window.iazeroCallback = function (data) {
      finalizar(!!(data && data.encontrado === true));
    };

    script = document.createElement('script');
    script.src = CONFIG.WEBAPP_URL + '?callback=iazeroCallback&verificar=' + encodeURIComponent(envioId);
    script.onerror = () => finalizar(false);
    temporizador = setTimeout(() => finalizar(false), 2500);
    document.head.appendChild(script);
  });
}

async function verificarConPolling(envioId, intentos) {
  for (let i = 0; i < intentos; i += 1) {
    const encontrado = await verificarUnaVez(envioId);
    if (encontrado) return true;
    if (i < intentos - 1) await esperar(600);
  }
  return false;
}

/**
 * Envía el payload a la WebApp siguiendo EXACTAMENTE el protocolo del
 * CONTRATO.md §5. Se expone en window para integración / QA.
 * @param {object} payload Llaves: envio_id, timestamp, nombre_completo,
 *   salon_grupo, respuestas, puntaje_total, total_preguntas.
 * @returns {Promise<{modo:string, enviado:boolean, verificado:boolean, payload:object}>}
 */
async function enviarAGoogleSheets(payload) {
  /* Sin URL configurada: modo demostración, sin red */
  if (!CONFIG.WEBAPP_URL) {
    return { modo: 'demo', enviado: false, verificado: false, payload: payload };
  }

  const envioId = payload.envio_id;

  /* Guardar en la cola ANTES de intentar enviar */
  guardarEnCola(payload);

  let enviado = false;
  for (let intento = 0; intento < 4; intento += 1) {
    marcarIntento(envioId);
    try {
      await fetch(CONFIG.WEBAPP_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      });
      enviado = true;
      break;
    } catch (err) {
      /* Backoff exponencial: 1s, 2s, 4s */
      if (intento < 3) await esperar(1000 * Math.pow(2, intento));
    }
  }

  /* Si falló el POST, el payload permanece en la cola para el recarga */
  if (!enviado) {
    return { modo: 'real', enviado: false, verificado: false, payload: payload };
  }

  /* Confirmación por JSONP: hasta 4 intentos */
  const verificado = await verificarConPolling(envioId, 4);
  if (verificado) quitarDeCola(envioId);

  return { modo: 'real', enviado: true, verificado: verificado, payload: payload };
}

/* Exportación pública para [d]/[c] e integración */
window.enviarAGoogleSheets = enviarAGoogleSheets;

/* Drenar la cola al recargar la página */
async function drenarCola() {
  if (!CONFIG.WEBAPP_URL) return;
  const pendientes = leerCola().slice();   /* snapshot: evita reprocesar lo nuevo */
  for (const item of pendientes) {
    if (item && item.payload) {
      try { await enviarAGoogleSheets(item.payload); } catch (e) { /* sigue con el siguiente */ }
    }
  }
}

/* ============================================================
   Envío desde el formulario y pantalla final
   ============================================================ */
async function onEnviar(event) {
  event.preventDefault();
  if (estado.enviando) return;
  if (!validarExamen()) return;

  const payload = construirPayload();
  estado.enviando = true;
  $('btn-enviar').disabled = true;
  $('estado-carga').hidden = false;

  let resultado;
  try {
    resultado = await enviarAGoogleSheets(payload);
  } catch (err) {
    resultado = {
      modo: CONFIG.WEBAPP_URL ? 'real' : 'demo',
      enviado: false,
      verificado: false,
      payload: payload
    };
  } finally {
    $('estado-carga').hidden = true;
    estado.enviando = false;
  }

  mostrarPantallaFinal(resultado, payload);
}

function mostrarPantallaFinal(resultado, payload) {
  const titulo = $('titulo-final');
  const mensaje = $('mensaje-final');
  const puntaje = $('puntaje-final');

  if (resultado.modo === 'demo') {
    titulo.textContent = 'Modo demostración';
    mensaje.textContent = 'Falta configurar la URL del WebApp; revisa README.md. Tus respuestas no se enviaron.';
  } else if (resultado.verificado) {
    titulo.textContent = '¡Listo!';
    mensaje.textContent = 'Tus respuestas quedaron registradas.';
  } else if (resultado.enviado) {
    titulo.textContent = 'Respuestas enviadas';
    mensaje.textContent = 'Todo enviado; la confirmación tardará unos segundos.';
  } else {
    titulo.textContent = 'Respuestas guardadas';
    mensaje.textContent = 'No pudimos enviar tus respuestas ahora. Quedaron guardadas y se reintentarán automáticamente.';
  }

  /* El puntaje solo se revela aquí, en tono neutro */
  puntaje.textContent = 'Puntaje: ' + payload.puntaje_total + ' de ' + payload.total_preguntas;
  puntaje.hidden = false;

  mostrarPantalla('pantalla-final');
}

/* ============================================================
   Utilidades de UI
   ============================================================ */
function mostrarPantalla(id) {
  ['pantalla-inicio', 'pantalla-examen', 'pantalla-final'].forEach((pid) => {
    const el = $(pid);
    if (!el) return;
    const activa = pid === id;
    el.hidden = !activa;
    el.classList.toggle('activa', activa);
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function actualizarAvisoConfig() {
  const aviso = $('aviso-config');
  if (!CONFIG.WEBAPP_URL) {
    aviso.textContent = 'Falta configurar la URL del WebApp; revisa README.md. Puedes probar la interfaz en modo demostración.';
    aviso.hidden = false;
  } else {
    aviso.textContent = '';
    aviso.hidden = true;
  }
}

/* Anti-copia configurable: solo el área de preguntas. Nunca los campos. */
function configurarAntiCopia() {
  const area = $('pantalla-examen');
  if (!area) return;
  area.classList.toggle('area-preguntas', CONFIG.bloquearCopia);
  if (CONFIG.bloquearCopia) {
    area.addEventListener('contextmenu', (e) => e.preventDefault());
  }
}

function configurarEventos() {
  $('form-identificacion').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!validarIdentificacion()) return;
    mostrarPantalla('pantalla-examen');
  });

  $('form-examen').addEventListener('submit', onEnviar);
}
