/**
 * Deudas: lo que debo y lo que me deben.
 * Fase 1: estado vacío. Fase 2: alta de deudas nuevas y existentes, pagos y proyección.
 */
import { CreditCard } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';

/**
 * Página de deudas.
 */
export function DebtsPage() {
  return (
    <>
      <PageHeader titulo="Deudas" subtitulo="Préstamos, tarjetas y cuentas por cobrar" />
      <EmptyState
        icono={CreditCard}
        titulo="Sin deudas registradas"
        descripcion="Podrás registrar deudas nuevas o las que empezaste hace tiempo, con su saldo y próximas cuotas."
      />
    </>
  );
}
