/**
 * Integración de notificaciones mientras la app está abierta:
 * - Si el permiso ya está concedido, vuelve a registrar el token al abrir la app (los tokens
 *   pueden rotar y así la API sabe que el dispositivo sigue activo).
 * - Cuando llega un push, el service worker muestra la notificación del sistema (también con la
 *   app abierta) y avisa a la página con `PUSH_RECIBIDO`; aquí solo se refrescan los datos.
 * No renderiza nada.
 */
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { registrarDispositivo } from '@/features/settings/api';
import { firebaseConfigurado } from '@/lib/firebase';
import { claves } from '@/lib/query-keys';

/** Mensaje que envía `src/sw.ts` a las ventanas al recibir un push. */
interface MensajePushRecibido {
  type: 'PUSH_RECIBIDO';
  datos: Record<string, string | undefined>;
}

/**
 * Componente sin interfaz; se monta una vez dentro del AppShell (solo con sesión iniciada).
 */
export function PushListener() {
  const queryClient = useQueryClient();

  // Refresco silencioso del token: si falla no se interrumpe nada.
  useEffect(() => {
    if (!firebaseConfigurado || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    registrarDispositivo().catch(() => undefined);
  }, []);

  // Refresca los datos afectados por el push (no depende del permiso: escucha desde el inicio).
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const alRecibir = (evento: MessageEvent<MensajePushRecibido>) => {
      if (evento.data?.type !== 'PUSH_RECIBIDO') return;
      queryClient.invalidateQueries({ queryKey: claves.notificaciones });
      queryClient.invalidateQueries({ queryKey: claves.dashboard });
      if (evento.data.datos.type === 'detected_expense') queryClient.invalidateQueries({ queryKey: claves.porAprobar });
    };
    navigator.serviceWorker.addEventListener('message', alRecibir);
    return () => navigator.serviceWorker.removeEventListener('message', alRecibir);
  }, [queryClient]);

  return null;
}
