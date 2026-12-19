/**
 * IA-Zero — Endpoint de Google Apps Script (agente [c])
 * ---------------------------------------------------------------------------
 * Recibe el payload JSON que envía app.js mediante POST (mode:'no-cors',
 * Content-Type: text/plain;charset=utf-8), corrige en el SERVIDOR y escribe
 * una fila por envío en Google Sheets.
 *
 * Fuente de verdad: CONTRATO.md (apartados 3, 4 y 5).
 *
 * Nota de red: el POST usa `mode:'no-cors'` para que el navegador no bloquee
 * la petición cross-origin; eso hace que la respuesta sea "opaca" y el
 * frontend NO pueda leerla. Por eso la confirmación se obtiene después con
 * una petición GET tipo JSONP (?callback=...&verificar=<envio_id>), que
 * ContentService sirve como application/javascript y no requiere CORS.
 */

// ===========================================================================
// CONFIGURACIÓN DEL DESPLIEGUE
// ===========================================================================

// Pegar aquí el ID del Google Sheet (el texto largo de la URL del documento).
// Si queda vacío, doPost/doGet responden con un error explícito y legible.
const SPREADSHEET_ID = '';

// Nombre de la pestaña donde se escriben las respuestas.
const SHEET_NAME = 'Respuestas';

/**
 * DEBE sincronizarse con examen-config.json.
 * Fuente de verdad: las `respuestas_correctas` de [a] (el agente redactor).
 * 7 preguntas "single" (1 correcta) y 3 "double" (P4, P8, P10, 2 correctas).
 * AJUSTAR ESTOS VALORES al publicar; el cliente nunca es fuente de verdad.
 */
const RESPUESTAS_CORRECTAS = {
  P1: ['A'],       // single
  P2: ['A'],       // single
  P3: ['A'],       // single
  P4: ['A', 'B'],  // double
  P5: ['A'],       // single
  P6: ['A'],       // single
  P7: ['A'],       // single
  P8: ['A', 'C'],  // double
  P9: ['A'],       // single
  P10: ['A', 'C']  // double
};

// Orden EXACTO de columnas (CONTRATO.md apartado 4): 4 + 10 + 10 + 2 = 26.
const HEADERS = buildHeaders();

// ===========================================================================
// HELPERS
// ===========================================================================

/** Construye los 26 encabezados en el orden definido por el contrato. */
function buildHeaders() {
  const h = ['Timestamp', 'Nombre_Completo', 'Salon_Grupo', 'Envio_ID'];
  for (let i = 1; i <= 10; i++) h.push('P' + i + '_Respuesta');
  for (let i = 1; i <= 10; i++) h.push('P' + i + '_EsCorrecta');
  h.push('Puntaje_Total', 'Total_Preguntas');
  return h; // 4 + 10 + 10 + 2 = 26
}

/** Devuelve una respuesta ContentService con MIME JSON. */
function jsonOutput(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Respuesta de error uniforme y legible para depuración. */
function respuestaError(mensaje) {
  return jsonOutput({ ok: false, error: mensaje });
}

/**
 * Compara dos conjuntos de claves de opción: mismo tamaño e idénticos
 * elementos, sin importar el orden (y normalizando mayúsculas/espacios).
 */
function mismosElementos(a, b) {
  function limpio(arr) {
    if (!Array.isArray(arr)) return [];
    return arr
      .map(function (x) { return String(x).trim().toUpperCase(); })
      .filter(function (x) { return x !== ''; })
      .sort();
  }
  const A = limpio(a);
  const B = limpio(b);
  if (A.length !== B.length) return false;
  for (let i = 0; i < A.length; i++) {
    if (A[i] !== B[i]) return false;
  }
  return true;
}

/** Abre (o crea) la hoja de respuestas. Lanza si SPREADSHEET_ID está vacío. */
function obtenerHoja() {
  if (!SPREADSHEET_ID || String(SPREADSHEET_ID).trim() === '') {
    throw new Error('SPREADSHEET_ID vacío: pegar el ID del Google Sheet en la CONFIGURACIÓN de Code.gs.');
  }
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);
  return sheet;
}

/** Crea encabezados, fila congelada y formato simple (formato a prueba de fallos). */
function asegurarEncabezados(sheet) {
  if (sheet.getLastRow() !== 0) return; // ya inicializada

  sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);

  // El formato es cosmético: si falla, no debe impedir el guardado del envío.
  try {
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.setColumnWidth(1, 170);            // Timestamp
    sheet.setColumnWidths(2, 2, 180);        // Nombre_Completo, Salon_Grupo
    sheet.setColumnWidth(4, 200);            // Envio_ID
    sheet.setColumnWidths(5, 10, 110);       // P1..P10_Respuesta
    sheet.setColumnWidths(15, 10, 110);      // P1..P10_EsCorrecta
    sheet.setColumnWidth(25, 120);           // Puntaje_Total
    sheet.setColumnWidth(26, 140);           // Total_Preguntas
  } catch (fmtErr) {
    // Intencionalmente ignorado: el contrato de datos no depende del formato.
  }
}

/** Busca un envio_id en la columna 4 (Envio_ID); usado por la verificación. */
function buscarEnvioId(envioId) {
  if (!SPREADSHEET_ID || String(SPREADSHEET_ID).trim() === '') return false;
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet || sheet.getLastRow() < 2) return false;

  const valores = sheet.getRange(2, 4, sheet.getLastRow() - 1, 1).getValues();
  const buscado = String(envioId);
  for (let i = 0; i < valores.length; i++) {
    if (String(valores[i][0]) === buscado) return true;
  }
  return false;
}

