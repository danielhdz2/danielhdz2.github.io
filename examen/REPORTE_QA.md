# Reporte de QA — WebApp IA-Zero

**Veredicto: APROBADO**

## Tabla Resumen

| Auditoría | Enfoque | Estado | Resumen |
|---|---|---|---|
| **A [a]** — Prueba de fuego IA-Zero | `examen-config.json`, `examen-config.js` | ✅ | JSON parseable; P1–P10; 3 opciones A/B/C; 7 `single` + 3 `double` (P4, P8, P10); 1/2 correctas según tipo; 13 respuestas correctas en total; 2 campos de identificación; `ia_trap_note` en las 10; `regla_local` presente. Sin ambigüedad de corrección. Trampas de P1 y P9 reforzadas y **RESUELTAS** en la revisión posterior (sección dedicada). |
| **B [b]** — UI/UX y lógica | `index.html`, `styles.css`, `app.js` | ✅ | Orden de scripts, `lang="es-MX"`, `[hidden]`, sin dependencias externas; validación con `trim()`; radio/checkbox con tope de 2; validación completa previa al envío; estado de carga; pantalla final; anti-copia solo en `#pantalla-examen`; secretos nunca renderizados; payload de 7 llaves. `node --check app.js`: **válido**. |
| **C [c]** — Integración de datos | `app.js` ↔ `Code.gs`, `GUIA_DESPLIEGUE.md`, `README.md` | ✅ | 7/7 llaves coincidentes; 26 encabezados en orden contractual y fila de 26 alineada; `RESPUESTAS_CORRECTAS` idéntico al JSON; `postData.contents` + `JSON.parse`; `SPREADSHEET_ID` vacío controlado; encabezados creados si hoja vacía; `ContentService`; ping y JSONP con callback validado; búsqueda por `Envio_ID` en columna 4. Sin desfases. |

> Resultado global: **0 BLOQUEANTES · 0 MAYORES · 0 MENORES PENDIENTES** (3 menores resueltos/informativos: 2 de eficacia de trampa resueltos en la revisión posterior y 1 informativo de diseño sin corrección exigida). Ninguno impide el despliegue.

## Hallazgos

1. **RESUELTO (antes MENOR) — Eficacia débil de la trampa IA-Zero en P1 (referencias absolutas).**
   - **Evidencia original:** `examen-config.json`, P1 (auditoría inicial, líneas 30–38): enunciado «...para que cada fila use su cantidad, pero siempre el precio de B2», A = `=A2*$B$2`, `ia_trap_note` afirmaba que el LLM elegía B (=A2*B2). Un LLM promedio resolvía correctamente esa versión, de modo que la trampa no actuaba.
   - **Estado actual:** [e] reescribió P1 (líneas 31–38): añadió la condición «si la cantidad es 0 debe verse "Sin venta"» y sustituyó los distractores por B = `=IF(A2=0,"Sin venta",A2*$B$2)` (IF/comas, error típico del LLM) y C = `=SI(A2=0;"Sin venta";A2*B2)` (precio sin fijar). Reauditado: la trampa ahora es efectiva, la opción B es la que el LLM elegiría por defecto y A es la única correcta. Detalle en «Revisión posterior».
   - **Agente responsable:** `[a]` Redactor (hallazgo original) / `[e]` Orquestador (corrección). **RESUELTO.**

2. **RESUELTO (antes MENOR) — Eficacia débil de la trampa IA-Zero en P9 (tabla dinámica).**
   - **Evidencia original:** `examen-config.json`, P9 (auditoría inicial, líneas 135–142): `respuestas_correctas: ["A"]`; `ia_trap_note` afirmaba que el LLM ponía Vendedor en Valores (B) o elegía CUENTA (C), cuando en realidad respondía con Vendedor en Filas / Monto en Valores / SUMA, que era justo la opción correcta.
   - **Estado actual:** [e] reescribió P9 (líneas 135–142): pidió que los vendedores salgan «uno junto a otro, de izquierda a derecha»; ahora A = Vendedor en **Columnas** + Monto en Valores con SUMA (correcta), B = Vendedor en Filas + Monto en Valores con SUMA (respuesta canónica del LLM, ahora incorrecta), C = Vendedor en Valores + Monto en Columnas. Reauditado: la trampa es efectiva, B es la respuesta por defecto del LLM y A es la única que cumple la condición. Detalle en «Revisión posterior».
   - **Agente responsable:** `[a]` Redactor (hallazgo original) / `[e]` Orquestador (corrección). **RESUELTO.**

