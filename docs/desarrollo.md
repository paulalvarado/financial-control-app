# Desarrollo y despliegue (App)

## Requisitos

- Node.js LTS y npm instalados en la PC (la app **no** corre en Docker durante el desarrollo, para máximo rendimiento de Vite).
- La API levantada en Docker en `http://localhost:3000` (ver [entorno de la API](https://github.com/paulalvarado/financial-control-api/blob/main/docs/entorno-docker.md)).

## Archivo `.env`

Un **único** `.env` en la raíz del repo (en `.gitignore`). Sin archivos de ejemplo ni variantes por entorno. En producción las mismas variables se cargan como *build arguments* en Dokploy.

Todas las variables `VITE_*` terminan dentro del bundle: **son públicas**. Nunca poner secretos aquí.

| Variable | Desarrollo | Producción | Descripción |
|----------|-----------|-----------|-------------|
| `VITE_API_URL` | vacío | `https://api.<dominio>` | Base de la API; vacío = usa el proxy `/api` de Vite |
| `VITE_DEV_API_PROXY` | `http://localhost:3000` | — | Destino del proxy en `npm run dev` |
| `VITE_FIREBASE_API_KEY` | | | Config web de Firebase |
| `VITE_FIREBASE_AUTH_DOMAIN` | | | |
| `VITE_FIREBASE_PROJECT_ID` | | | |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | | | |
| `VITE_FIREBASE_APP_ID` | | | |
| `VITE_FIREBASE_VAPID_KEY` | | | Clave pública de Web Push (Firebase → Cloud Messaging → Web Push certificates). Pasos en `docs/12-configuracion-externa.md` |

## Comandos

```bash
npm install
npm run dev          # Vite en http://localhost:5173 con HMR
npm run build        # Typecheck + build de producción en dist/ (incluye SW y manifest)
npm run preview      # Sirve dist/ localmente para probar la PWA real
npm run typecheck
npm run lint         # Biome (npm run format para corregir)
npm test             # Vitest (lógica de lib/)
npm run icons        # Regenera los PNG de la PWA desde public/favicon.svg
```

Versiones base (al iniciar la fase 1): React 19, Vite 8, React Router 8, Motion 14, Tailwind CSS 4, TanStack Query 5, TypeScript 7, Node 24 LTS.

Notas:
- **Vitest en Git Bash**: ejecutar `npm test` desde PowerShell o cmd. En Git Bash la unidad queda como `c:` (minúscula), Node carga `vitest` dos veces y todas las pruebas fallan con *Cannot read properties of undefined (reading 'config')*.
- React Router 8 ya no acepta `fallbackElement` en `RouterProvider`: la pantalla de carga inicial se define con `HydrateFallback` en la ruta raíz.
- El service worker se compila con su propio `tsconfig.sw.json` (lib `WebWorker`), porque mezclar `DOM` y `WebWorker` en el mismo proyecto produce conflictos de tipos.

## Proxy de desarrollo (`vite.config.ts`)

```ts
server: {
  port: 5173,
  proxy: {
    '/api': { target: env.VITE_DEV_API_PROXY, changeOrigin: true },
  },
},
```

Así la app y la API comparten origen en desarrollo: la cookie de sesión funciona sin CORS. La API debe tener `APP_URL=http://localhost:5173`.

## Despliegue en Dokploy

- *Application* desde git, build type **Dockerfile**.
- *Build arguments*: todas las `VITE_*` con valores de producción.
- Dominio `app.<dominio>`, puerto `80`, HTTPS con Let's Encrypt.

### Dockerfile (previsto)

```dockerfile
FROM node:lts-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG VITE_API_URL VITE_FIREBASE_API_KEY VITE_FIREBASE_AUTH_DOMAIN VITE_FIREBASE_PROJECT_ID \
    VITE_FIREBASE_MESSAGING_SENDER_ID VITE_FIREBASE_APP_ID VITE_FIREBASE_VAPID_KEY
RUN npm run build

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
```

### nginx.conf (puntos clave)

```nginx
location / {
  try_files $uri $uri/ /index.html;          # fallback SPA
}
location = /index.html            { add_header Cache-Control "no-cache"; }
location = /sw.js                 { add_header Cache-Control "no-cache"; }
location = /manifest.webmanifest  { add_header Cache-Control "no-cache"; }
location /assets/ {
  add_header Cache-Control "public, max-age=31536000, immutable";
}
gzip on;
gzip_types text/css application/javascript application/json image/svg+xml;
```

`.dockerignore` debe excluir `node_modules`, `dist` y `.env` (las variables entran por build args, no copiando el archivo).
