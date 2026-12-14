# Portafolio personal — Daniel Hernández

Sitio web personal estático, responsivo y sin dependencias externas.

## Estructura

```
portafolio/
├── index.html        Contenido y secciones
├── css/styles.css    Tema azul oscuro, diseño responsivo y animaciones
└── js/main.js        Menú móvil, navegación activa y animaciones al hacer scroll
```

## Cómo verlo

Abre `index.html` directamente en el navegador o sirve la carpeta:

```bash
cd portafolio
python3 -m http.server 8080
```

Luego visita <http://localhost:8080>.

## Personalización rápida

- **Colores:** variables en `:root` al inicio de `css/styles.css`.
- **Textos:** directamente en `index.html`.
- **Enlaces de contacto:** busca `linkedin.com` y `github.io` en `index.html`.

## Accesibilidad y rendimiento

- HTML semántico, enlace para saltar al contenido y estados de foco visibles.
- Menú móvil con `aria-expanded`, cierre con `Escape` y clic fuera.
- Respeta `prefers-reduced-motion`.
- Sin fuentes, imágenes ni scripts remotos: funciona sin conexión.