3. **MENOR (informativo) — `config.regla_local` SÍ se muestra al alumno.**
   - **Evidencia:** `index.html` líneas 27–30 (`<div id="bloque-regla" ... hidden><p id="regla-local"></p>`) y `app.js` líneas 74–77 (`if (c.regla_local) { $('regla-local').textContent = c.regla_local; $('bloque-regla').hidden = false; }`).
   - **Razonamiento (no se asume automáticamente que está mal):** No invalida la trampa. El LLM al que el alumno copia la pregunta **no ve** la regla en pantalla: recibe solo el enunciado y responde con `SUM`, `IF`, `IFERROR`, comas, etc. Mostrar la regla reproduce exactamente lo que se vio en clase y refuerza la ventaja de quien estudió, que es el diseño declarado en `README.md` §"Cómo funciona la trampa IA-Zero" y en `CONTRATO.md` §6. El contrato solo exige ocultar `ia_trap_note` (que efectivamente no se renderiza); no exige ocultar `regla_local`. Riesgo residual bajo: si el alumno pegara también la regla en el prompt, podría neutralizar la trampa, pero eso sale del flujo previsto.
   - **Agente responsable:** `[e]` / `[b]` (diseño de UI). Sin corrección exigida.

## Revisión posterior (P1 y P9 reforzados)

**Alcance:** reauditoría exclusiva de P1 y P9 tras la intervención de `[e]`. El resto de la auditoría original se mantiene sin cambios.

### Cambios verificados en el archivo (no asumidos)

- **P1** (`examen-config.json`, líneas 31–38): el enunciado añade la tercera condición «si la cantidad es 0 debe verse "Sin venta" en lugar de 0». Opciones ahora:
  - A = `=SI(A2=0;"Sin venta";A2*$B$2)` — `respuestas_correctas: ["A"]` (sin cambio).
  - B = `=IF(A2=0,"Sin venta",A2*$B$2)` — nuevo distractor con `IF` y comas.
  - C = `=SI(A2=0;"Sin venta";A2*B2)` — precio sin fijar.
- **P9** (`examen-config.json`, líneas 135–142): el enunciado pide que los vendedores salgan «uno junto a otro, de izquierda a derecha» y abajo el total de dinero. Opciones ahora:
  - A = Vendedor en **Columnas** + Monto en Valores, SUMA — `respuestas_correctas: ["A"]` (sin cambio).
  - B = Vendedor en **Filas** + Monto en Valores, SUMA — ahora distractor.
  - C = Vendedor en Valores + Monto en Columnas, SUMA.
- **`examen-config.js` regenerado:** verificado con `node`: `bridge equals JSON: true`, y las opciones de P1 y P9 dentro de `window.EXAMEN` son idénticas a las del JSON.
- **`Code.gs` no tocado:** `RESPUESTAS_CORRECTAS` sigue con `P1: ['A']` (línea 35) y `P9: ['A']` (línea 43), coherente con el JSON; `SPREADSHEET_ID` sigue en blanco (línea 23), tal como exige el contrato.

### Reauditoría de P1

- **Simulación del LLM promedio:** ante un condicional en español, la salida por defecto del LLM es `IF(...)` con comas — exactamente la opción **B**. Es incorrecta: en Excel 365 con idioma español la función es `SI` y el separador es `;`, por lo que esa fórmula marca error de sintaxis. La opción C (que un LLM también suele producir al olvidar fijar el precio) es incorrecta porque `B2` se convierte en `B3`, `B4` al arrastrar. **La trampa ahora sí dispara sobre B.**
- **Unicidad / no ambigüedad:** solo A cumple simultáneamente las tres condiciones del enunciado: (1) cantidad relativa `A2` por fila, (2) precio fijo `$B$2` al arrastrar, (3) `SI(A2=0;"Sin venta";...)`. B falla por idioma/separador; C falla por la referencia del precio. `single` con 1 sola correcta: ✔.
- **Lenguaje:** «cantidades», «importe», «arrastrar la fórmula», «Sin venta» son naturales en bachillerato mexicano; el enunciado no menciona truco, trampa, IA ni LLM. ✔

### Reauditoría de P9

- **Simulación del LLM promedio:** ante «cuánto vendió cada vendedor», la respuesta canónica y casi automática del LLM es Vendedor en **Filas** + Monto en Valores + SUMA — exactamente la opción **B**. Ahora es incorrecta porque el enunciado exige que los vendedores salgan «de izquierda a derecha». La opción C invierte los campos y tampoco cumple. **La trampa ahora sí dispara sobre B.**
- **Unicidad / no ambigüedad:** «de izquierda a derecha» equivale a la zona **Columnas** de la tabla dinámica; solo la opción A coloca Vendedor en Columnas y deja Monto en Valores con SUMA para el total de dinero. B los deja hacia abajo (Filas); C es una inversión inválida. `single` con 1 sola correcta: ✔.
- **Lenguaje:** «uno junto a otro, de izquierda a derecha», «abajo el total de dinero de cada uno», «¿qué armas?» son naturales y no revelan el mecanismo. ✔

### Estado de los hallazgos

| Hallazgo | Estado anterior | Estado nuevo |
|---|---|---|
| 1 — P1 (referencias absolutas) | MENOR pendiente | **RESUELTO** — trampa reforzada con `IF`/comas como distractor B; A única correcta e inequívoca. |
| 2 — P9 (tabla dinámica) | MENOR pendiente | **RESUELTO** — «de izquierda a derecha» convierte la respuesta canónica B en distractor; A única correcta e inequívoca. |
| 3 — `regla_local` visible | MENOR informativo | **Se mantiene** (informativo, sin corrección exigida; no invalida la trampa). |

