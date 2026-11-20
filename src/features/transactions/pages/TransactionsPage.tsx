/**
 * Lista de movimientos (ingresos, gastos y transferencias).
 * Fase 1: estado vacío. Fase 2: lista agrupada por día con filtros y búsqueda.
 */
import { Plus, Receipt } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/Button';
import { useUiStore } from '@/stores/ui.store';

/**
 * Página de movimientos.
 */
export function TransactionsPage() {
  const abrirAltaRapida = useUiStore((s) => s.abrirAltaRapida);

  return (
    <>
      <PageHeader titulo="Movimientos" subtitulo="Ingresos, gastos y transferencias" />
      <EmptyState
        icono={Receipt}
        titulo="Todavía no hay movimientos"
        descripcion="Aquí verás tu historial agrupado por día, con búsqueda y filtros."
        accion={
          <Button variante="secundario" icono={<Plus className="size-4" />} onClick={() => abrirAltaRapida()}>
            Registrar movimiento
          </Button>
        }
      />
    </>
  );
}
