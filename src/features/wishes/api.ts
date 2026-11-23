/**
 * Tipos y hooks de datos de deseos (`/wishes`): lista, detalle con aportes, capacidad de ahorro,
 * plan de compra por frecuencia y registro de la compra.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { claves, invalidarFinanzas } from '@/lib/query-keys';
import type { FrecuenciaPlan } from './lib/frequency';

export type EstadoDeseo = 'active' | 'purchased' | 'cancelled';
export type PrioridadDeseo = 'high' | 'medium' | 'low';

/** Etiquetas de prioridad, de mayor a menor. */
export const PRIORIDADES: Record<PrioridadDeseo, string> = { high: 'Alta', medium: 'Media', low: 'Baja' };

/** Dinero apartado para un deseo (no mueve dinero entre cuentas). */
export interface AporteDeseo {
  id: number;
  wishId: number;
  date: string;
  amountCents: number;
  notes: string | null;
}

/** Deseo con lo ahorrado calculado por la API. */
export interface Deseo {
  id: number;
  name: string;
  priceCents: number;
  categoryId: number | null;
  categoryName: string | null;
  categoryIcon: string | null;
  priority: PrioridadDeseo;
  annualInterestRateBp: number | null;
  targetDate: string | null;
  url: string | null;
  notes: string | null;
  status: EstadoDeseo;
  purchasedAt: string | null;
  transactionId: number | null;
  debtId: number | null;
  createdAt: string;
  savedCents: number;
  remainingCents: number;
  percentSaved: number;
  contributionCount: number;
  lastContributionDate: string | null;
  contributions?: AporteDeseo[];
}

/** Campos editables de un deseo. */
export interface DatosDeseo {
  name: string;
  priceCents: number;
  categoryId: number | null;
  priority: PrioridadDeseo;
  annualInterestRateBp: number | null;
  targetDate: string | null;
  url: string | null;
  notes: string | null;
  status?: 'active' | 'cancelled';
}

/** Capacidad de ahorro mensual estimada desde el historial de movimientos. */
export interface CapacidadAhorro {
  /** `history`: meses completos · `current_month`: mes en curso · `none`: sin movimientos. */
  basis: 'history' | 'current_month' | 'none';
  months: { month: string; incomeCents: number; expenseCents: number }[];
  averageIncomeCents: number;
  averageExpenseCents: number;
  freeCents: number;
  suggestedPercent: number;
  suggestedMonthlyCents: number;
}

/** Opciones de compra para una frecuencia. */
export interface OpcionPlan {
  frequency: FrecuenciaPlan;
  perPeriodCents: number;
  cash: { periods: number; amountPerPeriodCents: number; estimatedDate: string } | null;
  installments: {
    count: number;
    installmentCents: number;
    totalCents: number;
    interestCents: number;
    lastDate: string;
  } | null;
  target: { periods: number; amountPerPeriodCents: number; reachable: boolean } | null;
}

/** Qué recomienda la API: comprar ya, a cuotas sin intereses, ahorrar o no alcanza. */
export type TipoRecomendacion = 'buy_now' | 'installments' | 'save' | 'no_capacity';

/** Plan completo de compra de un deseo. */
export interface PlanDeseo {
  today: string;
  priceCents: number;
  savedCents: number;
  remainingCents: number;
  monthlyBudgetCents: number;
  usingSuggested: boolean;
  preferredFrequency: FrecuenciaPlan;
  annualInterestRateBp: number | null;
  targetDate: string | null;
  capacity: CapacidadAhorro;
  options: OpcionPlan[];
  recommendation: { kind: TipoRecomendacion; frequency: FrecuenciaPlan; interestAvoidedCents: number };
}

/** Datos para registrar la compra según cómo se pagó. */
export type DatosCompra =
  | { mode: 'none'; date: string }
  | { mode: 'cash'; date: string; accountId: number; categoryId?: number; amountCents?: number }
  | {
      mode: 'installments';
      date: string;
      frequency: 'weekly' | 'semimonthly' | 'monthly';
      installments: number;
      installmentCents: number;
      annualInterestRateBp: number | null;
      downPaymentCents: number;
      accountId?: number;
      categoryId?: number;
      counterparty: string | null;
    };

/** Todos los deseos (se separan por estado en el cliente). */
export function useDeseos() {
  return useQuery({ queryKey: claves.deseos, queryFn: () => api.get<Deseo[]>('/wishes') });
}

/** Detalle de un deseo con sus aportes. */
export function useDeseo(id: number) {
  return useQuery({ queryKey: claves.deseo(id), queryFn: () => api.get<Deseo>(`/wishes/${id}`) });
}

/**
 * Plan de compra. Sin `mensualCentavos` la API usa el monto sugerido según la capacidad de ahorro.
 * Mientras se escribe otro monto se mantiene el plan anterior en pantalla (sin parpadeos).
 */
export function usePlanDeseo(id: number, mensualCentavos: number | null) {
  return useQuery({
    queryKey: [...claves.deseo(id), 'plan', mensualCentavos],
    queryFn: () =>
      api.get<PlanDeseo>(`/wishes/${id}/plan${mensualCentavos === null ? '' : `?monthlyCents=${mensualCentavos}`}`),
    placeholderData: keepPreviousData,
  });
}

/** Crea (sin id) o edita (con id) un deseo. */
export function useGuardarDeseo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...datos }: Partial<DatosDeseo> & { id?: number }) =>
      id ? api.patch<Deseo>(`/wishes/${id}`, datos) : api.post<Deseo>('/wishes', datos),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: claves.deseos }),
  });
}

/** Elimina un deseo y sus aportes. */
export function useEliminarDeseo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/wishes/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: claves.deseos }),
  });
}

/** Aparta dinero para un deseo. */
export function useAgregarAporte(idDeseo: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (datos: { amountCents: number; date: string; notes?: string | null }) =>
      api.post<Deseo>(`/wishes/${idDeseo}/contributions`, datos),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: claves.deseos });
      queryClient.invalidateQueries({ queryKey: claves.dashboard });
    },
  });
}

/** Quita un aporte. */
export function useEliminarAporte(idDeseo: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (idAporte: number) => api.delete<Deseo>(`/wishes/${idDeseo}/contributions/${idAporte}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: claves.deseos });
      queryClient.invalidateQueries({ queryKey: claves.dashboard });
    },
  });
}

/** Registra la compra (puede crear un gasto y/o una deuda: se invalidan todas las finanzas). */
export function useComprarDeseo(idDeseo: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (datos: DatosCompra) => api.post<Deseo>(`/wishes/${idDeseo}/purchase`, datos),
    onSuccess: () => invalidarFinanzas(queryClient),
  });
}
