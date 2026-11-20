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

export interface Dashboard {
  month: string;
  today: string;
  netWorthCents: number;
  currentMonth: { incomeCents: number; expenseCents: number };
  previousMonth: { incomeCents: number; expenseCents: number };
  debts: { iOweCents: number; owedToMeCents: number; activeCount: number };
  upcomingPayments: ProximoPago[];
  recentTransactions: Movimiento[];
  budgetsAtRisk: PresupuestoEnRiesgo[];
  pendingApprovals: number;
  unreadNotifications?: number;
}

/** Resumen del mes actual para la pantalla de inicio. */
export function useDashboard() {
  return useQuery({ queryKey: claves.dashboard, queryFn: () => api.get<Dashboard>('/dashboard') });
}
