/**
 * Presupuestos (`/presupuestos`): límite mensual por categoría de gasto, avance del mes y
 * umbrales de alerta.
 */

import { ChevronLeft, PiggyBank, Plus } from 'lucide-react';
import { m } from 'motion/react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { variantesElemento, variantesEscalonadas } from '@/components/motion/variants';
import { CategoryIcon } from '@/components/shared/CategoryIcon';
import { EmptyState } from '@/components/shared/EmptyState';
import { Money } from '@/components/shared/Money';
import { ErrorState, ListSkeleton } from '@/components/shared/States';
import { Button } from '@/components/ui/Button';
import { MoneyField } from '@/components/ui/MoneyField';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Select } from '@/components/ui/Select';
import { Sheet } from '@/components/ui/Sheet';
import { Switch } from '@/components/ui/Switch';
import { avisar } from '@/components/ui/Toaster';
import { useCategorias } from '@/features/categories/api';
import { centavosATexto } from '@/features/transactions/lib/amount-input';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import { nombreMes } from '@/lib/dates';
import { textoACentavos } from '@/lib/money';
import { type Presupuesto, useEliminarPresupuesto, useGuardarPresupuesto, usePresupuestos } from '../api';

/** Umbrales que se pueden elegir para las alertas. */
const UMBRALES = [50, 80, 90, 100];

/**
 * Página de presupuestos.
 */
export function BudgetsPage() {
  const presupuestos = usePresupuestos();
  const [editando, setEditando] = useState<Presupuesto | 'nuevo' | null>(null);
  const lista = presupuestos.data ?? [];
  const activos = lista.filter((p) => p.active);
  const totalLimite = activos.reduce((s, p) => s + p.amountCents, 0);
  const totalGastado = activos.reduce((s, p) => s + p.spentCents, 0);

  return (
    <>
      <Link to="/mas" className="-ml-1 mb-3 inline-flex items-center gap-1 text-apagado text-sm">
        <ChevronLeft className="size-4" aria-hidden="true" /> Más
      </Link>
      <PageHeader
        titulo="Presupuestos"
        subtitulo={nombreMes()}
        acciones={
          <Button icono={<Plus className="size-4" />} onClick={() => setEditando('nuevo')}>
            Nuevo
          </Button>
        }
      />

      {presupuestos.isPending ? (
        <ListSkeleton />
      ) : presupuestos.isError ? (
        <ErrorState mensaje={presupuestos.error.message} onReintentar={() => presupuestos.refetch()} />
      ) : lista.length === 0 ? (
        <EmptyState
          icono={PiggyBank}
          titulo="Sin presupuestos"
          descripcion="Pon un límite mensual a categorías como Comida o Entretenimiento y te avisamos al acercarte."
          accion={<Button onClick={() => setEditando('nuevo')}>Crear presupuesto</Button>}
        />
      ) : (
        <m.div variants={variantesEscalonadas} initial="inicial" animate="visible" className="flex flex-col gap-3">
          <m.div variants={variantesElemento} className="mb-2">
            <p className="text-apagado text-sm">Gastado de lo presupuestado</p>
            <p className="cifras font-bold text-3xl">
              <Money centavos={totalGastado} className="font-bold" />{' '}
              <span className="text-apagado text-lg">
                / <Money centavos={totalLimite} className="font-semibold" />
              </span>
            </p>
          </m.div>
          {lista.map((p) => (
            <m.button
              key={p.id}
              type="button"
              variants={variantesElemento}
              onClick={() => setEditando(p)}
              className={cn(
                'flex flex-col gap-3 rounded-[20px] border border-borde bg-superficie p-4 text-left transition-colors hover:border-borde-fuerte',
                !p.active && 'opacity-50',
              )}
            >
              <div className="flex items-center gap-3">
                <CategoryIcon icono={p.categoryIcon} color={p.categoryColor} />
                <div className="flex-1">
                  <p className="font-medium">{p.categoryName}</p>
                  <p className="text-apagado text-xs">
                    {p.remainingCents >= 0 ? (
                      <>
                        Quedan <Money centavos={p.remainingCents} className="font-medium text-texto-suave" />
                      </>
                    ) : (
                      <>
                        Excedido por <Money centavos={-p.remainingCents} className="font-medium text-peligro" />
                      </>
                    )}
                    {!p.active && ' · Pausado'}
                  </p>
                </div>
                <span
                  className={cn(
                    'cifras font-semibold',
                    p.percent >= 100 ? 'text-peligro' : p.percent >= 80 ? 'text-alerta' : 'text-texto',
                  )}
                >
                  {p.percent} %
                </span>
              </div>
              <ProgressBar porcentaje={p.percent} tono="auto" etiqueta={`Presupuesto de ${p.categoryName}`} />
              <p className="text-apagado text-xs">
                <Money centavos={p.spentCents} className="font-medium text-texto-suave" /> de{' '}
                <Money centavos={p.amountCents} className="font-medium" />
              </p>
            </m.button>
          ))}
        </m.div>
      )}

      <PresupuestoSheet
        abierto={editando !== null}
        onCerrar={() => setEditando(null)}
        presupuesto={editando === 'nuevo' ? null : editando}
        categoriasUsadas={lista.map((p) => p.categoryId)}
      />
    </>
  );
}

