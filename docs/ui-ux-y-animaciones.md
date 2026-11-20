# UI/UX y animaciones (App)

## Principios

1. **Registrar un gasto en menos de 5 segundos**: botón flotante siempre visible → teclado numérico → categoría → guardar.
2. **Móvil primero**: objetivos táctiles ≥ 44 px, acciones principales al alcance del pulgar (parte inferior).
3. **Animación con propósito**: cada animación orienta (de dónde viene y a dónde va algo) o confirma (se guardó, se eliminó). Nunca bloquea al usuario.
4. **Rápido antes que vistoso**: solo se animan `transform` y `opacity`; duraciones cortas.
5. **Accesible**: contraste AA, `aria-label` en iconos, respeta `prefers-reduced-motion`.

## Navegación

```
┌───────────────────────────────┐
│ TopBar: título · 🔔 notific.   │
│                               │
│          contenido            │
│                               │
├───────────────────────────────┤
│  🏠     ↕️     (＋)    💳    ⋯  │  ← BottomNav con FAB central
│ Inicio Movim.  Nuevo Deudas Más│
└───────────────────────────────┘
```

- **Más** abre: Cuentas, Presupuestos, Recurrentes, Reportes, Por aprobar, Ajustes.
- En escritorio (≥ 1024 px) la barra inferior se convierte en barra lateral.

## Patrones de pantalla

| Patrón | Uso |
|--------|-----|
| **Hoja inferior** (`Sheet`) arrastrable | Alta rápida, filtros, acciones de un elemento |
| **Teclado numérico propio** (`AmountKeypad`) | Entrada de montos sin abrir el teclado del sistema |
| **Lista agrupada por día** | Movimientos con encabezado "Hoy", "Ayer", "Lun 18 nov" y total del día |
| **Fila deslizable** (`SwipeableRow`) | Deslizar para editar/eliminar un movimiento |
| **Tarjetas apiladas con gesto** | Aprobar/rechazar gastos detectados (fase 5) |
| **Skeletons** | Carga inicial (nunca spinners a pantalla completa) |
| **Toast con "Deshacer"** | Tras eliminar, 5 s para revertir |
| **Estados vacíos** ilustrados | Con acción directa ("Registra tu primer gasto") |

## Diseño elegido: Opción B · Noche

Elegido el 2026-11-20 entre tres propuestas (A · Calma, B · Noche, C · Vibrante). Modo oscuro de alto contraste, acento lima, cifras grandes y barra inferior flotante.

### Tokens de color (`styles/index.css` → utilidades de Tailwind)

| Token | Valor | Uso |
|-------|-------|-----|
| `fondo` | `#0B0D12` | Fondo de la app |
| `superficie` | `#151923` | Tarjetas, barra inferior, hojas |
| `superficie-2` | `#1D2230` | Elementos dentro de tarjetas, teclas |
| `borde` / `borde-fuerte` | `#232838` / `#2A3044` | Bordes |
| `texto` / `texto-suave` / `apagado` | `#F2F4F8` / `#C9D1DE` / `#9AA3B5` | Texto principal, secundario y terciario |
| `acento` | `#A3E635` | Ingresos, acción principal, pestaña activa |
| `acento-tinta` | `#0B0D12` | Texto sobre el acento |
| `gasto` | `#FB923C` | Gastos |
| `alerta` | `#FACC15` | Presupuestos en riesgo |
| `peligro` / `peligro-suave` | `#F87171` / `#FCA5A5` | Errores y acciones destructivas |

Ingreso y gasto se distinguen también por **signo** (+ / −) y luminosidad, no solo por el tono.

### Colores de gráficas

Las marcas de las gráficas usan tonos validados con la guía de dataviz (luminosidad, separación para daltonismo y contraste sobre `superficie`):

| Token | Valor | Uso |
|-------|-------|-----|
| `serie-ingreso` | `#199e70` | Ingresos |
| `serie-gasto` | `#d95926` | Gastos |
| `serie-neutra` | `#3987e5` | Series únicas (deuda) |

Lima y naranja de la interfaz no se usan en gráficas: fallaban la prueba de daltonismo y deslumbraban sobre el fondo oscuro. Cada gráfica tiene leyenda (si hay 2+ series), panel de lectura táctil y vista de tabla.

### Tipografía

- **Inter** (variable) para texto; **Space Grotesk** (variable) para títulos y cifras.
- Utilidad `cifras`: Space Grotesk + `tabular-nums` para que los montos no "bailen" al animarse.
- Fuentes autoalojadas solo con el subconjunto latino (`styles/fonts.css`), así funcionan offline sin inflar el precache.
- Montos formateados con `Intl.NumberFormat('es-US')` según la moneda base (`lib/money.ts`).
- Por ahora solo tema oscuro (es la identidad del diseño B); un tema claro queda como mejora futura.

