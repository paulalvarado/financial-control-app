# Arquitectura y convenciones (App)

## Estructura de carpetas

```
financial-control-app/
├── public/                       # favicon.svg (fuente del ícono) + PNG generados con `npm run icons`
├── src/
│   ├── main.tsx                  # Monta React y carga los estilos globales
│   ├── sw.ts                     # Service worker (precache Workbox; Firebase en fase 3)
│   ├── vite-env.d.ts             # Tipos de las variables VITE_*
│   ├── app/
│   │   ├── App.tsx               # Providers + RouterProvider + aviso de actualización PWA
│   │   ├── router.tsx            # Rutas con carga diferida (lazy) y HydrateFallback
│   │   └── providers.tsx         # QueryClient, MotionConfig (reducedMotion) y LazyMotion strict
│   ├── features/                 # Un directorio por módulo funcional
│   │   ├── auth/
│   │   │   ├── api.ts            # useSesion, useIniciarSesion, useCerrarSesion
│   │   │   ├── schemas.ts        # Zod + tipos
│   │   │   ├── components/RequireAuth.tsx
│   │   │   └── pages/LoginPage.tsx
│   │   ├── dashboard/pages/DashboardPage.tsx
│   │   ├── transactions/
│   │   │   ├── components/QuickAddSheet.tsx   # Alta rápida (botón +)
│   │   │   ├── lib/amount-input.ts            # Lógica pura del teclado numérico (+ pruebas)
│   │   │   └── pages/TransactionsPage.tsx
│   │   ├── accounts/  categories/  debts/  budgets/  recurring/
│   │   ├── reports/                           # Gráficas propias (components/) y escalas (lib/ + pruebas)
│   │   ├── notifications/  gmail/             # Centro de avisos · Gmail y "Por aprobar"
│   │   ├── settings/                          # Ajustes, menú "Más", push
│   │   └── errors/pages/NotFoundPage.tsx
│   ├── components/
│   │   ├── ui/                   # Button, Input, Sheet, Skeleton (componentes propios, ver abajo)
│   │   ├── layout/               # AppShell, AnimatedOutlet, BottomNav, PageHeader, UpdatePrompt, navigation.ts
│   │   ├── motion/               # variants.ts (tokens), AnimatedMoney
│   │   └── shared/               # Logo, EmptyState, SplashScreen, InstallCard
│   ├── lib/
│   │   ├── api-client.ts         # fetch con credentials + ApiError tipado
│   │   ├── query-client.ts       # QueryClient: reintentos y 401 global → login
│   │   ├── money.ts              # centavos ↔ texto con Intl (es-US, USD) (+ pruebas)
│   │   ├── dates.ts              # fechaCorta, nombreMes, saludo, hoyIso
│   │   ├── pwa-install.ts        # Oferta de instalación de la PWA, esIos, esPwaInstalada (+ pruebas)
│   │   ├── motion-features.ts    # domMax cargado de forma diferida
│   │   └── cn.ts                 # clsx + tailwind-merge
│   ├── stores/ui.store.ts        # Zustand: alta rápida abierta/tipo
│   └── styles/
│       ├── index.css             # Tailwind v4 + tokens de diseño (@theme) + utilidades
│       └── fonts.css             # Inter y Space Grotesk, solo subconjunto latino
├── index.html
├── vite.config.ts                # React, Tailwind, PWA (injectManifest), proxy /api, alias @/
├── pwa-assets.config.ts          # Generación de iconos
├── vitest.config.ts  biome.json
├── tsconfig.json                 # Referencias: app, node y sw (el SW usa la lib WebWorker por separado)
├── .env                          # Único archivo de entorno (en .gitignore)
└── package.json
```

## Rutas

Las URLs visibles están en español; el código y la API siguen en inglés.

