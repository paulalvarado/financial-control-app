/**
 * Tipos y hook del dashboard (`GET /dashboard`).
 */
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { claves } from '@/lib/query-keys';
import type { Movimiento } from '../transactions/api';

/** Pago próximo (cuota de deuda o gasto recurrente). */
export interface ProximoPago {
  kind: 'debt' | 'recurring';
  id: number;
  name: string;
  amountCents: number | null;
  dueDate: string;
  daysLeft: number;
  direction: 'out' | 'in';
}

/** Ingreso recurrente (salario) que ya pudo haber llegado y espera confirmación. */
export interface IngresoPorConfirmar {
  id: number;
  name: string;
  amountCents: number;
  accountName: string;
  expectedDate: string;
  windowStart: string;
  /** Días hasta la fecha programada (negativo si ya pasó). */
  daysLeft: number;
  mode: 'remind' | 'auto';
}

/** Presupuesto que superó el 80 % (fase 3). */
export interface PresupuestoEnRiesgo {
  id: number;
  categoryName: string;
  categoryIcon: string | null;
  categoryColor: string | null;
  spentCents: number;
  amountCents: number;
  percent: number;
}

/** Resumen de deseos: cuántos hay activos y el más importante con su avance. */
export interface ResumenDeseos {
  activeCount: number;
  top: { id: number; name: string; priceCents: number; savedCents: number; percentSaved: number } | null;
}

/**
 * Totales de un mes. Los ingresos se cuentan por su mes contable: incluyen los fondos iniciales
 * (ingresos del mes anterior pasados a este) y excluyen los que pasan al siguiente.
 */
export interface TotalesMes {
  incomeCents: number;
  expenseCents: number;
  /** Ingresos del mes anterior que cuentan para este (ya incluidos en `incomeCents`). */
  openingFundsCents: number;
  /** Ingresos de este mes que cuentan para el siguiente (no incluidos en `incomeCents`). */
  carriedOverCents: number;
}

export interface Dashboard {
  month: string;
  today: string;
  netWorthCents: number;
  /** Efectivo en la mano: suma de las cuentas de tipo efectivo. */
  cashCents: number;
  currentMonth: TotalesMes;
  previousMonth: TotalesMes;
  debts: { iOweCents: number; owedToMeCents: number; activeCount: number };
  upcomingPayments: ProximoPago[];
  /** Ingresos por confirmar (salario que puede llegar antes de su fecha). */
  incomeToConfirm?: IngresoPorConfirmar[];
  recentTransactions: Movimiento[];
  budgetsAtRisk: PresupuestoEnRiesgo[];
  pendingApprovals: number;
  unreadNotifications?: number;
  wishes?: ResumenDeseos;
}

/** Resumen del mes actual para la pantalla de inicio. */
export function useDashboard() {
  return useQuery({ queryKey: claves.dashboard, queryFn: () => api.get<Dashboard>('/dashboard') });
}
