# Financial Control — App

PWA de **Financial Control**, una app personal de finanzas pensada para el teléfono: registrar un gasto en segundos, ver cuánto hay, cuánto se gastó este mes y qué toca pagar pronto, con avisos para no olvidar pagos ni pasarse del presupuesto.

La API está en [financial-control-api](https://github.com/paulalvarado/financial-control-api), junto con la [documentación general](https://github.com/paulalvarado/financial-control-api/blob/main/docs/general/README.md).

## Qué hace

- **Inicio** que responde tres preguntas: cuánto tengo, cuánto he gastado este mes y qué tengo que pagar pronto.
- **Alta rápida** siempre visible, con fecha, cuenta y categoría sugeridas.
- **Cuentas, movimientos, deudas, presupuestos, recurrentes y deseos,** con su plan de ahorro.
- **Contar efectivo:** arqueo por billetes y monedas con la diferencia contra el saldo.
- **Por aprobar:** los gastos detectados en Gmail se aprueban o rechazan con gestos o desde la notificación.
- **Reportes:** ingresos contra gastos, gasto por categoría y evolución de la deuda, con gráficas propias en SVG.

## Detalles técnicos

- **PWA instalable** con service worker propio (Workbox, `injectManifest`) y notificaciones push con Firebase Cloud Messaging, incluidas acciones *Sí / No* en la notificación.
- **Offline para consultas:** caché de TanStack Query persistida en IndexedDB.
- **Animaciones** con Motion (`LazyMotion` + `m.*`): transiciones entre páginas, hojas inferiores con gestos y montos que cuentan; solo `transform` y `opacity`, y respetando `prefers-reduced-motion`.
- Formularios con React Hook Form + Zod, estado global con Zustand y lógica pura con pruebas en Vitest.

## Stack

React 19 · TypeScript · Vite · Tailwind CSS 4 · Motion · TanStack Query · React Router · Zustand · React Hook Form + Zod · Firebase Messaging · vite-plugin-pwa · Vitest · Biome

## Correr en local

Con la [API](https://github.com/paulalvarado/financial-control-api) levantada en Docker en el puerto 3000, crea un `.env` con las variables descritas en [docs/desarrollo.md](docs/desarrollo.md) y luego:

```bash
npm install
npm run dev          # http://localhost:5173 (proxy de /api hacia la API)
npm test
```

## Documentación

- [Documentación de la app](docs/README.md): arquitectura, UI/UX y animaciones, PWA y notificaciones, desarrollo y despliegue.
- [Documentación general](https://github.com/paulalvarado/financial-control-api/blob/main/docs/general/README.md): visión, modelo de datos, integración con Gmail, seguridad y decisiones.
