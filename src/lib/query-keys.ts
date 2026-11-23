/**
 * Claves de TanStack Query centralizadas e invalidación conjunta de los datos financieros.
 * Un movimiento afecta saldos, dashboard, deudas, reportes y planes de deseos: tras cualquier escritura se
 * invalidan todos juntos para que la interfaz quede coherente.
 */
import type { QueryClient } from '@tanstack/react-query';

export const claves = {
  dashboard: ['dashboard'] as const,
  cuentas: ['accounts'] as const,
  cuenta: (id: number) => ['accounts', id] as const,
  categorias: ['categories'] as const,
  movimientos: ['transactions'] as const,
  deudas: ['debts'] as const,
  deuda: (id: number) => ['debts', id] as const,
  presupuestos: ['budgets'] as const,
  recurrentes: ['recurring'] as const,
  notificaciones: ['notifications'] as const,
  ajustes: ['settings'] as const,
  dispositivos: ['push-devices'] as const,
  reportes: ['reports'] as const,
  gmail: ['gmail'] as const,
  porAprobar: ['detected-expenses'] as const,
  deseos: ['wishes'] as const,
  deseo: (id: number) => ['wishes', id] as const,
  ahorroDeseos: ['wishes', 'savings'] as const,
};

/**
 * Invalida todo lo que depende de los movimientos y saldos.
 */
export function invalidarFinanzas(queryClient: QueryClient) {
  for (const clave of [
    claves.dashboard,
    claves.cuentas,
    claves.movimientos,
    claves.deudas,
    claves.presupuestos,
    claves.reportes,
    claves.categorias,
    // Incluye el saldo de la cuenta de ahorro, la capacidad de ahorro y las compras.
    claves.deseos,
  ]) {
    queryClient.invalidateQueries({ queryKey: clave });
  }
}