| Ruta | Página |
|------|--------|
| `/login` | Login (pública) |
| `/` | Inicio: patrimonio, mes, próximos pagos, presupuestos en riesgo, pendientes de Gmail, últimos movimientos |
| `/movimientos` | Historial por día con búsqueda y filtro por tipo (tocar = editar) |
| `/cuentas` · `/cuentas/:id` | Cuentas con saldo; detalle con ajuste de saldo, archivar, movimientos y, para efectivo, conteo por billetes y monedas, retiro y depósito |
| `/deudas` · `/deudas/nueva` · `/deudas/:id` · `/deudas/:id/editar` | Deudas (debo / me deben), alta nueva o existente, detalle con proyección, simulación y pagos |
| `/presupuestos` | Límites mensuales por categoría |
| `/deseos` · `/deseos/:id` | Deseos: lista con lo apartado y la cuenta de ahorro (`SavingsAccount`); detalle con plan (contado o cuotas por día, semana, quincena o mes), aportes y registro de la compra |
| `/recurrentes` | Ingresos y gastos fijos (registrar con monto y fecha, saltar, pausar). `?confirmar=<id>` abre la regla directamente (desde la tarjeta "¿Ya te llegó tu salario?" del inicio, `features/recurring/components/IncomeToConfirm.tsx`) |
| `/fondos-iniciales` | Ingresos del mes anterior que cuentan para el mes elegido (interruptor por ingreso) y asignación automática de los últimos N días del mes (`features/transactions/pages/OpeningFundsPage.tsx`) |
| `/reportes` | Gráficas y exportación CSV |
| `/notificaciones` | Centro de notificaciones |
| `/por-aprobar` | Gastos detectados en Gmail (deslizar para decidir) |
| `/ajustes` · `/ajustes/categorias` · `/ajustes/gmail` | Push, avisos, silencio, respaldos, categorías y Gmail |
| `/mas` | Menú de secciones y cerrar sesión |
| `*` | No encontrada |

- Todas las páginas se cargan con `lazy` en el router; la primera carga muestra `SplashScreen` (`HydrateFallback`).
- `RequireAuth` consulta `GET /auth/me`; si no hay sesión redirige a `/login` y recuerda la ruta original.
- El alta rápida no es una ruta: es una hoja inferior global abierta desde el botón flotante.

## Estado

| Tipo de estado | Herramienta |
|----------------|-------------|
| Datos del servidor | **TanStack Query** (`CLAVE_SESION = ['auth','sesion']`; luego `['transactions', filtros]`, `['dashboard', mes]`…) |
| UI global | **Zustand** (`ui.store.ts`) |
| Formularios | **React Hook Form** + `zodResolver` |
| URL | Filtros de listas en *search params* (fase 2) |

- Cualquier 401 (consulta o mutación) marca la sesión como `null` y RequireAuth envía al login.
- No se reintentan errores 4xx; los de red y 5xx se reintentan hasta 2 veces.
- Cerrar sesión limpia toda la caché para no dejar datos financieros en memoria.

## Cliente de la API

- `api.get/post/put/patch/delete` sobre `fetch` con `credentials: 'include'` y base `VITE_API_URL + /api/v1` (vacío en desarrollo → proxy de Vite).
- Devuelve directamente el `data` de la respuesta; los errores llegan como `ApiError { status, code, message, details }` (más `NETWORK_ERROR` sin conexión).

## Componentes de interfaz

Son **componentes propios** (Button, Input, Select, MoneyField, SegmentedControl, Switch, ProgressBar, Sheet, ConfirmSheet, Card, Toaster, Skeleton) sobre Tailwind (Button, Input, Sheet, Skeleton) en lugar de shadcn/ui: cubren la fase 1 con menos dependencias y con las animaciones de Motion integradas. Cuando hagan falta piezas complejas (selects con búsqueda, calendarios, diálogos con trampa de foco) se evaluará agregar los de shadcn/ui (Radix) uno por uno.

## Convenciones de código

- TypeScript estricto (`noUncheckedIndexedAccess`, `noUnused*`). Alias `@/` → `src/`.
- Componentes en `PascalCase.tsx`; el resto `kebab-case.ts`; páginas terminan en `Page`.
- **Comentarios en español en todo el código**: encabezado por archivo y JSDoc en cada componente, hook, función y tipo exportado.
- Montos siempre en centavos; solo se formatean al mostrarse (`formatearDinero`).
- Nada de colores sueltos: solo tokens de `styles/index.css` (`bg-superficie`, `text-apagado`, `text-acento`…).
- Lógica pura (cálculos, formato) en `lib/` con pruebas Vitest; los componentes solo la usan.
- Lint/format con **Biome** (`npm run lint` / `npm run format`).
