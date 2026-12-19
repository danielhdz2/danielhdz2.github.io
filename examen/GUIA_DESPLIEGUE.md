# Guía de despliegue — WebApp IA-Zero (Google Apps Script)

Esta guía conecta el frontend (`app.js`) con Google Sheets mediante el endpoint
`Code.gs`. Tiempo estimado: 10–15 minutos. Fuente de verdad: `CONTRATO.md`.

## 1. Crear el Google Sheet y copiar su ID

1. En Google Drive: **Nuevo → Hoja de cálculo de Google**, p. ej. `IA-Zero Respuestas`.
2. Abrir la hoja. En la URL se ve:
   `https://docs.google.com/spreadsheets/d/ESTE_ES_EL_ID/edit#gid=0`
3. Copiar solo el fragmento `ESTE_ES_EL_ID` (sin `/edit` ni barras).

## 2. Configurar `Code.gs`

1. Abrir `Code.gs` y pegar el ID del paso 1 dentro de:
   ```js
   const SPREADSHEET_ID = 'AQUI_EL_ID';
   ```
   > Importante: es **configuración del despliegue**, no un placeholder de lógica.
   > Si se deja vacío, el script responde un error explícito: `SPREADSHEET_ID vacío...`.
2. **Revisar `RESPUESTAS_CORRECTAS`** al inicio del archivo: debe coincidir con
   las `respuestas_correctas` de `examen-config.json` (ver nota 8).
3. Opcional: cambiar `SHEET_NAME` si la pestaña no se llama `Respuestas`.
   Si no existe, el script la crea automáticamente.

## 3. Instalar el script

1. En la hoja: **Extensiones → Apps Script**.
2. Borrar el contenido por defecto (`function myFunction() {...}`) y pegar todo
   el contenido de `Code.gs`.
3. **Guardar** (icono de disquete o `Ctrl/Cmd + S`).

## 4. Desplegar como aplicación web

1. **Desplegar → Nuevo despliegue**.
2. En **Tipo**, elegir **Aplicación web**.
3. En **Ejecutar como**, elegir **Yo (tu cuenta)**.
4. En **Acceso**, elegir **Cualquier persona**.
5. **Desplegar** y, si Apps Script lo pide, revisar y autorizar los permisos
   (acceso a hojas de cálculo y a servicios externos).
6. Copiar la **URL de la aplicación web** terminada en `/exec`.

## 5. Conectar el frontend

Pegar esa URL en `CONFIG.WEBAPP_URL` de `app.js`:

```js
const CONFIG = {
  WEBAPP_URL: 'https://script.google.com/macros/s/.../exec'
  // ...
};
```

> El frontend usa `fetch(WEBAPP_URL, { method:'POST', mode:'no-cors', ... })`.
> Con `no-cors` el navegador no bloquea la petición, pero la respuesta es opaca
> (no legible desde JS). Por eso la confirmación se obtiene con una segunda
> petición GET tipo JSONP: `?callback=iazeroCallback&verificar=<envio_id>`.
> El script valida que `callback` sea un identificador JS seguro antes de usarlo.

## 6. Probar antes de aplicar

1. **Ping**: abrir en el navegador `URL_DEL_WEBAPP?ping=1`.
   Debe verse `{"ok":true}`.
2. **Verificación**: `URL_DEL_WEBAPP?callback=iazeroCallback&verificar=prueba-123`
   debe devolver `iazeroCallback({"encontrado":false});`.
3. Hacer un **envío de prueba** desde la WebApp (o un POST manual con un body
   JSON como el del apartado 3 del contrato).
4. Volver a la hoja y comprobar que aparece una fila con 26 columnas:
   `Timestamp, Nombre_Completo, Salon_Grupo, Envio_ID`, 10 columnas
   `Pn_Respuesta`, 10 columnas `Pn_EsCorrecta`, `Puntaje_Total`, `Total_Preguntas`.
5. Repetir la verificación con el `envio_id` real: debe devolver
   `{"encontrado":true}`.

## 7. Seguridad y privacidad

- No compartir el `SPREADSHEET_ID` ni la URL del Web App si el examen no debe
  ser público: cualquiera con la URL podría enviar datos o consultar por
  `envio_id`.
- Los datos personales (nombre completo, salón/grupo) quedan bajo
  responsabilidad del docente. Evitar publicar la hoja con enlaces abiertos.
- Si se cambia la configuración del despliegue, crear un **Nuevo despliegue**:
  un despliegue antiguo sigue sirviendo la versión anterior.

## 8. Sincronización de respuestas correctas (¡importante!)

La corrección se hace **en el servidor**, porque no se confía en el cliente:
el valor `puntaje_total` que envía `app.js` se **ignora y se sobreescribe** con
el calculado por `Code.gs`. Cada pregunta se marca `true`/`false` comparando
conjuntos de claves (mismo tamaño e idénticos elementos, sin importar el orden:
`["C","B"]` es equivalente a `["B","C"]`).

Si se modifican las preguntas o las respuestas en `examen-config.json`
(entregable de `[a]`), actualizar también `RESPUESTAS_CORRECTAS` en `Code.gs`,
guardar y crear un nuevo despliegue. La fuente de verdad son las
`respuestas_correctas` de `examen-config.json`; `RESPUESTAS_CORRECTAS` es una
copia sincronizada, no una lógica a inventar.

## Resumen rápido

| Dónde | Qué |
|---|---|
| Google Sheet | Copiar el ID de la URL |
| `Code.gs` | `SPREADSHEET_ID` + revisar `RESPUESTAS_CORRECTAS` |
| Apps Script | Pegar, guardar, desplegar (Yo / Cualquier persona) |
| `app.js` | `CONFIG.WEBAPP_URL` = URL `/exec` |
| Prueba | `?ping=1` + envío real + revisar la hoja |
