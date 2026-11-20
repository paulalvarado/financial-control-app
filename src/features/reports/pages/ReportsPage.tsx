/**
 * Reportes (`/reportes`): resumen del periodo en cifras, ingresos vs gastos por mes, gasto por
 * categoría, evolución de la deuda y exportación de movimientos a CSV.
 */
import { ChevronLeft, Download } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { Money } from '@/components/shared/Money';
import { ErrorState, ListSkeleton } from '@/components/shared/States';
import { Button } from '@/components/ui/Button';
import { Card, SectionTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { avisar } from '@/components/ui/Toaster';
import { cn } from '@/lib/cn';
import { deFechaIso, hoyIso } from '@/lib/dates';
import { descargarArchivo, useEvolucionDeuda, usePorCategoria, useResumenMensual } from '../api';
import { CategoryBars } from '../components/CategoryBars';
import { DebtLineChart } from '../components/DebtLineChart';
import { IncomeExpenseChart } from '../components/IncomeExpenseChart';

type Periodo = 'mes' | 'anterior' | 'trimestre';

const PERIODOS = [
  { valor: 'mes', etiqueta: 'Este mes' },
  { valor: 'anterior', etiqueta: 'Mes pasado' },
  { valor: 'trimestre', etiqueta: '3 meses' },
] as const;

/** Rango de fechas `YYYY-MM-DD` de un periodo relativo a hoy. */
function rangoDe(periodo: Periodo): { desde: string; hasta: string } {
  const hoy = deFechaIso(hoyIso());
  const iso = (d: Date) => hoyIso(d);
  if (periodo === 'mes') return { desde: iso(new Date(hoy.getFullYear(), hoy.getMonth(), 1)), hasta: hoyIso() };
  if (periodo === 'anterior') {
    return {
      desde: iso(new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1)),
      hasta: iso(new Date(hoy.getFullYear(), hoy.getMonth(), 0)),
    };
  }
  return { desde: iso(new Date(hoy.getFullYear(), hoy.getMonth() - 2, 1)), hasta: hoyIso() };
}

/**
 * Página de reportes.
 */
export function ReportsPage() {
  const [periodo, setPeriodo] = useState<Periodo>('mes');
  const { desde, hasta } = rangoDe(periodo);
  const mensual = useResumenMensual(6);
  const categorias = usePorCategoria(desde, hasta);
  const deuda = useEvolucionDeuda(12);

  // Totales del periodo a partir del resumen mensual.
  const meses = mensual.data ?? [];
  const delPeriodo =
    periodo === 'mes' ? meses.slice(-1) : periodo === 'anterior' ? meses.slice(-2, -1) : meses.slice(-3);
  const ingresos = delPeriodo.reduce((s, m) => s + m.incomeCents, 0);
  const gastos = delPeriodo.reduce((s, m) => s + m.expenseCents, 0);
  const tasaAhorro = ingresos > 0 ? Math.round(((ingresos - gastos) / ingresos) * 100) : null;
  // Los meses anteriores a empezar a seguir las deudas no tienen datos (no es que la deuda fuera
  // cero): se omiten para no dibujar una caída falsa.
  const serieDeuda = recortarCerosIniciales(deuda.data ?? []);
  const hayDeuda = serieDeuda.length > 0;

  return (
    <>
      <Link to="/mas" className="-ml-1 mb-3 inline-flex items-center gap-1 text-apagado text-sm">
        <ChevronLeft className="size-4" aria-hidden="true" /> Más
      </Link>
      <PageHeader titulo="Reportes" />
      <SegmentedControl etiqueta="Periodo" opciones={PERIODOS} valor={periodo} onChange={setPeriodo} />

      {mensual.isPending ? (
        <div className="mt-6">
          <ListSkeleton />
        </div>
      ) : mensual.isError ? (
        <div className="mt-6">
          <ErrorState mensaje={mensual.error.message} onReintentar={() => mensual.refetch()} />
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-8">
          {/* Cifras del periodo */}
          <div className="grid grid-cols-3 gap-2.5">
            <Cifra titulo="Ingresos">
              <Money centavos={ingresos} />
            </Cifra>
            <Cifra titulo="Gastos">
              <Money centavos={gastos} />
            </Cifra>
            <Cifra titulo="Ahorro">
              <span className={cn(tasaAhorro !== null && tasaAhorro < 0 && 'text-peligro')}>
                {tasaAhorro === null ? '—' : `${tasaAhorro} %`}
              </span>
            </Cifra>
          </div>

          <section className="flex flex-col gap-3">
            <SectionTitle>Ingresos y gastos</SectionTitle>
            <Card>
              <IncomeExpenseChart datos={meses} />
            </Card>
          </section>

          <section className="flex flex-col gap-3">
            <SectionTitle>Gastos por categoría</SectionTitle>
            <Card>
              {categorias.isPending ? (
                <ListSkeleton filas={3} />
              ) : (categorias.data?.items.length ?? 0) === 0 ? (
                <p className="py-4 text-center text-apagado text-sm">Sin gastos en este periodo.</p>
              ) : (
                <CategoryBars items={categorias.data?.items ?? []} totalCents={categorias.data?.totalCents ?? 0} />
              )}
            </Card>
          </section>

          {hayDeuda && (
            <section className="flex flex-col gap-3">
              <SectionTitle>Deuda pendiente</SectionTitle>
              <Card>
                <DebtLineChart datos={serieDeuda} />
              </Card>
            </section>
          )}

          <ExportarCsv />
        </div>
      )}
    </>
  );
}

/** Quita los meses iniciales en cero (antes de que existiera registro de deudas). */
function recortarCerosIniciales<T extends { iOweCents: number }>(serie: T[]): T[] {
  const primero = serie.findIndex((d) => d.iOweCents > 0);
  return primero === -1 ? [] : serie.slice(primero);
}

/** Cifra resumida del periodo. */
function Cifra({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <Card className="flex flex-col gap-1 p-3">
      <span className="text-apagado text-xs">{titulo}</span>
      <span className="cifras truncate font-bold text-[15px]">{children}</span>
    </Card>
  );
}

/**
 * Descarga de movimientos en CSV para un rango de fechas (abre en Excel o Google Sheets).
 */
function ExportarCsv() {
  const inicioMes = `${hoyIso().slice(0, 8)}01`;
  const [desde, setDesde] = useState(inicioMes);
  const [hasta, setHasta] = useState(hoyIso());
  const [descargando, setDescargando] = useState(false);

  const alDescargar = async () => {
    if (desde > hasta) return avisar({ tipo: 'error', mensaje: 'La fecha inicial debe ser anterior a la final' });
    setDescargando(true);
    try {
      await descargarArchivo(`/reports/export.csv?from=${desde}&to=${hasta}`, `movimientos_${desde}_${hasta}.csv`);
    } catch {
      avisar({ tipo: 'error', mensaje: 'No se pudo descargar el CSV' });
    } finally {
      setDescargando(false);
    }
  };

  return (
    <section className="flex flex-col gap-3">
      <SectionTitle>Exportar movimientos</SectionTitle>
      <Card className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <Input etiqueta="Desde" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
          <Input etiqueta="Hasta" type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />
        </div>
        <Button
          variante="secundario"
          icono={<Download className="size-4" />}
          cargando={descargando}
          onClick={alDescargar}
        >
          Descargar CSV
        </Button>
      </Card>
    </section>
  );
}
