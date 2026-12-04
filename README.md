# TechZone — Aplicación Web Interactiva de Tecnología

**TechZone** es una aplicación web interactiva de catálogo, comparación y compra de dispositivos tecnológicos (celulares y laptops), desarrollada como proyecto integrador. Evoluciona un sitio web estático hacia una experiencia completa en el lado del cliente con persistencia de datos en `localStorage`, diseño 100% responsivo y validaciones estrictas de formulario.

- **Demo en producción (Vercel):** [https://techzone-tau.vercel.app](https://techzone-tau.vercel.app)

---

## Tecnologías Utilizadas

- **HTML5 Semántico:** Estructura modular en `index.html`, `celulares.html`, `laptops.html` y `comparaciones.html`.
- **CSS3 Moderno:** Variables CSS (`:root` y `body.dark-mode`), **Flexbox**, **CSS Grid**, transiciones suaves y **Media Queries** para escritorio, tablet y móvil.
- **JavaScript Vanilla (ES6+):** Módulo compartido `js/app.js` sin dependencias externas, manejo de eventos del DOM, validaciones con expresiones regulares y persistencia con **Web Storage API (`localStorage`)**.

---

## Funcionalidades Implementadas

1. **Buscador en tiempo real y filtros avanzados (`celulares.html` y `laptops.html`):**
   - Búsqueda instantánea por nombre del dispositivo, marca y especificaciones técnicas (procesador, pantalla, cámara, GPU, RAM, etc.).
   - Botones dinámicos de filtrado por marca y botón combinable **"Solo Favoritos"** con contador en vivo.
   - Indicador de cantidad de resultados visibles y botón para restablecer filtros.

2. **Sistema de Favoritos persistente:**
   - Botón de favorito (corazón) en cada tarjeta de producto que guarda o elimina su identificador en `localStorage`.
   - Cambio visual inmediato, sincronización entre vistas y actualización del contador dinámico.

3. **Carrito de compras lateral deslizable (Side Drawer) + Notificaciones (Toasts):**
   - Botón `Carrito (X)` accesible en el encabezado de todas las páginas.
   - Permite agregar productos desde el botón **Comprar**, ajustar cantidades (`+` / `-`), eliminar artículos individuales o vaciar el carrito.
   - Soporte para el cupón de descuento **`TECH10`** (10% de descuento), mostrando **Subtotal**, **Descuento** y **Total** en tiempo real.
   - Cierre mediante botón `×`, clic fuera del panel o tecla `Esc`.
   - Notificaciones flotantes (*toasts*) al agregar/quitar productos, cambiar favoritos, aplicar cupones o confirmar pedidos.

4. **Formulario de Pedido con Validaciones + Historial y Estadísticas:**
   - Formulario integrado en el carrito lateral al pulsar **"Finalizar Compra"** con validaciones estrictas en JavaScript (mensajes de error claros en rojo sin recargar la página):
     - **Nombre completo:** mínimo 3 letras.
     - **Correo electrónico:** formato válido con `@` y dominio.
     - **Teléfono:** exactamente 10 dígitos numéricos.
     - **Dirección:** mínimo 8 caracteres.
     - **Número de tarjeta:** 16 dígitos numéricos.
     - **Vigencia:** formato `MM/AA`.
     - **CVV:** 3 dígitos numéricos.
   - Generación automática de folio único (`TZ-XXXX`), almacenamiento del pedido, vaciado del carrito y pantalla de confirmación.
   - Sección **"Mis Pedidos y Estadísticas"** en `index.html` con 4 tarjetas de métricas (**Pedidos Totales**, **Activos**, **Cancelados** y **Total Invertido**) y una tabla HTML (`<table>`) con botones para **Cancelar** o **Eliminar** pedidos actualizando `localStorage` y las estadísticas al instante.

5. **Modo Oscuro / Claro persistente:**
   - Botón de cambio de tema en el `<header>` de todas las páginas que alterna la clase `dark-mode` en `<body>` y recuerda la preferencia del usuario.
   - Contraste optimizado en tarjetas, modales de galería, comparador, tabla de historial, formularios y carrito lateral.

---

## Estructura de `localStorage`

La aplicación persiste toda su información bajo cuatro claves estandarizadas:

| Clave | Tipo | Descripción |
| :--- | :--- | :--- |
| `tz_carrito` | `JSON (Array)` | Lista de artículos en el carrito (`{ id, name, price, img, qty }`). |
| `tz_favoritos` | `JSON (Array)` | Lista de IDs de productos marcados como favoritos (ej. `["s26ultra", "macm4"]`). |
| `tz_pedidos` | `JSON (Array)` | Historial de pedidos confirmados (`{ folio, fecha, cliente, correo, telefono, direccion, productos, subtotal, descuento, cupon, total, estado }`). |
| `tz_tema` | `String` | Preferencia visual del usuario: `"dark"` o `"light"`. |

---

## Estructura del Proyecto

```text
TiendaDeTecno/
├── index.html              # Inicio, destacados, estadísticas y tabla de pedidos
├── celulares.html          # Catálogo de celulares, filtros, buscador y modales de galería
├── laptops.html            # Catálogo de laptops, filtros, buscador y modales de galería
├── comparaciones.html      # Comparador lado a lado de celulares y laptops
├── css/
│   └── style.css           # Estilos responsivos, temas claro/oscuro, drawer y modales
├── js/
│   └── app.js              # Lógica global: carrito, favoritos, filtros, checkout, tema y toasts
├── celulares/              # Galería de imágenes locales de celulares
├── laptops/                # Galería de imágenes locales de laptops
└── README.md               # Documentación técnica del proyecto
```

---

## Instalación y Ejecución Local

1. Clona este repositorio:
   ```bash
   git clone https://github.com/FerSeGu18/Proyecto-Techzone.git
   cd Proyecto-Techzone
   ```
2. Abre el proyecto localmente usando cualquiera de estas opciones:
   - **VS Code Live Server:** Haz clic derecho en `index.html` y selecciona *Open with Live Server*.
   - **Servidor local con Python:**
     ```bash
     python -m http.server 8000
     ```
     Luego abre `http://localhost:8000` en tu navegador.
   - **Apertura directa:** También puedes abrir `index.html` directamente en tu navegador web moderno favorito.

---

## Licencia

Proyecto académico desarrollado para el Proyecto Integrador de Aplicaciones y Desarrollo Web — **TechZone © 2026**.
