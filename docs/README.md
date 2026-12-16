# financial-control-app — Base de conocimientos

PWA de Financial Control. En desarrollo corre con el **Node/npm instalado en la PC** (`npm run dev`) para máximo rendimiento; en producción se sirve como build estático en Dokploy.

**Stack**: React · Vite · TypeScript · Tailwind CSS · Motion · React Router · TanStack Query · Zustand · React Hook Form + Zod · lucide-react · vite-plugin-pwa · Firebase Messaging · gráficas propias en SVG/HTML.

**Diseño**: opción B · Noche (ver [UI/UX y animaciones](ui-ux-y-animaciones.md)).

## Índice

| Documento | Contenido |
|-----------|-----------|
| [Arquitectura y convenciones](arquitectura.md) | Estructura de carpetas, rutas, estado, cliente de la API |
| [UI/UX y animaciones](ui-ux-y-animaciones.md) | Navegación, patrones de pantalla, sistema de animaciones con Motion |
| [PWA y notificaciones](pwa-y-notificaciones.md) | Manifest, service worker, Firebase Messaging, offline |
| [Desarrollo y despliegue](desarrollo.md) | `.env`, comandos, proxy, build para Dokploy |

## Inicio rápido

```bash
cd financial-control-app
npm install
npm run dev        # http://localhost:5173 (requiere la API en Docker en :3000)
```

## Documentación general

Visión, modelo de datos, reglas de negocio y despliegue global: [financial-control-api/docs/general](https://github.com/paulalvarado/financial-control-api/blob/main/docs/general/README.md).
