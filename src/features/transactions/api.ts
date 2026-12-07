/**
 * Tipos y hooks de datos de movimientos (`/transactions`), con lista infinita por cursor,
 * borrado con opción de deshacer y fondos iniciales (ingresos que cuentan para el mes siguiente).
 */
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { claves, invalidarFinanzas } from '@/lib/query-keys';

export type TipoMovimiento = 'income' | 'expense' | 'transfer';
export type OrigenMovimiento = 'manual' | 'recurring' | 'debt_payment' | 'gmail' | 'adjustment';

/** Movimiento tal como lo devuelve la API (con nombres de cuenta y categoría). */
export interface Movimiento {
  id: number;
  type: TipoMovimiento;
  amountCents: number;
  date: string;
  /** Mes `YYYY-MM` al que corresponde un ingreso si no es el de su fecha (fondos iniciales). */
  budgetMonth: string | null;
  description: string | null;
  notes: string | null;
  source: OrigenMovimiento;
  accountId: number;
  accountName: string;
  toAccountId: number | null;
  toAccountName: string | null;
  categoryId: number | null;
  categoryName: string | null;
  categoryIcon: string | null;
  categoryColor: string | null;
}

/** Datos para crear o editar un movimiento. */
export interface DatosMovimiento {
  type: TipoMovimiento;
  amountCents: number;
  accountId: number;
  toAccountId?: number | null;
  categoryId?: number | null;
  date: string;
  /** Solo ingresos: el mes siguiente al de la fecha, o null para su propio mes. */
  budgetMonth?: string | null;
  description?: string | null;
  notes?: string | null;
}

/** Filtros de la lista de movimientos. */
export interface FiltrosMovimientos {
  type?: TipoMovimiento;
  accountId?: number;
  categoryId?: number;
  q?: string;
  from?: string;
  to?: string;
}

/** Página de la lista paginada por cursor. */
interface PaginaMovimientos {
  items: Movimiento[];
  nextCursor: string | null;
}

/** Arma la query string omitiendo valores vacíos. */
function aQuery(parametros: Record<string, string | number | undefined>) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(parametros)) if (v !== undefined && v !== '') qs.set(k, String(v));
  return qs.toString();
}

/**
 * Lista infinita de movimientos: cada página trae 30 y el cursor de la siguiente.
 */
export function useMovimientos(filtros: FiltrosMovimientos = {}) {
  return useInfiniteQuery({
    queryKey: [...claves.movimientos, filtros],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      api.get<PaginaMovimientos>(`/transactions?${aQuery({ ...filtros, limit: 30, cursor: pageParam })}`),
    getNextPageParam: (ultima) => ultima.nextCursor ?? undefined,
  });
}

/** Crea (sin id) o edita (con id) un movimiento. */
export function useGuardarMovimiento() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...datos }: DatosMovimiento & { id?: number }) =>
      id ? api.patch<Movimiento>(`/transactions/${id}`, datos) : api.post<Movimiento>('/transactions', datos),
    onSuccess: () => invalidarFinanzas(queryClient),
  });
}

/** Elimina (lógicamente) un movimiento. */
export function useEliminarMovimiento() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/transactions/${id}`),
    onSuccess: () => invalidarFinanzas(queryClient),
  });
}

/** Deshace la eliminación de un movimiento. */
export function useRestaurarMovimiento() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.post<Movimiento>(`/transactions/${id}/restore`),
    onSuccess: () => invalidarFinanzas(queryClient),
  });
}

/** Ingreso del mes anterior en la pantalla de fondos iniciales. */
export interface IngresoFondoInicial extends Movimiento {
  /** Si ya cuenta como fondo inicial del mes consultado. */
  counts: boolean;
}

/** Fondos iniciales de un mes: ingresos del mes anterior y cuáles cuentan para este. */
export interface FondosIniciales {
  month: string;
  previousMonth: string;
  totalCents: number;
  /** Últimos días del mes que se asignan solos al siguiente (null = desactivado). */
  lastDays: number | null;
  items: IngresoFondoInicial[];
}

/**
 * Ingresos del mes anterior a `mes` y cuáles cuentan como fondos iniciales de `mes`.
 * Su clave cuelga de la de movimientos: se refresca con cualquier cambio financiero.
 */
export function useFondosIniciales(mes: string) {
  return useQuery({
    queryKey: [...claves.movimientos, 'opening-funds', mes],
    queryFn: () => api.get<FondosIniciales>(`/transactions/opening-funds?${aQuery({ month: mes })}`),
  });
}

/** Cambia solo el mes contable de un ingreso (pasarlo al mes siguiente o regresarlo). */
export function useAsignarMesContable() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, budgetMonth }: { id: number; budgetMonth: string | null }) =>
      api.patch<Movimiento>(`/transactions/${id}/budget-month`, { budgetMonth }),
    onSuccess: () => invalidarFinanzas(queryClient),
  });
}

/** Pide a la API la categoría más usada para una descripción parecida. */
export async function sugerirCategoria(texto: string, tipo: 'income' | 'expense') {
  const { categoryId } = await api.get<{ categoryId: number | null }>(
    `/transactions/suggest-category?${aQuery({ q: texto, type: tipo })}`,
  );
  return categoryId;
}
