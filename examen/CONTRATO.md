# CONTRATO DE DATOS — WebApp IA-Zero v1.0

Este archivo es la fuente de verdad compartida por los subagentes `[a]`, `[b]` y `[c]`.
Cualquier cambio aquí debe replicarse en los tres entregables. No se usan tildes ni
espacios en las llaves: todo en `snake_case`.

## 0. Rutas de entregables

| Agente | Archivos |
|---|---|
| `[a]` Redactor | `examen-config.json` |
| `[b]` Frontend | `index.html`, `styles.css`, `app.js` |
| `[c]` Integración | `Code.gs`, `GUIA_DESPLIEGUE.md` |
| `[e]` Orquestador | `examen-config.js` (generado desde el JSON), `README.md` |
| `[d]` QA | `REPORTE_QA.md` |

---

## 1. Esquema de `examen-config.json` (entregable de `[a]`)

```json
{
  "config": {
    "titulo": "string",
    "materia": "string",
    "tema": "string",
    "descripcion": "string",
    "regla_local": "string",
    "version": "1.0"
  },
  "campos_identificacion": [
    { "id": "nombre_completo", "etiqueta": "string", "tipo": "text", "placeholder": "string", "obligatorio": true },
    { "id": "salon_grupo", "etiqueta": "string", "tipo": "text", "placeholder": "string", "obligatorio": true }
  ],
  "preguntas": [
    {
      "id": "P1",
      "numero": 1,
      "tipo": "single",
      "enunciado": "string",
      "opciones": [
        { "clave": "A", "texto": "string" },
        { "clave": "B", "texto": "string" },
        { "clave": "C", "texto": "string" }
      ],
      "respuestas_correctas": ["A"],
      "ia_trap_note": "string"
    }
  ]
}
```

Reglas obligatorias:

- `tipo` es exactamente `"single"` (1 correcta) o `"double"` (2 correctas).
- Toda pregunta tiene **exactamente 3 opciones** con claves `A`, `B`, `C`.
- `respuestas_correctas` tiene 1 elemento si `single`, 2 si `double`.
- `id` de pregunta es `P1` … `P10` (sin ceros a la izquierda).
- `ia_trap_note` explica por qué un LLM promedio falla y por qué un alumno que
  estudió no. Es nota interna: **no se muestra al alumno**.

## 2. Puente para el frontend

`[e]` genera `examen-config.js` a partir del JSON:

```js
window.EXAMEN = { ...contenido exacto de examen-config.json... };
```

`index.html` carga ese script antes que `app.js`. `app.js` lee `window.EXAMEN`.
Así la WebApp funciona incluso abierta con `file://`, sin fetch local.

## 3. Payload que `[b]` envía a `[c]`

```json
{
  "envio_id": "string-unico",
  "timestamp": "ISO-8601",
  "nombre_completo": "string",
  "salon_grupo": "string",
  "respuestas": {
    "P1": ["A"],
    "P2": ["B", "C"]
  },
  "puntaje_total": 8,
  "total_preguntas": 10
}
```

Llaves exactas que `Code.gs` **debe** leer: `envio_id`, `timestamp`,
`nombre_completo`, `salon_grupo`, `respuestas`, `puntaje_total`, `total_preguntas`.
Dentro de `respuestas`, las claves son `P1`…`P10` y cada valor es un arreglo
de 1 o 2 claves de opción (`["A"]`, `["B","C"]`).

## 4. Orden exacto de columnas en Google Sheets

`Code.gs` crea estos encabezados **en este orden** si la hoja está vacía:

1. `Timestamp`
2. `Nombre_Completo`
3. `Salon_Grupo`
4. `Envio_ID`
5. `P1_Respuesta` … `P10_Respuesta` (10 columnas)
6. `P1_EsCorrecta` … `P10_EsCorrecta` (10 columnas)
7. `Puntaje_Total`
8. `Total_Preguntas`

Total: 4 + 10 + 10 + 2 = **26 columnas**.

- `Pn_Respuesta`: las claves unidas con coma, p. ej. `"B,C"` o `"A"`.
- `Pn_EsCorrecta`: booleano `TRUE`/`FALSE` (Apps Script escribe `true`/`false` y
  Sheets lo muestra como `TRUE`/`FALSE`).
- `Envio_ID`: mismo valor que `payload.envio_id`; sirve para la verificación JSONP.

## 5. Protocolo de red

- **POST:** `fetch(WEBAPP_URL, { method:'POST', mode:'no-cors',
  headers:{'Content-Type':'text/plain;charset=utf-8'}, body: JSON.stringify(payload) })`.
  Apps Script lee `e.postData.contents` y hace `JSON.parse(...)`.
- **Verificación:** `doGet(e)` con `?callback=...&verificar=<envio_id>` devuelve
  `application/javascript` con `callback({ "encontrado": true|false })`.
  El cliente hace polling breve (hasta ~4 intentos) y solo entonces muestra la
  pantalla final de confirmación.
- **Reintentos:** si `fetch` rechaza, el payload queda en `localStorage` bajo
  `iazero_cola_envios` y se reintenta con backoff exponencial (1s, 2s, 4s) y de
  nuevo al recargar la página.
- `WEBAPP_URL` y `SPREADSHEET_ID` son **configuración del despliegue**, no
  placeholders de código: se declaran como constantes vacías al inicio y se
  documentan en `README.md` / `GUIA_DESPLIEGUE.md`. El frontend muestra un
  aviso claro si `WEBAPP_URL` sigue vacía.

## 6. Regla local del examen (para `[a]`)

> En clase trabajamos Excel 365 con idioma español, pero con convenciones propias
> del grupo: `;` entre argumentos y coma decimal; promedios con dos decimales
> (`REDONDEAR(...;2)`); errores con `SI(ESERROR(...))`; texto `Sin dato` en
> búsquedas; fechas con año de dos dígitos (`aa`); números grandes con `#.##0,00`;
> al copiar, columna fija con `$` y fila relativa (`$B2`).

Los LLM tienden a responder con la documentación general: `SUMA` sin redondear,
`SI.ERROR`, `aaaa`, `#,##0.00`, rangos relativos y "No existe". Esa discrepancia
entre la convención de clase y la respuesta estándar es el mecanismo IA-Zero.
El enunciado NUNCA debe revelar la convención; solo `config.regla_local` (visible
en la UI para el alumno) la contiene.
