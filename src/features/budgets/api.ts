/**
 * Tipos y hooks de presupuestos (`/budgets`).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { claves, invalidarFinanzas } from '@/lib/query-keys';

/** Presupuesto con lo gastado en el mes. */
export interface Presupuesto {
  id: number;
  categoryId: number;
  categoryName: string;
  categoryIcon: string | null;
  categoryColor: string | null;
  amountCents: number;
  thresholds: number[];
  active: boolean;
  month: string;
  spentCents: number;
  remainingCents: number;
  percent: number;
}

export interface DatosPresupuesto {
  categoryId?: number;
  amountCents: number;
  thresholds: number[];
  active: boolean;
}

/** Presupuestos del mes actual. */
export function usePresupuestos() {
  return useQuery({ queryKey: claves.presupuestos, queryFn: () => api.get<Presupuesto[]>('/budgets') });
}

/** Crea (sin id) o edita (con id) un presupuesto. */
export function useGuardarPresupuesto() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, categoryId, ...datos }: DatosPresupuesto & { id?: number }) =>
      id ? api.patch(`/budgets/${id}`, datos) : api.post('/budgets', { categoryId, ...datos }),
    onSuccess: () => invalidarFinanzas(queryClient),
  });
}

/** Elimina un presupuesto. */
export function useEliminarPresupuesto() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/budgets/${id}`),
    onSuccess: () => invalidarFinanzas(queryClient),
  });
}