## Sistema de animaciones (Motion)

Se importa desde `motion/react`. Para reducir el bundle se usa `LazyMotion` con `domAnimation` y componentes `m.*` (en lugar de `motion.*`); `domMax` se carga solo donde haya `drag` o `layout` complejos.

### Tokens (`components/motion/variants.ts`)

```ts
export const duracion = { rapida: 0.15, base: 0.25, lenta: 0.4 };
export const curva = { salida: [0.22, 1, 0.36, 1], rebote: [0.34, 1.56, 0.64, 1] };
export const resorte = {
  presion:   { type: 'spring', stiffness: 500, damping: 30 }, // botones
  indicador: { type: 'spring', stiffness: 420, damping: 34 }, // barra inferior, segmentados
  hoja:      { type: 'spring', stiffness: 320, damping: 32 }, // hojas inferiores
};
// Variantes: variantesPagina (direccional), variantesEscalonadas + variantesElemento, sacudida
```

### Implementado en la fase 1

- Transición direccional entre pestañas (`AnimatedOutlet` + `posicionDeRuta`).
- Indicador deslizante de la pestaña activa y del selector de tipo (`layoutId`).
- Botones con `whileTap` (scale 0.96) y botón + con hover/tap.
- Hoja inferior arrastrable para cerrar (`Sheet`).
- Aparición escalonada del inicio, el login y el menú "Más".
- Montos que cuentan hasta su valor (`AnimatedMoney`) y barra de progreso con `scaleX`.
- Sacudida del formulario de login ante un error.
- Fases 2–5: hoja de alta en dos pasos con transición lateral, listas con `layout`, barras de presupuestos y gráficas que crecen desde la base, línea de deuda que se dibuja (`pathLength`), tarjetas de "Por aprobar" arrastrables con rotación y sellos APROBAR / DESCARTAR, interruptores con spring y celebración al saldar una deuda.

### Catálogo

| Elemento | Animación |
|----------|-----------|
| **Transición de página** | `AnimatePresence mode="popLayout"` con la `location.pathname` como `key`. Entrada: `opacity 0→1`, `y 12→0` (0.25 s). Salida: `opacity 1→0` (0.15 s). Entre pestañas de la barra inferior: desplazamiento horizontal según el índice (izquierda/derecha). Al entrar a un detalle: desliza desde la derecha; al volver, al revés |
| **Botones** (`Pressable`) | `whileTap={{ scale: 0.96 }}`; en escritorio `whileHover={{ scale: 1.02 }}`; spring `press` |
| **FAB** | Entrada con `scale 0→1`; al abrir la hoja rota el ícono `+` 45° |
| **Cards** | Aparición escalonada (`staggerChildren: 0.04`) al montar la lista; hover en escritorio `y: -2` y sombra |
| **Listas** | `AnimatePresence` + `layout` para que al agregar/eliminar los elementos se reacomoden suavemente |
| **Saldos y totales** (`AnimatedNumber`) | El número cuenta hacia el nuevo valor con `animate()` / `useSpring` |
| **Barras de progreso** (presupuestos, deudas) | Ancho animado con `scaleX` desde 0 con `transform-origin: left`; color cambia según umbral |
| **Hoja inferior** | Entra con spring `sheet`; se cierra arrastrando hacia abajo (`drag="y"` con umbral de velocidad) |
| **Fila deslizable / tarjetas de aprobación** | `drag="x"` con `dragConstraints`; al superar el umbral se ejecuta la acción y el elemento sale de pantalla |
| **Pestañas y segmentados** | Indicador compartido con `layoutId` que se desliza entre opciones |
| **Toasts** | Entran desde abajo con spring, salen con fade |
| **Deuda pagada** | Celebración corta (confeti ligero cargado bajo demanda) + check animado |
| **Skeletons** | Shimmer con CSS (no con JS) |

### Reglas de rendimiento y accesibilidad

- `<MotionConfig reducedMotion="user">` en `providers.tsx`: si el sistema pide reducir movimiento, se eliminan desplazamientos y quedan solo fundidos.
- Animar solo `transform`/`opacity`; nunca `width`, `height`, `top`, `left` (usar `layout` o `scale`).
- Duración máxima 400 ms en transiciones; las interacciones (tap) deben sentirse inmediatas.
- No animar listas de más de ~30 elementos al montar: escalonar solo los primeros visibles.
- Vibración háptica corta (`navigator.vibrate(10)`) al confirmar acciones en Android, si está disponible.