// ===========================================================================
// POST — recepción y guardado del envío
// ===========================================================================

function doPost(e) {
  // Manejo global: NUNCA lanzar una excepción sin respuesta.
  try {
    // 1) Configuración: error explícito si el ID no fue configurado.
    if (!SPREADSHEET_ID || String(SPREADSHEET_ID).trim() === '') {
      return respuestaError('SPREADSHEET_ID vacío: pegar el ID del Google Sheet en la CONFIGURACIÓN de Code.gs.');
    }

    // 2) Leer y parsear el texto recibido (enviado como text/plain).
    let payload;
    try {
      const contents = e && e.postData && e.postData.contents;
      if (!contents) {
        return jsonOutput({ ok: false, error: 'Sin payload' });
      }
      payload = JSON.parse(contents);
    } catch (parseErr) {
      return jsonOutput({ ok: false, error: 'JSON inválido: ' + parseErr.message });
    }
    if (!payload || typeof payload !== 'object') {
      return jsonOutput({ ok: false, error: 'Sin payload' });
    }

    // 3) Leer EXACTAMENTE las llaves del CONTRATO (apartado 3).
    const envioId = payload.envio_id;
    const nombre = typeof payload.nombre_completo === 'string' ? payload.nombre_completo.trim() : '';
    const salon = typeof payload.salon_grupo === 'string' ? payload.salon_grupo.trim() : '';
    const respuestas = (payload.respuestas && typeof payload.respuestas === 'object') ? payload.respuestas : {};
    // Se lee, pero NO se confía en él: se recalcula en servidor (paso 7b/7c).
    const puntajeDelCliente = payload.puntaje_total; // solo informativo; se descarta

    // 4) Validar campos obligatorios.
    if (!nombre || !salon) {
      return respuestaError('Faltan datos obligatorios: nombre_completo y salon_grupo no pueden estar vacíos.');
    }

    // 5) Timestamp: usar el del cliente si es válido, si no, generarlo en servidor.
    let timestamp = payload.timestamp;
    if (typeof timestamp !== 'string' || timestamp.trim() === '' || isNaN(Date.parse(timestamp))) {
      timestamp = new Date().toISOString();
    }

    // 6) Abrir/crear hoja y asegurar encabezados.
    const sheet = obtenerHoja();
    asegurarEncabezados(sheet);

    // 7) Construir la fila de 26 elementos EN EL MISMO ORDEN que HEADERS.
    const fila = [timestamp, nombre, salon, envioId]; // 4 Columnas bases

    // 7a) P1_Respuesta .. P10_Respuesta: claves unidas con coma; vacío si no hay.
    for (let i = 1; i <= 10; i++) {
      const clave = 'P' + i;
      const dados = respuestas[clave];
      fila.push(Array.isArray(dados) && dados.length > 0 ? dados.join(',') : '');
    }

    // 7b) Corrección en SERVIDOR (no se confía en el cliente) y puntaje servidor.
    //     Se comparan conjuntos: mismo tamaño e idénticos elementos, orden no importa.
    let puntajeServidor = 0;
    for (let i = 1; i <= 10; i++) {
      const clave = 'P' + i;
      const correctas = RESPUESTAS_CORRECTAS[clave] || [];
      const esCorrecta = mismosElementos(respuestas[clave], correctas);
      if (esCorrecta) puntajeServidor++;
      fila.push(esCorrecta); // true / false → Sheets lo muestra TRUE / FALSE
    }

    // 7c) Puntaje calculado en servidor (SOBREESCRIBE el que mandó el cliente).
    fila.push(puntajeServidor);

    // 7d) Total_Preguntas: el informado por el cliente, con seguro por si falta.
    const total = (typeof payload.total_preguntas === 'number' && isFinite(payload.total_preguntas))
      ? payload.total_preguntas
      : Object.keys(RESPUESTAS_CORRECTAS).length;
    fila.push(total);

    // fila.length === 26 (4 + 10 + 10 + 1 + 1)
    sheet.appendRow(fila);

    // 8) Respuesta (nota: con no-cors el cliente no la lee; por eso está doGet).
    return jsonOutput({ ok: true, envio_id: envioId });

  } catch (err) {
    return respuestaError('Error al procesar el envío: ' + (err && err.message ? err.message : String(err)));
  }
}

// ===========================================================================
// GET — diagnóstico (?ping=1) y verificación JSONP (?callback=...&verificar=...)
// ===========================================================================

function doGet(e) {
  try {
    const params = (e && e.parameter) ? e.parameter : {};

    // Diagnóstico rápido del despliegue.
    if (params.ping === '1' || params.ping === 'true' || params.ping === true) {
      return jsonOutput({ ok: true });
    }

    const verificar = params.verificar;
    if (!verificar) {
      return jsonOutput({ ok: false, error: 'Falta el parámetro verificar=<envio_id>' });
    }

    const resultado = { encontrado: buscarEnvioId(verificar) };

    // Validar el callback como identificador JS seguro para evitar inyección.
    // Si no es seguro (o no viene), responder JSON plano.
    const callback = params.callback;
    if (typeof callback === 'string' && /^[A-Za-z_$][\w$]*$/.test(callback)) {
      return ContentService.createTextOutput(callback + '(' + JSON.stringify(resultado) + ');')
        .setMimeType(ContentService.MimeType.JAVASCRIPT);
    }
    return jsonOutput(resultado);

  } catch (err) {
    return jsonOutput({ ok: false, error: 'Error en verificación: ' + (err && err.message ? err.message : String(err)) });
  }
}