**Veredicto final tras la revisión: APROBADO.** P1 y P9 quedaron reforzados correctamente: ningún menor pendiente, 0 BLOQUEANTES y 0 MAYORES.

## Notas de verificación (evidencia de auditoría)

- **Prueba estructural (`node -e` sobre `examen-config.json`):** salida — `parseable: OK`, `ids: P1,...,P10`, `count: 10`, `7 single / 3 double`, `doubles: P4,P8,P10`, `total correctas: 13`, `campos id: nombre_completo,salon_grupo`, `regla_local: presente`, `estructura ok: true`.
- **Puente de configuración:** `examen-config.js` contiene `window.EXAMEN = {...}` y su contenido es **idéntico** al JSON (`bridge equals JSON: true`); se carga antes que `app.js` (`index.html` líneas 81–82).
- **Sintaxis:** `node --check app.js` → `APPJS_SYNTAX_OK` (node disponible).
- **Secretos:** `respuestas_correctas` aparece en `app.js` solo dentro de `calcularPuntaje()` (línea 311) y `ia_trap_note` solo en un comentario (línea 297); `index.html` y `styles.css` no contienen ninguno de los dos términos. Ninguno se inserta en el DOM.
- **Llaves payload:** las 7 que construye `app.js` (`construirPayload`, líneas 332–340) y las 7 que lee `Code.gs` (líneas 171–218) coinciden literalmente: `envio_id, timestamp, nombre_completo, salon_grupo, respuestas, puntaje_total, total_preguntas`.
- **Columnas:** `buildHeaders()` (líneas 55–61) produce `Timestamp, Nombre_Completo, Salon_Grupo, Envio_ID` + `P1..P10_Respuesta` + `P1..P10_EsCorrecta` + `Puntaje_Total, Total_Preguntas` = 26; `doPost` construye la fila en el mismo orden (líneas 194, 197–221); `asegurarEncabezados` la escribe si `getLastRow() === 0`; `buscarEnvioId` lee `getRange(2, 4, ...)` → columna 4 = `Envio_ID`. Sin desfase.
- **Respuestas correctas sincronizadas:** `RESPUESTAS_CORRECTAS` en `Code.gs` (líneas 34–45) = P1 A, P2 A, P3 A, P4 AB, P5 A, P6 A, P7 A, P8 AC, P9 A, P10 AC — idéntico a `examen-config.json`.
- **Trampa P8 investigada y descartada como fallo:** se sospechó que `dd-mmm-yyyy` (opción B) podría ser válida también en español, creando una `double` con 3 opciones correctas. La evidencia lo descarta: la documentación de Microsoft en español usa `aa`/`aaaa` para el año y fuentes de práctica verifican que `yyyy` queda como texto literal en Excel en español («la celda muestra ... de yyyy y la 2026 desaparece»). Por tanto B es incorrecta y A+C son las únicas válidas. **Sin ambigüedad.**
- **Lenguaje:** ningún enunciado menciona "truco", "trampa", "IA" ni revela el mecanismo; el redaccionado es natural para bachillerato mexicano («Reprobado», «salón/grupo», «tabla dinámica», «guion»).

## Correcciones puntuales

1. **Hallazgo 1 (P1) — APLICADA Y VERIFICADA por `[e]`:** se añadió la condición «Sin venta» y se sustituyó el distractor por `=IF(A2=0,"Sin venta",A2*$B$2)` (IF/comas, salida típica del LLM). Reauditoría: RESUELTO; `respuestas_correctas` y `Code.gs` permanecen intactos. Sin corrección adicional.
2. **Hallazgo 2 (P9) — APLICADA Y VERIFICADA por `[e]`:** se añadió el requisito «de izquierda a derecha», convirtiendo la respuesta canónica del LLM (Vendedor en Filas) en el distractor B y dejando A (Vendedor en Columnas) como única correcta. Reauditoría: RESUELTO; `respuestas_correctas` y `Code.gs` permanecen intactos. Sin corrección adicional.
3. **Hallazgo 3 (`regla_local`):** Sin corrección. Únicamente, si se quiere documentar el alcance de la prueba, añadir una línea en `README.md` aclarando que la trampa se evalúa cuando el alumno copia **solo el enunciado** al LLM.

## Conclusión

Sin hallazgos bloqueantes ni mayores, y ningún menor pendiente: los dos hallazgos de eficacia (P1, P9) fueron **resueltos** en la revisión posterior y el tercero es informativo sin corrección exigida. La trampa IA-Zero es efectiva y no ambigua en los 10 reactivos: P1 y P9 ahora dirigen la respuesta por defecto del LLM hacia el distractor B, no hay opciones válidas duplicadas ni desajustes entre `tipo` y `respuestas_correctas`, y la corrección depende de la convención real de Excel 365 en español. Los contratos de datos, UI y backend están alineados y el sistema es desplegable tal cual.

**Veredicto: APROBADO**

Auditor: [d]
