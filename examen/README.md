# WebApp de exámenes IA-Zero — Informática 2 (UVM)

Examen de **Certificación Excel 365 en español** para bachillerato. Los reactivos
están diseñados para que un alumno que copie la pregunta en una IA comercial
obtenga la respuesta incorrecta, mientras que quien trabajó en clase con Excel en
español la resuelve con naturalidad.

## Archivos

| Archivo | Quién lo genera | Para qué sirve |
|---|---|---|
| `CONTRATO.md` | `[e]` | Esquema de datos compartido (fuente de verdad) |
| `examen-config.json` | `[a]` | Banco de preguntas, opciones, respuestas y notas IA-Zero |
| `examen-config.js` | `[e]` | Puente `window.EXAMEN` para cargar el JSON sin `fetch` local |
| `index.html` | `[b]` | Estructura de la WebApp |
| `styles.css` | `[b]` | Diseño responsivo |
| `app.js` | `[b]` | Lógica, validación, envío, reintentos y verificación |
| `Code.gs` | `[c]` | Endpoint de Google Apps Script que escribe en Sheets |
| `GUIA_DESPLIEGUE.md` | `[c]` | Pasos para desplegar el Web App y obtener la URL |
| `REPORTE_QA.md` | `[d]` | Auditoría final y veredicto |

## Inicio rápido

1. **Prueba la interfaz sin backend.** Abre `index.html` en el navegador. Verás un
   aviso indicando que falta configurar la URL del WebApp; puedes recorrer las 10
   preguntas y comprobar la validación de nombre/salón y los límites de selección.
2. **Configura el backend.** Sigue `GUIA_DESPLIEGUE.md`: crea el Sheet, pega su ID
   en `SPREADSHEET_ID` dentro de `Code.gs` y despliega como aplicación web.
3. **Conecta el frontend.** Pega la URL del Web App en `CONFIG.WEBAPP_URL` al
   inicio de `app.js`. Sube los cinco archivos (`index.html`, `styles.css`,
   `app.js`, `examen-config.js` y, si quieres, `examen-config.json`) a cualquier
   hosting estático.

## Cómo funciona la trampa IA-Zero

La convención de clase (declarada en `config.regla_local`) es la clave:

> En clase trabajamos Excel 365 con idioma español, pero con convenciones propias
> del grupo: `;` entre argumentos y coma decimal; promedios con dos decimales
> (`REDONDEAR(...;2)`); errores con `SI(ESERROR(...))`; texto `Sin dato` en
> búsquedas; fechas con año de dos dígitos (`aa`); números grandes con `#.##0,00`;
> al copiar, columna fija con `$` y fila relativa (`$B2`).

Un LLM responde con la documentación general de Excel (`SUMA` sin redondear,
`SI.ERROR`, `aaaa`, `#,##0.00`, rangos relativos, "No existe"). Cada reactivo
incluye esa respuesta estándar como distractor; solo quien vio la regla en clase
reconoce la convención del grupo.
La nota interna `ia_trap_note` explica el mecanismo de cada pregunta; **no se
muestra al alumno**.

## Flujo de envío de datos

1. El alumno captura nombre y salón/grupo; la pantalla inicial no avanza si están
   vacíos.
2. Se renderizan los 10 reactivos desde `window.EXAMEN`: `radio` para `single`,
   `checkbox` con tope de 2 para `double`.
3. Al enviar, `enviarAGoogleSheets(payload)` guarda el payload en `localStorage`,
   hace un POST `no-cors` con `Content-Type: text/plain` y reintenta con backoff
   (1 s, 2 s, 4 s) si falla la red.
4. La confirmación se obtiene por **JSONP**: `doGet(e)` busca el `envio_id` en la
   columna 4 y devuelve `iazeroCallback({"encontrado": true})`. Solo entonces
   aparece la pantalla final.
5. **La calificación se recalcula en el servidor** (`RESPUESTAS_CORRECTAS` en
   `Code.gs`), no se confía en el puntaje que calcula el navegador.

## Personalización

- **Cambiar preguntas:** edita `examen-config.json` y vuelve a generar
  `examen-config.js` (el comando está documentado en `CONTRATO.md`). Si cambias
  respuestas correctas, actualiza también `RESPUESTAS_CORRECTAS` en `Code.gs`.
- **Cambiar la regla local:** ajusta `config.regla_local` y reescribe los reactivos
  afectados; la trampa depende de esa convención.
- **Desactivar el bloqueo de copia:** pon `CONFIG.bloquearCopia = false` en
  `app.js`. No afecta al formulario de nombre/salón, que siempre permite pegar.

## Privacidad

La hoja guarda nombre completo y salón/grupo. El docente es responsable de estos
datos personales; no compartas públicamente el enlace de edición del Sheet ni el
ID si el grupo no debe verlo.
