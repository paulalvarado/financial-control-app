/**
 * Service worker de la PWA (estrategia injectManifest de vite-plugin-pwa).
 *
 * Responsabilidades:
 *  1. Precache de la app (HTML, JS, CSS, fuentes, iconos) para abrir sin conexión.
 *  2. Navegación SPA: cualquier ruta sirve index.html, excepto /api.
 *  3. Activar la nueva versión cuando el usuario acepta el aviso de actualización.
 *  4. Firebase Cloud Messaging en segundo plano: los mensajes llegan solo con `data` y aquí se
 *     construye la notificación (ver docs/06-notificaciones-push.md).
 *  5. Al tocar una notificación, enfocar la app abierta o abrirla en la ruta indicada.
 *
 * Las respuestas de la API NO se cachean aquí: los datos offline los maneja TanStack Query.
 */
/// <reference lib="webworker" />
import { initializeApp } from 'firebase/app';
import { getMessaging, onBackgroundMessage } from 'firebase/messaging/sw';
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

// --- Firebase Cloud Messaging -------------------------------------------------------------

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

if (config.apiKey && config.projectId && config.appId) {
  const mensajeria = getMessaging(initializeApp(config));

  /**
   * Muestra la notificación a partir de los datos del mensaje. Los gastos detectados en Gmail
   * llevan botones "Sí / No" (Android y escritorio; iOS no muestra acciones y abre la app).
   */
  onBackgroundMessage(mensajeria, (mensaje) => {
    const datos = mensaje.data ?? {};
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
  });
}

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
