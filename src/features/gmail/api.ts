/**
 * Tipos y hooks de la integración con Gmail: estado y conexión (`/gmail`), reglas
 * (`/email-rules`) y gastos detectados por aprobar (`/detected-expenses`).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { claves, invalidarFinanzas } from '@/lib/query-keys';

export interface EstadoGmail {
  configured: boolean;
  connected: boolean;
  email: string | null;
  lastSyncAt: string | null;
  pendingCount: number;
}

export interface ReglaCorreo {
  id: number;
  name: string;
  fromPattern: string;
  subjectPattern: string | null;
  amountRegex: string;
  merchantRegex: string | null;
  defaultCategoryId: number | null;
  defaultAccountId: number | null;
  active: boolean;
  categoryName: string | null;
  accountName: string | null;
}

export type DatosRegla = Omit<ReglaCorreo, 'id' | 'categoryName' | 'accountName'>;

export interface GastoDetectado {
  id: number;
  fromAddress: string;
  subject: string;
  snippet: string | null;
  receivedAt: string;
  amountCents: number;
  currency: string;
  merchant: string | null;
  suggestedCategoryId: number | null;
  suggestedAccountId: number | null;
  possibleDuplicateId: number | null;
  status: 'pending' | 'approved' | 'rejected';
}

export interface AjustesAprobacion {
  amountCents?: number;
  categoryId?: number;
  accountId?: number;
  description?: string;
}

/** Estado de la conexión con Gmail. */
export function useEstadoGmail() {
  return useQuery({ queryKey: [...claves.gmail, 'estado'], queryFn: () => api.get<EstadoGmail>('/gmail/status') });
}

/** Pide la URL de consentimiento de Google y redirige a ella. */
export async function iniciarConexionGmail() {
  const { url } = await api.get<{ url: string }>('/gmail/connect-url');
  window.location.href = url;
}

/** Invalida todo lo relacionado con Gmail y aprobaciones. */
function useInvalidarGmail() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: claves.gmail });
    queryClient.invalidateQueries({ queryKey: claves.porAprobar });
    queryClient.invalidateQueries({ queryKey: claves.dashboard });
  };
}

/** Sincroniza ahora. */
export function useSincronizarGmail() {
  const invalidar = useInvalidarGmail();
  return useMutation({
    mutationFn: () => api.post<{ checked: number; detected: number }>('/gmail/sync'),
    onSuccess: invalidar,
  });
}

/** Desconecta la cuenta (revoca el acceso en Google). */
export function useDesconectarGmail() {
  const invalidar = useInvalidarGmail();
  return useMutation({ mutationFn: () => api.delete('/gmail'), onSuccess: invalidar });
}

/** Reglas de extracción. */
export function useReglas() {
  return useQuery({ queryKey: [...claves.gmail, 'reglas'], queryFn: () => api.get<ReglaCorreo[]>('/email-rules') });
}

/** Crea (sin id) o edita (con id) una regla. */
export function useGuardarRegla() {
  const invalidar = useInvalidarGmail();
  return useMutation({
    mutationFn: ({ id, ...datos }: Partial<DatosRegla> & { id?: number }) =>
      id ? api.patch(`/email-rules/${id}`, datos) : api.post('/email-rules', datos),
    onSuccess: invalidar,
  });
}

/** Elimina una regla. */
export function useEliminarRegla() {
  const invalidar = useInvalidarGmail();
  return useMutation({ mutationFn: (id: number) => api.delete(`/email-rules/${id}`), onSuccess: invalidar });
}

/** Prueba expresiones contra un texto pegado. */
export function useProbarRegla() {
  return useMutation({
    mutationFn: (datos: { amountRegex: string; merchantRegex?: string | null; text: string }) =>
      api.post<{ matched: boolean; amountCents?: number; merchant?: string | null }>('/email-rules/test', datos),
  });
}

/** Gastos detectados pendientes de aprobar. */
export function usePorAprobar() {
  return useQuery({
    queryKey: claves.porAprobar,
    queryFn: () => api.get<GastoDetectado[]>('/detected-expenses?status=pending'),
  });
}

/** Aprueba un gasto detectado (crea el movimiento). */
export function useAprobar() {
  const queryClient = useQueryClient();
  const invalidar = useInvalidarGmail();
  return useMutation({
    mutationFn: ({ id, ...ajustes }: AjustesAprobacion & { id: number }) =>
      api.post(`/detected-expenses/${id}/approve`, ajustes),
    onSuccess: () => {
      invalidar();
      invalidarFinanzas(queryClient);
    },
  });
}

/** Descarta un gasto detectado. */
export function useRechazar() {
  const invalidar = useInvalidarGmail();
  return useMutation({ mutationFn: (id: number) => api.post(`/detected-expenses/${id}/reject`), onSuccess: invalidar });
}

/** Aprueba los que ya tienen categoría y cuenta y no parecen duplicados. */
export function useAprobarListos() {
  const queryClient = useQueryClient();
  const invalidar = useInvalidarGmail();
  return useMutation({
    mutationFn: () => api.post<{ approved: number }>('/detected-expenses/approve-all'),
    onSuccess: () => {
      invalidar();
      invalidarFinanzas(queryClient);
    },
  });
}
