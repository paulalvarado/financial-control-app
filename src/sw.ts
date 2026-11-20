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

  /** Muestra la notificación a partir de los datos del mensaje. */
  onBackgroundMessage(mensajeria, (mensaje) => {
    const datos = mensaje.data ?? {};
    return self.registration.showNotification(datos.title ?? 'Financial Control', {
      body: datos.body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-64x64.png',
      tag: datos.tag,
      data: { url: datos.url ?? '/' },
    });
  });
}

/** Al tocar la notificación: enfoca una ventana de la app (navegando a la ruta) o abre una nueva. */
self.addEventListener('notificationclick', (evento) => {
  evento.notification.close();
  const url = (evento.notification.data as { url?: string } | undefined)?.url ?? '/';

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
