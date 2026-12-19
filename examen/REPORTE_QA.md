# Reporte de QA — WebApp IA-Zero

**Veredicto: APROBADO PARA DESPLIEGUE** (con una observación informativa sobre la eficacia parcial de la trampa IA)

## Tabla Resumen

| Auditoría | Enfoque | Estado | Resumen |
|---|---|---|---|
| **A [a]** — Prueba de fuego IA-Zero | `examen-config.json`, `examen-config.js` | ✅ | JSON parseable; P1–P10; 3 opciones A/B/C; 7 `single` + 3 `double` (P4, P8, P10); 1/2 correctas según tipo; 13 respuestas correctas; respuestas aleatorizadas (sin patrón A); 2 campos de identificación; `ia_trap_note` en las 10; `regla_local` nueva con convenciones de clase. Sin ambigüedad de corrección. |
| **B [b]** — UI/UX y lógica | `index.html`, `styles.css`, `app.js` | ✅ | Orden de scripts, `lang="es-MX"`, `[hidden]`, sin dependencias externas; validación con `trim()`; radio/checkbox con tope de 2; validación completa previa al envío; estado de carga; pantalla final; anti-copia solo en `#pantalla-examen`; secretos nunca renderizados; payload de 7 llaves. `node --check app.js`: **válido**. Sin cambios en esta ronda. |
| **C [c]** — Integración de datos | `app.js` ↔ `Code.gs`, `GUIA_DESPLIEGUE.md`, `README.md` | ✅ | 7/7 llaves coincidentes; 26 encabezados en orden contractual y fila de 26 alineada; `RESPUESTAS_CORRECTAS` idéntico al JSON tras la aleatorización; `postData.contents` + `JSON.parse`; `SPREADSHEET_ID` vacío controlado; `ContentService`; ping y JSONP con callback validado; búsqueda por `Envio_ID` en columna 4. Sin desfases. |

> Resultado global: **0 BLOQUEANTES · 0 MAYORES · 1 MENOR informativo** (eficacia IA parcial: 4 de 10 reactivos fallan de forma consistente ante un LLM; no impide el despliegue).

## Hallazgos

1. **RESUELTO — Patrón de respuestas correctas.**
   - **Evidencia original:** la clave era P1 A, P2 A, P3 A, P4 AB, P5 A, P6 A, P7 A, P8 AC, P9 A, P10 AC: nueve de diez reactivos tenían la A como respuesta (o parte de ella). Un alumno podía sesgar la respuesta sin resolver los reactivos.
   - **Estado actual:** clave aleatorizada — P1 C, P2 B, P3 A, P4 AC, P5 B, P6 C, P7 A, P8 BC, P9 C, P10 AB. Se conservan 7 `single` + 3 `double` y las 13 respuestas correctas totales. `Code.gs` y `examen-config.js` sincronizados.
   - **Responsable:** `[e]` Orquestador. **RESUELTO.**

2. **MENOR (informativo) — Eficacia parcial de la trampa IA-Zero ante LLM avanzados.**
   - **Evidencia:** cinco pruebas con agentes IA distintos, sin acceso a la clave ni a las notas (detalle en «Pruebas IA»). Las tres primeras rondas obtuvieron 10/10; tras introducir las convenciones de clase, 6/10 en las dos últimas.
   - **Fallos consistentes del LLM:** P4 (elige `SI.ERROR`, prohibida en clase), P7 (elige `aaaa` en vez de `aa`), P9 (elige Vendedor en Filas y formato estándar), P10 (elige `SI.ERROR`). Los seis restantes los acierta porque **infieren la convención de las propias opciones** (p. ej. deducen `Sin dato`, `REDONDEAR(...;2)` o `#.##0,00` al verlos junto a su alternativa estándar).
   - **Razonamiento:** no es un defecto de corrección ni de despliegue. Mientras las opciones muestren la forma de clase junto a la forma estándar, un modelo capaz puede deducir cuál es la "convención del grupo". Garantizar 0/10 exigiría que las opciones no revelaran pista alguna, lo que también impediría distinguir la respuesta correcta. La trampa sigue siendo eficaz para modelos débiles y para quien copia solo el enunciado sin razonar.
   - **Responsable:** `[a]` Redactor / `[e]` Orquestador. **Se mantiene como informativo; sin corrección exigida.**

3. **RESUELTO — Desfase documental tras cambiar `regla_local`.**
   - **Evidencia:** `config.regla_local` pasó a contener siete convenciones propias del grupo (`;`, `REDONDEAR(...;2)`, `SI(ESERROR(...))`, `Sin dato`, `aa`, `#.##0,00`, `$B2`). `README.md` y `CONTRATO.md` reproducían la regla antigua y este informe citaba la clave antigua.
   - **Estado actual:** las copias de la regla en `README.md` §"Cómo funciona la trampa IA-Zero" y `CONTRATO.md` §6, y este `REPORTE_QA.md`, quedaron actualizados. `CONTRATO.md` añade además la regla de que el enunciado nunca revela la convención.
   - **Responsable:** `[e]` Orquestador / `[d]` QA. **RESUELTO.**

4. **MENOR (informativo) — `config.regla_local` SÍ se muestra al alumno.**
   - **Evidencia:** `index.html` (`<div id="bloque-regla" ... hidden><p id="regla-local"></p>`) y `app.js` (`if (c.regla_local) { $('regla-local').textContent = c.regla_local; $('bloque-regla').hidden = false; }`).
   - **Razonamiento:** es necesario por diseño. El LLM al que el alumno copia el enunciado **no ve** la regla: solo recibe enunciado y opciones. Mostrarla reproduce lo visto en clase y sostiene la ventaja de quien estudió. El contrato solo exige ocultar `ia_trap_note`, que efectivamente no se renderiza.
   - **Responsable:** `[e]` / `[b]` (diseño de UI). **Sin corrección exigida.**

