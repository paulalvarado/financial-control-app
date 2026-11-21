/**
 * Service worker de la PWA (estrategia injectManifest de vite-plugin-pwa).
 *
 * Responsabilidades:
 *  1. Precache de la app (HTML, JS, CSS, fuentes, iconos) para abrir sin conexión.
 *  2. Navegación SPA: cualquier ruta sirve index.html, excepto /api.
 *  3. Activar la nueva versión cuando el usuario acepta el aviso de actualización.
 *  4. Push de Firebase Cloud Messaging: los mensajes llegan solo con `data` y aquí se construye
 *     la notificación, con la app abierta o cerrada (ver docs/06-notificaciones-push.md).
 *  5. Al tocar una notificación, enfocar la app abierta o abrirla en la ruta indicada.
 *
 * Las respuestas de la API NO se cachean aquí: los datos offline los maneja TanStack Query.
 */
/// <reference lib="webworker" />
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';

declare const self: ServiceWorkerGlobalScope;

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html'), { denylist: [/^\/api\//] }));

/** El aviso "Actualizar" de la app envía SKIP_WAITING para activar la versión nueva. */
self.addEventListener('message', (evento) => {
  if (evento.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

// --- Push (Firebase Cloud Messaging) ------------------------------------------------------
//
// El evento `push` se atiende aquí directamente, sin el SDK de Firebase en el SW. Con el SDK
// (`onBackgroundMessage`), si la app está abierta el mensaje se entrega a la página y NO se
// muestra notificación del sistema; además, si la página aún no escuchaba (p. ej. justo después
// de activar el push), el mensaje se perdía. Así, la notificación se muestra siempre.
// El token sigue obteniéndose con el SDK en la página (`src/lib/firebase.ts`).

/** Datos que la API envía en cada push (ver MensajePush en la API). */
type DatosPush = Record<string, string | undefined>;

/**
 * Extrae los datos del mensaje. FCM entrega un JSON `{ data, notification?, from, ... }`.
 *
 * @param contenido Contenido del evento push (puede faltar o no ser JSON).
 */
function leerDatosPush(contenido: PushMessageData | null): DatosPush {
  try {
    const mensaje = (contenido?.json() ?? {}) as { data?: DatosPush; notification?: { title?: string; body?: string } };
    return { title: mensaje.notification?.title, body: mensaje.notification?.body, ...mensaje.data };
  } catch {
    return { body: contenido?.text() };
  }
}

/**
 * Muestra la notificación del sistema. Los gastos detectados en Gmail llevan botones
 * "Sí / No" (Android y escritorio; iOS no muestra acciones y abre la app).
 */
function mostrarNotificacion(datos: DatosPush) {
  const esDetectado = datos.type === 'detected_expense' && datos.entityId;
  const opciones: NotificationOptions & { actions?: { action: string; title: string }[] } = {
    body: datos.body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-64x64.png',
    tag: datos.tag,
    data: { url: datos.url ?? '/', detectadoId: esDetectado ? datos.entityId : undefined },
  };
  if (esDetectado) {
    opciones.actions = [
      { action: 'aprobar', title: 'Sí, lo hice' },
      { action: 'rechazar', title: 'No fui yo' },
    ];
  }
  return self.registration.showNotification(datos.title ?? 'Financial Control', opciones);
}

/** Avisa a las ventanas abiertas para que refresquen sus datos (ver PushListener). */
async function avisarVentanas(datos: DatosPush) {
  const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  for (const ventana of ventanas) ventana.postMessage({ type: 'PUSH_RECIBIDO', datos });
}

self.addEventListener('push', (evento) => {
  const datos = leerDatosPush(evento.data);
  evento.waitUntil(Promise.all([mostrarNotificacion(datos), avisarVentanas(datos)]));
});

/** URL base de la API (vacía = mismo origen, como en desarrollo con el proxy). */
const URL_API = `${import.meta.env.VITE_API_URL ?? ''}/api/v1`;

/**
 * Aprueba o descarta un gasto detectado desde la notificación (la cookie de sesión viaja porque
 * app y API son del mismo sitio). Devuelve true si la API respondió bien.
 */
async function resolverDetectado(id: string, accion: 'aprobar' | 'rechazar'): Promise<boolean> {
  try {
    const respuesta = await fetch(`${URL_API}/detected-expenses/${id}/${accion === 'aprobar' ? 'approve' : 'reject'}`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    return respuesta.ok;
  } catch {
    return false;
  }
}

/** Al tocar la notificación: resuelve la acción (Sí/No) o abre la app en la ruta indicada. */
self.addEventListener('notificationclick', (evento) => {
  evento.notification.close();
  const datos = (evento.notification.data ?? {}) as { url?: string; detectadoId?: string };
  const url = datos.url ?? '/';

  if ((evento.action === 'aprobar' || evento.action === 'rechazar') && datos.detectadoId) {
    const accion = evento.action;
    const id = datos.detectadoId;
    evento.waitUntil(
      resolverDetectado(id, accion).then(async (ok) => {
        if (ok) {
          await self.registration.showNotification(accion === 'aprobar' ? 'Gasto registrado' : 'Gasto descartado', {
            icon: '/pwa-192x192.png',
            badge: '/pwa-64x64.png',
            tag: `detected_expense-${id}`,
          });
          return;
        }
        // Si faltan datos (categoría o cuenta) o no hay sesión, se abre la pantalla para decidir ahí.
        await self.clients.openWindow('/por-aprobar');
      }),
    );
    return;
  }

  evento.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (ventanas) => {
      for (const ventana of ventanas) {
        if ('focus' in ventana) {
          await ventana.navigate(url).catch(() => undefined);
          return ventana.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
