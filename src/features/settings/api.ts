/**
 * Hooks de ajustes (`/settings`) y de notificaciones push (`/push`): estado, dispositivos,
 * activación en este dispositivo y envío de prueba.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { etiquetaDispositivo, obtenerTokenPush } from '@/lib/firebase';
import { claves } from '@/lib/query-keys';

/** Preferencias visibles de la app. */
export interface Ajustes {
  baseCurrency: string;
  debtReminderDays: number[];
  quietHours: { enabled: boolean; start: string; end: string };
  notificationTypes: Record<string, boolean>;
  /** Fondos iniciales: últimos días del mes cuyos ingresos cuentan para el siguiente (null = no). */
  openingFunds: { lastDays: number | null };
}

export interface Dispositivo {
  id: number;
  label: string;
  active: boolean;
  lastSeenAt: string;
  createdAt: string;
}

/** Preferencias. */
export function useAjustes() {
  return useQuery({ queryKey: claves.ajustes, queryFn: () => api.get<Ajustes>('/settings') });
}

/** Guarda cambios parciales de preferencias (actualiza la caché con la respuesta). */
export function useGuardarAjustes() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (cambios: Partial<Omit<Ajustes, 'baseCurrency'>>) => api.patch<Ajustes>('/settings', cambios),
    onSuccess: (ajustes) => queryClient.setQueryData(claves.ajustes, ajustes),
  });
}

/** Si la API tiene configurada la cuenta de servicio de Firebase. */
export function useEstadoPush() {
  return useQuery({
    queryKey: [...claves.dispositivos, 'estado'],
    queryFn: () => api.get<{ configured: boolean }>('/push/status'),
  });
}

/** Dispositivos registrados para push. */
export function useDispositivos() {
  return useQuery({ queryKey: claves.dispositivos, queryFn: () => api.get<Dispositivo[]>('/push/devices') });
}

/**
 * Registra el token de este dispositivo en la API. Sirve también para refrescarlo al abrir la app.
 */
export async function registrarDispositivo() {
  const token = await obtenerTokenPush();
  return api.post<{ id: number }>('/push/devices', { token, label: etiquetaDispositivo() });
}

/**
 * Pide permiso de notificaciones (solo tras un toque del usuario) y registra el dispositivo.
 */
export function useActivarPush() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const permiso = await Notification.requestPermission();
      if (permiso !== 'granted') {
        throw new Error('No diste permiso de notificaciones. Puedes habilitarlo en los ajustes del navegador.');
      }
      return registrarDispositivo();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: claves.dispositivos }),
  });
}

/** Revoca un dispositivo. */
export function useRevocarDispositivo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/push/devices/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: claves.dispositivos }),
  });
}

/** Envía una notificación de prueba a todos los dispositivos. */
export function useProbarPush() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<{ ok: true; configured: boolean }>('/push/test'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: claves.notificaciones }),
  });
}
