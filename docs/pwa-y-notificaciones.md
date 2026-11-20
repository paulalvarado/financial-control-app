# PWA y notificaciones (App)

Visión general de alertas y tipos de notificación: [docs/06-notificaciones-push.md](../../docs/06-notificaciones-push.md).

## Configuración PWA (`vite-plugin-pwa`)

- Estrategia **`injectManifest`**: el service worker lo escribimos nosotros en `src/sw.ts` y el plugin inyecta la lista de precache. Es necesario porque la PWA y Firebase Messaging deben compartir **un único SW**.
- `registerType: 'prompt'`: cuando hay versión nueva se muestra un toast "Nueva versión disponible · Actualizar" (no se recarga sola en medio de un registro).
- `devOptions: { enabled: true, type: 'module' }` para probar el SW en `npm run dev`.

### Manifest

| Campo | Valor |
|-------|-------|
| `name` / `short_name` | Financial Control / Finanzas |
| `display` | `standalone` |
| `start_url` / `scope` | `/` |
| `orientation` | `portrait` |
| `theme_color` / `background_color` | Según tokens del tema |
| `icons` | 192, 512 y 512 `maskable` (PNG) |
| `shortcuts` | "Nuevo gasto" (`/?new=expense`), "Por aprobar" (`/approvals`) |

En `index.html`: `apple-touch-icon`, `meta name="apple-mobile-web-app-capable"` y `theme-color` para iOS.

## Service worker (`src/sw.ts`)

Responsabilidades:

1. **Precache** de la app: `precacheAndRoute(self.__WB_MANIFEST)` y `NavigationRoute` hacia `index.html` (la app abre sin red).
2. **Firebase Messaging en segundo plano**: `initializeApp(config)` + `getMessaging()` + `onBackgroundMessage()` desde `firebase/messaging/sw`; la configuración se toma de `import.meta.env.VITE_FIREBASE_*` (Vite la reemplaza al compilar el SW).
3. **Mostrar la notificación** con `showNotification(title, { body, icon, badge, tag, data, actions })` a partir del payload `data`.
4. **`notificationclick`**: si `event.action` es `approve`/`reject`, llama a la API y muestra confirmación; si no, enfoca una ventana existente o abre `data.url`.
5. **No** cachear respuestas de la API en el SW: los datos offline los maneja TanStack Query persistido en IndexedDB (evita servir datos de sesión desde caché).

## Implementación (fase 3 y 5)

- `src/lib/firebase.ts`: carga diferida del SDK, `obtenerTokenPush()` con el registro del SW de la PWA y `escucharMensajes()` en primer plano.
- `components/layout/PushListener.tsx`: si ya hay permiso, refresca el token al abrir la app y muestra los mensajes en primer plano como aviso.
- `src/sw.ts`: `onBackgroundMessage` arma la notificación desde `data`; los gastos de Gmail llevan acciones **Sí, lo hice / No fui yo** que llaman a la API desde el SW (si falla, abre `/por-aprobar`).
- Configuración pendiente (VAPID y cuenta de servicio): `docs/12-configuracion-externa.md`.

## Activar notificaciones en un dispositivo

1. Ajustes → Notificaciones → **Activar en este dispositivo** (el permiso se pide solo tras este gesto).
2. `Notification.requestPermission()` → si es `granted`:
3. `getToken(messaging, { vapidKey: VITE_FIREBASE_VAPID_KEY, serviceWorkerRegistration })` usando el registro del SW de la PWA.
4. `POST /api/v1/push/devices` con el token y una etiqueta del dispositivo.
5. Botón **Enviar prueba** (`POST /api/v1/push/test`).
6. Si el permiso está `denied`, se muestran instrucciones para habilitarlo desde el navegador.

En primer plano, `onMessage()` muestra un toast animado e invalida las queries relacionadas (`notifications`, `dashboard`, `approvals`).

## iOS

- El push web solo funciona con la PWA **instalada** ("Compartir → Agregar a inicio") en iOS 16.4+.
- La app detecta iOS sin instalar (`navigator.standalone === false`) y muestra una guía para instalarla antes de ofrecer notificaciones.
- Las acciones (Sí/No) no aparecen en iOS: tocar la notificación abre `/approvals`.

## Offline

| Situación | Comportamiento |
|-----------|----------------|
| Abrir sin red | Shell desde precache + últimos datos desde IndexedDB, con aviso "Sin conexión" |
| Consultar | Datos en caché con indicador de "última actualización" |
| Registrar un gasto sin red | MVP: botón deshabilitado con aviso. Mejora futura: cola de mutaciones pausadas de TanStack Query que se envían al reconectar |

## Probar en el teléfono durante el desarrollo

El SW y el push requieren HTTPS (salvo `localhost`). Para probar en el teléfono: usar el despliegue en Dokploy o un túnel HTTPS temporal hacia `localhost:5173`.