## Pruebas IA

Cada ronda usó un agente fresco, sin clave ni `ia_trap_note`, con enunciados y opciones tal como los ve el alumno.

| Ronda | Configuración | Aciertos IA | Fallos IA |
|---|---|---|---|
| 1 | Reactivos originales, regla estándar de Excel en español | 10/10 | — |
| 2 | Redacción reforzada (condiciones de lectura + distractores) | 10/10 | — |
| 3 | Referencias mixtas `$B2` y orden de argumentos de `BUSCARX` | 10/10 | — |
| 4 | Regla de clase nueva, enunciados con pistas "de clase" | 6/10 | P4, P7, P9, P10 |
| 5 | Regla de clase nueva, enunciados neutrales (sin pistas) | 6/10 | P4, P7, P9, P10 |

**Conclusión de las pruebas:** la aleatorización y la nueva regla elevan los fallos de 0 a 4 de 10. Los reactivos que disparan la trampa de forma estable son P4, P7, P9 y P10; el resto requiere que el modelo no infiera la convención desde las opciones.

## Notas de verificación (evidencia de auditoría)

- **Prueba estructural (`node -e` sobre `examen-config.json`):** salida — `parseable: OK`, `ids: P1,...,P10`, `count: 10`, `7 single / 3 double`, `doubles: P4,P8,P10`, `total correctas: 13`, `campos id: nombre_completo,salon_grupo`, `regla_local: presente`, `estructura ok: true`.
- **Clave sincronizada:** `RESPUESTAS_CORRECTAS` en `Code.gs` = P1 C, P2 B, P3 A, P4 AC, P5 B, P6 C, P7 A, P8 BC, P9 C, P10 AB — idéntico a `examen-config.json` (`Code.gs coincide: true`).
- **Puente de configuración:** `examen-config.js` contiene `window.EXAMEN = {...}` y su contenido es **idéntico** al JSON (`bridge equals JSON: true`); se carga antes que `app.js` (`index.html` líneas 81–82). Regenerado tras cada cambio del JSON.
- **Sintaxis:** `node --check app.js` → `APPJS_SYNTAX_OK`.
- **Secretos:** `respuestas_correctas` aparece en `app.js` solo dentro de `calcularPuntaje()` (línea 311) y `ia_trap_note` solo en un comentario (línea 297); `index.html` y `styles.css` no contienen ninguno de los dos términos. Ninguno se inserta en el DOM.
- **Llaves payload:** las 7 que construye `app.js` (`construirPayload`, líneas 332–340) y las 7 que lee `Code.gs` (líneas 171–218) coinciden literalmente: `envio_id, timestamp, nombre_completo, salon_grupo, respuestas, puntaje_total, total_preguntas`.
- **Columnas:** `buildHeaders()` (líneas 55–61) produce `Timestamp, Nombre_Completo, Salon_Grupo, Envio_ID` + `P1..P10_Respuesta` + `P1..P10_EsCorrecta` + `Puntaje_Total, Total_Preguntas` = 26; `doPost` construye la fila en el mismo orden (líneas 194, 197–221); `asegurarEncabezados` la escribe si `getLastRow() === 0`; `buscarEnvioId` lee `getRange(2, 4, ...)` → columna 4 = `Envio_ID`. Sin desfase.
- **Convenciones de clase:** `regla_local` contiene `Sin dato`, `aa`, `#.##0,00`, `ESERROR` y `REDONDEAR(...;2)`; `README.md` y `CONTRATO.md` reproducen la misma regla. Verificado: `README regla nueva: true`, `CONTRATO regla nueva: true`.
- **Enunciados:** ninguno menciona "truco", "trampa", "IA" ni revela la convención de clase; la única referencia residual es la frase «estilo de clase» en P4, necesaria para que esa pregunta sea decidible. Lenguaje natural de bachillerato mexicano («salón/grupo», «tabla dinámica», «guion»).

## Correcciones puntuales

1. **Aleatorización de respuestas — APLICADA Y VERIFICADA.** Clave P1 C, P2 B, P3 A, P4 AC, P5 B, P6 C, P7 A, P8 BC, P9 C, P10 AB; `Code.gs` y `examen-config.js` actualizados. Sin corrección adicional.
2. **Cambio de `regla_local` y reescritura de reactivos — APLICADA Y VERIFICADA.** Siete convenciones de clase, enunciados neutralizados y documentación sincronizada. Sin corrección adicional.
3. **Eficacia IA parcial — SE MANTIENE como informativo.** 4 de 10 reactivos fallan ante LLM; los demás pueden ser inferidos desde las opciones. No bloquea el despliegue.

## Conclusión

Sin hallazgos bloqueantes ni mayores. La entrega es desplegable: estructura, puente de configuración, backend, contratos de datos y documentación están alineados y la clave ya no sigue un patrón. La única observación es informativa: la trampa IA-Zero no garantiza que un LLM avanzado falle en los diez reactivos; falla en cuatro de forma consistente y en el resto depende de que el modelo no deduzca la convención de las opciones. Quien copia solo el enunciado sigue en desventaja frente al alumno que vio la regla en clase.

**Veredicto: APROBADO PARA DESPLIEGUE**

Auditor: [d]
