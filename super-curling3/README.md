# Super Curling 3

Juego de curling retro en **HTML5 + CSS3 + JavaScript vanilla**, con interfaz de consola portátil de 16 bits (Game Boy). Funciona **100 % local y sin conexión**: no hay frameworks, librerías, paquetes npm, bundlers ni assets remotos.

---

## Tabla de contenidos

1. [Características](#características)
2. [Cómo jugar](#cómo-jugar)
3. [Controles](#controles)
4. [Modos de juego](#modos-de-juego)
5. [Guardar y cargar partidas](#guardar-y-cargar-partidas)
6. [Arquitectura del proyecto](#arquitectura-del-proyecto)
7. [Desarrollo y decisiones técnicas](#desarrollo-y-decisiones-técnicas)
8. [Optimización vanilla](#optimización-vanilla)
9. [Pruebas y verificación](#pruebas-y-verificación)
10. [Requisitos](#requisitos)
11. [Licencia](#licencia)

---

## Características

- Interfaz de **consola portátil clásica**: chasis gris, pantalla LCD verde de 4 tonos, D-pad, botones **A/B/START** y etiqueta «DOT MATRIX WITH STEREO SOUND».
- Pista en **escala de grises** y casa con los **colores reglamentarios** del curling: azul (12 pie), blanco (8 pie), rojo (4 pie) y botón blanco con centro rojo.
- Tres modos: **Amistoso vs CPU**, **1 vs 1 local** y **Copa Mundial** de 16 selecciones.
- **16 selecciones** internacionales; **México no viene preseleccionado** y debe elegirse explícitamente.
- **Códigos de guardado de 5 caracteres** alfanuméricos (`0-9`, `A-Z`), con respaldo local y validación.
- Física 2D con fricción, *curl*, colisiones y barrido; efectos y sonido retro sintetizado con Web Audio.
- Se maneja con **teclado** o con los **botones táctiles** del simulador.
- Se adapta a escritorio, móvil y pantallas horizontales.

---

## Cómo jugar

1. Descarga o clona este repositorio.
2. Abre **`index.html` con doble clic** en un navegador moderno. No necesitas servidor ni instalación.
   - Opcionalmente sirve la carpeta: `python3 -m http.server` y visita `http://localhost:8000`.
3. En el menú principal elige **JUGAR** o **CARGAR PARTIDA**:
   - `▲`/`▼` cambian la opción resaltada.
   - `A`, `Enter` o `START` confirman.
4. Elige **modo** y **nivel** (ambos son obligatorios).
5. Elige tu selección. En **1 vs 1 local** se selecciona primero el Jugador 1 y después el Jugador 2.
6. En partida, ajusta potencia y ángulo, lanza con **A** y barre manteniendo **B**.

> Si antes abriste una versión anterior, actualiza con **Ctrl+F5** para evitar la caché.

---

## Controles

### Menú principal
| Acción | Teclado | Pantalla táctil |
|---|---|---|
| Cambiar opción | `▲` / `▼` (o `◄` / `►`) | No hay botones en el menú; toca la opción |
| Confirmar | `A`, `Enter` o `START` | Toca la opción |

### En partida
| Acción | Teclado | Botón táctil |
|---|---|---|
| Subir potencia | `↑` | `▲` |
| Bajar potencia | `↓` | `▼` |
| Ajustar ángulo | `←` / `→` | `◄` / `►` |
| Giro (*spin*) | `Q` / `E` o deslizador | Barra **GIRO** |
| Lanzar piedra | `A` o `Espacio` | **A** |
| Barrer | Mantener `B` o `S` | Mantener **B** |
| Siguiente entrada / menú | `Enter` (= START) | **START** |
| Guardar | Botón **GUARDAR** de la barra superior | Táctil |
| Silenciar | Botón de sonido | Táctil |
| Volver al menú | `Escape` o botón **MENÚ** | Táctil |

El D-pad, la barra de giro y los botones START/A/B están **agrupados y centrados** en la parte inferior de la pantalla de juego.

---

## Modos de juego

| Modo | Descripción |
|---|---|
| **Amistoso** | Jugador 1 contra CPU. Nivel Fácil / Normal / Difícil. |
| **1 vs 1 local** | Dos jugadores por turnos en el mismo dispositivo; se eligen dos selecciones distintas. |
| **Copa Mundial** | 16 selecciones, llave directa: octavos → cuartos → semifinales → final. |

**Selecciones:** México, Canadá, Escocia, Suecia, Suiza, Estados Unidos, Italia, Corea del Sur, Japón, China, Noruega, Alemania, República Checa, Dinamarca, Australia y Finlandia.

La llave es determinista: los partidos que no juega el usuario se resuelven por menor id de selección. Así el torneo avanza sin esperas y su estado cabe en el respaldo guardado.

### Reglas implementadas
- 16 piedras por *end* (8 por equipo), turnos alternados; el martillo lanza la última piedra.
- Solo puntúan piedras dentro de la casa (≤ 72 px del botón).
- Gana el *end* el equipo con la piedra más cercana al botón, sumando 1 punto por piedra propia más cercana que la mejor piedra rival.
- *End* en blanco = 0 puntos y el martillo se conserva.
- Victoria: primero en llegar a 5 puntos o mayor marcador tras 8 *ends*.

---

## Guardar y cargar partidas

Los códigos tienen **5 caracteres alfanuméricos** (`0-9`, `A-Z`). Se pueden escribir directamente o introducir con las flechas del diálogo:

- `▲` / `▼`: cambia el carácter activo.
- `◄` / `►`: mueve el cursor.
- `Enter` o **CONFIRMAR**: guarda/carga.

El código sugerido se genera automáticamente desde el estado esencial:

```
payload (13 bits) → 4 caracteres en base36
  bits 0..1   modo (0 amistoso, 1 1vs1, 2 copa, 3 reservado)
  bits 2..4   marcador A (0..7)
  bits 5..7   marcador B (0..7)
  bits 8..10  end - 1 (0..7)
  bit  11     martillo
  bit  12     copa activa
5º carácter = (Σ índice_base36(car_i) · (i+1) + 7) % 36
```

También puedes escribir **tu propio código** (p. ej. `MEX01`): se guarda como alias y se restaura mediante clave + checksum. Los códigos numéricos de versiones anteriores siguen siendo válidos.

El respaldo completo vive en `localStorage` bajo `sc16:save:<codigo>` con checksum FNV-1a. La carga valida formato, dígito de control, existencia, integridad y sanea los números antes de restaurar. Los récords se guardan en `sc16:records` (máximo 20).

---

## Arquitectura del proyecto

```
index.html          Documento mínimo; carga los scripts en orden
css/style.css       Toda la interfaz (consola portátil, LCD, responsive)
js/
  config.js         Contrato canónico: modos, fases, 16 selecciones, física, paleta
  state.js          Forma del estado y fábricas (pool fijo de 16 piedras)
  audio.js          Síntesis Web Audio pura (sin archivos de sonido)
  physics.js        Física 2D, colisiones, curl, partículas
  rules.js          Reglas, puntuación, turnos y llave del torneo
  storage.js        Códigos de 5 caracteres, localStorage y sanitización
  ui.js             Canvas 2D, HUD, menús, diálogos e intenciones
  ai.js             Perfiles de lanzamiento de la CPU
  main.js           Bootstrap, bucle rAF único e integración
```

**Flujo de datos:** la UI emite intenciones → `main.js` muta el estado → física y reglas lo procesan → la UI renderiza. La UI no toca reglas ni física; reglas y física no tocan el DOM.

Los archivos son **scripts clásicos vanilla** agrupados en el namespace global `SC16` y se cargan en orden de dependencias desde `index.html`. Esto permite abrir el juego directamente con `file://` (los módulos ES quedaban bloqueados por el navegador).

---

## Desarrollo y decisiones técnicas

El proyecto se construyó con un agente principal y cuatro módulos especializados:

| Módulo | Responsabilidad |
|---|---|
| UI/UX | Consola portátil, pantallas, HUD, controles táctiles y teclado |
| Storage | Códigos de guardado, localStorage y seguridad |
| Reglas | *Ends*, martillo, puntuación y llave determinista |
| Física/FX | Deslizamiento, colisiones, partículas y audio retro |

El agente principal definió los contratos (`config.js`, `state.js`), integró `main.js`/`ai.js` y arbitró los conflictos. Ajustes relevantes durante la integración:

- Avance de turno tras cada piedra y cierre del *end* solo tras 16 lanzamientos.
- Diálogo de guardado con entrada por flechas y código sugerido.
- Conversión de módulos ES a scripts clásicos para funcionar sin servidor.
- Rediseño del menú y del control centrado; pista en grises con anillos reglamentarios.

La carpeta `portafolio/` presente en el repositorio es ajena al juego y no forma parte de él.

---

## Optimización vanilla

- Un único `requestAnimationFrame` con paso fijo de 1/120 s y `dt` acotado a 50 ms.
- Pools fijos de 16 piedras y 192 partículas: **cero asignaciones en el bucle caliente**.
- HUD actualizado solo cuando `state.dirty` está activo; un solo canvas y FX en el mismo contexto.
- Web Audio lazy con nodos reutilizables; sonidos sintetizados, sin archivos.
- `localStorage` escrito solo en guardados explícitos; JSON compacto y saneado.
- Sin dependencias, sin bundler y sin peticiones de red.

---

## Pruebas y verificación

Comprobaciones realizadas sobre el código final:

- Sintaxis válida de los 9 scripts JS.
- Carga directa desde `file://` y desde servidor estático sin errores de consola.
- Simulación completa de partidas en los tres modos, sin valores `NaN` ni ciclos infinitos.
- Progreso de la Copa Mundial hasta campeón.
- Round-trip de guardado/carga con códigos generados y personalizados (`MEX01`).
- Navegación del menú, selección de dos equipos en 1 vs 1 y controles de teclado/táctiles.
- Proporción del canvas 400:720 conservada al escalar.

Prueba manual rápida:

1. Abrir `index.html`.
2. JUGAR → Amistoso → Normal → elegir equipo → lanzar con **A**.
3. GUARDAR → anotar el código → MENÚ → CARGAR PARTIDA → introducirlo.
4. Probar códigos inválidos (`1234`, `ABC12` sin respaldo) para ver los mensajes de error.

---

## Requisitos

- Navegador moderno con **Canvas 2D**, **Web Audio API** y **localStorage**.
- No se requiere conexión, servidor, instalación ni dependencias externas.

---

## Licencia

El proyecto no incluye todavía una licencia. Añade la que prefieras (por ejemplo MIT) antes de publicarlo en GitHub.
