/**
 * Tipos y hooks de recurrentes (`/recurring`).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { claves, invalidarFinanzas } from '@/lib/query-keys';

/** `biweekly` = cada 14 días; `semimonthly` = quincenal (días 15 y fin de mes). */
export type FrecuenciaRecurrente = 'weekly' | 'biweekly' | 'semimonthly' | 'monthly' | 'yearly';
export type ModoRecurrente = 'remind' | 'auto';

export const FRECUENCIAS_RECURRENTE: Record<FrecuenciaRecurrente, string> = {
  monthly: 'Mensual',
  semimonthly: 'Quincenal',
  biweekly: 'Cada 2 semanas',
  weekly: 'Semanal',
  yearly: 'Anual',
};

export interface Recurrente {
  id: number;
  name: string;
  type: 'income' | 'expense';
  amountCents: number;
  accountId: number;
  accountName: string;
  categoryId: number;
  categoryName: string;
  categoryIcon: string | null;
  categoryColor: string | null;
  frequency: FrecuenciaRecurrente;
  dayOfMonth: number | null;
  nextDate: string;
  mode: ModoRecurrente;
  /** Hasta cuántos días antes de `nextDate` puede llegar (0 = llega en su fecha). */
  earlyDays: number;
  active: boolean;
  notes: string | null;
}

export interface DatosRecurrente {
  name: string;
  type: 'income' | 'expense';
  amountCents: number;
  accountId: number;
  categoryId: number;
  frequency: FrecuenciaRecurrente;
  nextDate: string;
  dayOfMonth?: number | null;
  mode: ModoRecurrente;
  earlyDays?: number;
  active?: boolean;
}

/** Reglas recurrentes. */
export function useRecurrentes() {
  return useQuery({ queryKey: claves.recurrentes, queryFn: () => api.get<Recurrente[]>('/recurring') });
}

/** Invalida recurrentes y todo lo financiero (registrar una ocurrencia crea un movimiento). */
function useInvalidar() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: claves.recurrentes });
    invalidarFinanzas(queryClient);
  };
}

/** Crea (sin id) o edita (con id) una regla. */
export function useGuardarRecurrente() {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: ({ id, ...datos }: Partial<DatosRecurrente> & { id?: number }) =>
      id ? api.patch<Recurrente>(`/recurring/${id}`, datos) : api.post<Recurrente>('/recurring', datos),
    onSuccess: invalidar,
  });
}

/** Elimina una regla. */
export function useEliminarRecurrente() {
  const invalidar = useInvalidar();
  return useMutation({ mutationFn: (id: number) => api.delete(`/recurring/${id}`), onSuccess: invalidar });
}

/**
 * Registra (confirma) la ocurrencia pendiente, opcionalmente con otro monto o fecha. Sin fecha,
 * la API usa hoy si llegó antes de su fecha, o la fecha programada.
 */
export function useRegistrarOcurrencia() {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: ({ id, amountCents, date }: { id: number; amountCents?: number; date?: string }) =>
      api.post(`/recurring/${id}/register`, {
        ...(amountCents ? { amountCents } : {}),
        ...(date ? { date } : {}),
      }),
    onSuccess: invalidar,
  });
}

/** Salta la ocurrencia pendiente. */
export function useSaltarOcurrencia() {
  const invalidar = useInvalidar();
  return useMutation({ mutationFn: (id: number) => api.post(`/recurring/${id}/skip`), onSuccess: invalidar });
}
