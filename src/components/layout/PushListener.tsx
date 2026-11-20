/**
 * Integración de notificaciones mientras la app está abierta:
 * - Si el permiso ya está concedido, vuelve a registrar el token al abrir la app (los tokens
 *   pueden rotar y así la API sabe que el dispositivo sigue activo).
 * - Muestra los mensajes que llegan en primer plano como aviso dentro de la app y refresca los
 *   datos afectados.
 * No renderiza nada.
 */
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { registrarDispositivo } from '@/features/settings/api';
import { escucharMensajes, firebaseConfigurado } from '@/lib/firebase';
import { claves } from '@/lib/query-keys';
import { avisar } from '../ui/Toaster';

/**
 * Componente sin interfaz; se monta una vez dentro del AppShell (solo con sesión iniciada).
 */
export function PushListener() {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!firebaseConfigurado || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;

    // Refresco silencioso del token: si falla no se interrumpe nada.
    registrarDispositivo().catch(() => undefined);

    let dejarDeEscuchar: (() => void) | undefined;
    escucharMensajes((datos) => {
      avisar({ mensaje: datos.title ?? 'Nueva notificación' });
      queryClient.invalidateQueries({ queryKey: claves.notificaciones });
      queryClient.invalidateQueries({ queryKey: claves.dashboard });
    })
      .then((fn) => {
        dejarDeEscuchar = fn;
      })
      .catch(() => undefined);

    return () => dejarDeEscuchar?.();
  }, [queryClient]);

  return null;
}