/**
 * Hoja para crear o editar un presupuesto.
 */
function PresupuestoSheet({
  abierto,
  onCerrar,
  presupuesto,
  categoriasUsadas,
}: {
  abierto: boolean;
  onCerrar: () => void;
  presupuesto: Presupuesto | null;
  categoriasUsadas: number[];
}) {
  const categorias = useCategorias();
  const guardar = useGuardarPresupuesto();
  const eliminar = useEliminarPresupuesto();
  const [categoriaId, setCategoriaId] = useState('');
  const [monto, setMonto] = useState('');
  const [umbrales, setUmbrales] = useState<number[]>([80, 100]);
  const [activo, setActivo] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    setCategoriaId(presupuesto ? String(presupuesto.categoryId) : '');
    setMonto(presupuesto ? centavosATexto(presupuesto.amountCents) : '');
    setUmbrales(presupuesto?.thresholds ?? [80, 100]);
    setActivo(presupuesto?.active ?? true);
    setError(null);
  }, [abierto, presupuesto]);

  const disponibles = (categorias.data ?? []).filter(
    (c) => c.kind === 'expense' && !c.isSystem && !c.archived && !categoriasUsadas.includes(c.id),
  );

  const alGuardar = () => {
    const centavos = textoACentavos(monto);
    if (!presupuesto && !categoriaId) return setError('Elige una categoría');
    if (!centavos) return setError('Escribe el límite mensual');
    if (umbrales.length === 0) return setError('Elige al menos un umbral de alerta');
    guardar.mutate(
      {
        id: presupuesto?.id,
        categoryId: Number(categoriaId),
        amountCents: centavos,
        thresholds: umbrales,
        active: activo,
      },
      {
        onSuccess: () => {
          avisar({ mensaje: presupuesto ? 'Presupuesto actualizado' : 'Presupuesto creado' });
          onCerrar();
        },
        onError: (e) => setError(e instanceof ApiError ? e.message : 'No se pudo guardar'),
      },
    );
  };

  return (
    <Sheet abierto={abierto} onCerrar={onCerrar} titulo={presupuesto ? presupuesto.categoryName : 'Nuevo presupuesto'}>
      <div className="flex flex-col gap-4 pb-2">
        {!presupuesto && (
          <Select
            etiqueta="Categoría"
            vacio="Elegir…"
            value={categoriaId}
            onChange={(e) => setCategoriaId(e.target.value)}
            opciones={disponibles.map((c) => ({ valor: c.id, etiqueta: c.name }))}
          />
        )}
        <MoneyField etiqueta="Límite mensual" value={monto} onChange={(e) => setMonto(e.target.value)} />
        <fieldset>
          <legend className="mb-2 font-medium text-sm text-texto-suave">Avisarme al llegar a</legend>
          <div className="flex gap-2">
            {UMBRALES.map((u) => {
              const marcado = umbrales.includes(u);
              return (
                <button
                  key={u}
                  type="button"
                  aria-pressed={marcado}
                  onClick={() =>
                    setUmbrales(marcado ? umbrales.filter((x) => x !== u) : [...umbrales, u].sort((a, b) => a - b))
                  }
                  className={cn(
                    'h-10 flex-1 rounded-xl border font-medium text-sm',
                    marcado ? 'border-acento bg-acento/15 text-acento' : 'border-borde-fuerte text-texto-suave',
                  )}
                >
                  {u} %
                </button>
              );
            })}
          </div>
        </fieldset>
        <div className="flex items-center justify-between rounded-xl bg-superficie-2 px-4 py-3">
          <span className="font-medium text-sm">Activo</span>
          <Switch etiqueta="Presupuesto activo" activo={activo} onCambiar={setActivo} />
        </div>
        {error && (
          <p role="alert" className="rounded-xl bg-peligro/10 px-3 py-2 text-peligro-suave text-sm">
            {error}
          </p>
        )}
        <Button tamano="lg" ancho cargando={guardar.isPending} onClick={alGuardar}>
          {presupuesto ? 'Guardar cambios' : 'Crear presupuesto'}
        </Button>
        {presupuesto && (
          <Button
            variante="peligro"
            ancho
            cargando={eliminar.isPending}
            onClick={() =>
              eliminar.mutate(presupuesto.id, {
                onSuccess: () => {
                  avisar({ mensaje: 'Presupuesto eliminado' });
                  onCerrar();
                },
              })
            }
          >
            Eliminar presupuesto
          </Button>
        )}
      </div>
    </Sheet>
  );
}
