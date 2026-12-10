# SuperCurling 16 Bits

Videojuego de curling retro de 16 bits. **HTML5 vanilla + CSS3 vanilla + JavaScript vanilla** (módulos ES nativos). Sin frameworks, npm, bundlers ni assets remotos. Funciona local y sin conexión.

## Arquitectura

```
index.html
css/style.css
js/
  config.js   Contrato canónico: modos, fases, 16 selecciones, física, paleta
  state.js    Forma del estado y fábricas (pool fijo de 16 piedras)
  ui.js       Render Canvas 2D + HUD + menús/modales (UI/UX)
  storage.js  localStorage + códigos de 5 dígitos (Storage)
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
3. **Copa Mundial** — 16 selecciones, llave directa: octavos → cuartos → semis → final (15 partidos). México es la selección por defecto y aparece destacada.

Selecciones: México, Canadá, Escocia, Suecia, Suiza, Estados Unidos, Italia, Corea del Sur, Japón, China, Noruega, Alemania, República Checa, Dinamarca, Australia, Finlandia.

Los partidos que no involucran al jugador se resuelven por id menor (determinista): la llave avanza sin esperas y cabe en el respaldo guardado.

## Códigos de guardado de 5 dígitos

```
payload (13 bits) → 4 dígitos:
  bits 0..1   modo (0 amistoso, 1 1vs1, 2 copa, 3 reservado)
  bits 2..4   marcador A (0..7)
  bits 5..7   marcador B (0..7)
  bits 8..10  end - 1 (0..7)
  bit  11     martillo
  bit  12     copa activa
5º dígito = (d0*1 + d1*2 + d2*3 + d3*4 + 7) % 10
```

Respaldo completo en `localStorage` bajo `sc16:save:<codigo>` con checksum FNV-1a. Al cargar: formato `^\d{5}$` → dígito de control → existencia → checksum → sanitización → coincidencia del resumen esencial. Cualquier fallo da un mensaje claro, nunca una excepción. Récords en `sc16:records` (máx 20).

## Controles

- Apuntar: arrastrar sobre la pista o flechas.
- Potencia y efecto: deslizadores.
- Lanzar: barra espaciadora o botón LANZAR.
- Barrer: mantener presionado sobre la piedra en movimiento.
- Guardar/Cargar: botones del menú → modal de 5 dígitos.
- Sonido: botón SONIDO.

## Cómo probar

1. Servir la carpeta (`python3 -m http.server`) y abrir `index.html`.
2. **Amistoso:** elegir dificultad → JUGAR. La CPU lanza sola en su turno.
3. **1 vs 1:** alternar turnos, revisar marcador, martillo y puntos por end.
4. **Copa Mundial:** elegir selección (México por defecto) → jugar octavos → verificar avance.
5. **Guardado:** GUARDAR → anotar código → MENÚ → CARGAR PARTIDA → introducirlo.
6. **Inválidos:** `1234`, `123456`, `abcde`, `00000` sin respaldo → mensajes controlados.

## Optimizaciones vanilla

- Un `requestAnimationFrame`; paso fijo 1/120 s con `dt` acotado a 50 ms.
- Pools fijos de 16 piedras y 192 partículas: cero asignaciones en el bucle caliente.
- HUD actualizado solo cuando `state.dirty`; canvas único; FX en el mismo contexto.
- Web Audio lazy con nodos reutilizables, sin archivos de sonido.
- `localStorage` escrito solo en guardados explícitos; JSON compacto y saneado.
- Sin dependencias, sin bundler, sin peticiones de red, sin fuentes ni imágenes remotas.
