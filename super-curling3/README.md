# Super Curling 3

Videojuego de curling retro. **HTML5 vanilla + CSS3 vanilla + JavaScript vanilla** (scripts clásicos, sin módulos ES). Sin frameworks, npm, bundlers ni assets remotos. Funciona local y sin conexión: abre `index.html` con doble clic o sírvelo con cualquier servidor estático.

La interfaz simula una **consola portátil clásica de 16 bits**: chasis gris con pantalla LCD verde de 4 tonos, marco «DOT MATRIX WITH STEREO SOUND», D-pad, botones A/B y START. Se maneja con teclado o con los botones táctiles del simulador. El canvas escala conservando 400:720 y el layout usa `vmin`/`dvh` con media queries para escritorio, móvil y horizontal.

Flujo del menú:
1. Inicio: título **SUPER CURLING 3** y una ventana LCD con **JUGAR** y **CARGAR PARTIDA**. El menú se adapta a cualquier resolución; se recorre con `▲▼` y se confirma con `A`/`START`.
2. JUGAR → elegir modo (**Amistoso / Local / Mundial**) y nivel (**Fácil / Normal / Difícil**); se requieren ambos.
3. Elegir selección: un equipo en Amistoso/Mundial; en **1 vs 1 local** primero el Jugador 1 y luego el Jugador 2, y entonces CONFIRMAR.

## Arquitectura

```
index.html
css/style.css
js/
  config.js   Contrato canónico: modos, fases, 16 selecciones, física, paleta
  state.js    Forma del estado y fábricas (pool fijo de 16 piedras)
  ui.js       Render Canvas 2D + HUD + menús/modales (UI/UX)
  storage.js  localStorage + códigos de 5 caracteres alfanuméricos (Storage)
  rules.js    Reglas, puntuación y llave de Copa Mundial (Reglas)
  physics.js  Física 2D, colisiones y partículas (Física/FX)
  audio.js    Síntesis Web Audio pura (Física/FX)
  ai.js       Perfiles de lanzamiento de la CPU
  main.js     Bootstrap, bucle rAF único e integración
```

Flujo: `UI emite intenciones → main.js muta estado → física/reglas lo procesan → UI renderiza`. La UI no toca reglas ni física; reglas y física no tocan el DOM.

## Modos de juego

1. **Amistoso** — Jugador 1 vs CPU (Fácil / Normal / Difícil).
2. **1 vs 1 local** — dos jugadores por turnos en el mismo dispositivo.
3. **Copa Mundial** — 16 selecciones, llave directa: octavos → cuartos → semis → final (15 partidos). No hay selección por defecto: el jugador elige explícitamente su equipo (México está disponible en la rejilla).

Selecciones: México, Canadá, Escocia, Suecia, Suiza, Estados Unidos, Italia, Corea del Sur, Japón, China, Noruega, Alemania, República Checa, Dinamarca, Australia, Finlandia.

Los partidos que no involucran al jugador se resuelven por id menor (determinista): la llave avanza sin esperas y cabe en el respaldo guardado.

## Códigos de guardado: 5 caracteres (letras y números)

Los códigos admiten **cualquier combinación de 5 caracteres alfanuméricos** (`0-9`, `A-Z`; las minúsculas se normalizan a mayúsculas).

```
payload (13 bits) → 4 caracteres en base36:
  bits 0..1   modo (0 amistoso, 1 1vs1, 2 copa, 3 reservado)
  bits 2..4   marcador A (0..7)
  bits 5..7   marcador B (0..7)
  bits 8..10  end - 1 (0..7)
  bit  11     martillo
  bit  12     copa activa
5º carácter = (Σ índice_base36(car_i) * (i+1) + 7) % 36
```

El código sugerido codifica el estado esencial. Si prefieres poner tu propio código (por ejemplo `MEX01`), se guarda como alias y se restaura por clave + checksum. Los códigos numéricos antiguos siguen siendo válidos.

Respaldo completo en `localStorage` bajo `sc16:save:<codigo>` con checksum FNV-1a. Al cargar: formato `^[0-9A-Z]{5}$` → carácter de control (o alias) → existencia → checksum → sanitización → verificación del resumen. Cualquier fallo da un mensaje claro, nunca una excepción. Récords en `sc16:records` (máx 20).

## Controles

- **Control estilo consola 16 bits** (teclado o pantalla táctil), agrupado y centrado en la interfaz: D-pad + barra de giro + START/A/B.
  - `▲` / `▼` (Flecha arriba / Flecha abajo): subir / bajar potencia.
  - `◄` / `►` (Flecha izquierda / Flecha derecha): ajustar ángulo.
  - `START` = `Enter`: confirma menús, continúa la siguiente entrada o vuelve al menú al terminar.
  - `A` = tecla `A`: lanzar la piedra (también funciona Espacio).
  - `B` = tecla `B`: mantener para barrer (también funciona `S` o mantener pulsado sobre la piedra).
  - El giro se ajusta con `Q`/`E` o el deslizador; se puede arrastrar sobre la pista para apuntar y cargar.
- Guardar/Cargar: botones de la barra superior o del menú → diálogo retro de **5 caracteres** (letras `A-Z` y números `0-9`). El código sugerido aparece listo; usa `▲`/`▼` para cambiar el carácter activo, `◄`/`►` para mover el cursor, o escribe directamente. `Enter` confirma.
- Sonido: botón SONIDO.

## Cómo probar

1. Abrir `index.html` directamente (doble clic). Opcionalmente servir la carpeta con `python3 -m http.server`.
2. **Amistoso:** elegir dificultad → JUGAR. La CPU lanza sola en su turno.
3. **1 vs 1 local:** elegir la selección del Jugador 1 y después la del Jugador 2 (o cambiar con los botones JUGADOR 1/JUGADOR 2); CONFIRMAR exige dos equipos distintos. Luego alternar turnos y revisar marcador, martillo y puntos por end.
4. **Copa Mundial:** elegir selección (ninguna viene preseleccionada; CONFIRMAR exige elegir una) → jugar octavos → verificar avance.
5. **Guardado:** GUARDAR → anotar código → MENÚ → CARGAR PARTIDA → introducirlo.
6. **Inválidos:** `1234`, `123456`, `abcde`, `00000` sin respaldo → mensajes controlados.

## Optimizaciones vanilla

- Un `requestAnimationFrame`; paso fijo 1/120 s con `dt` acotado a 50 ms.
- Pools fijos de 16 piedras y 192 partículas: cero asignaciones en el bucle caliente.
- HUD actualizado solo cuando `state.dirty`; canvas único; FX en el mismo contexto.
- Web Audio lazy con nodos reutilizables, sin archivos de sonido.
- `localStorage` escrito solo en guardados explícitos; JSON compacto y saneado.
- Sin dependencias, sin bundler, sin peticiones de red, sin fuentes ni imágenes remotas.
