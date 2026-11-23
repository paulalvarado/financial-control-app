/**
 * Deseos (`/deseos`): lo que el usuario quiere comprar, cuánto lleva apartado para cada cosa, la
 * cuenta de ahorro donde se junta el dinero y acceso al plan de compra de cada una.
 */
import { Plus, Target } from 'lucide-react';
import { m } from 'motion/react';
import { useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { AnimatedMoney } from '@/components/motion/AnimatedMoney';
import { variantesElemento, variantesEscalonadas } from '@/components/motion/variants';
import { EmptyState } from '@/components/shared/EmptyState';
import { Money } from '@/components/shared/Money';
import { ErrorState, ListSkeleton } from '@/components/shared/States';
import { Button } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { cn } from '@/lib/cn';
import { fechaCompacta } from '@/lib/dates';
import { type Deseo, PRIORIDADES, useDeseos } from '../api';
import { SavingsAccountCard } from '../components/SavingsAccount';
import { WishFormSheet } from '../components/WishFormSheet';

const VISTAS = [
  { valor: 'activos', etiqueta: 'Los quiero' },
  { valor: 'cerrados', etiqueta: 'Comprados y otros' },
] as const;

/**
 * Página con la lista de deseos y el total ahorrado.
 */
export function WishesPage() {
  const deseos = useDeseos();
  const [vista, setVista] = useState<(typeof VISTAS)[number]['valor']>('activos');
  const [creando, setCreando] = useState(false);

  const activos = (deseos.data ?? []).filter((d) => d.status === 'active');
  const cerrados = (deseos.data ?? []).filter((d) => d.status !== 'active');
  const lista = vista === 'activos' ? activos : cerrados;
  const ahorrado = activos.reduce((s, d) => s + d.savedCents, 0);
  const total = activos.reduce((s, d) => s + d.priceCents, 0);

  return (
    <>
      <PageHeader
        titulo="Deseos"
        subtitulo="Lo que quieres comprar y cómo lograrlo"
        acciones={
          <Button icono={<Plus className="size-4" />} onClick={() => setCreando(true)}>
            Nuevo
          </Button>
        }
      />

      <SegmentedControl etiqueta="Ver deseos" opciones={VISTAS} valor={vista} onChange={setVista} />

      {deseos.isPending ? (
        <div className="mt-6">
          <ListSkeleton filas={3} />
        </div>
      ) : deseos.isError ? (
        <div className="mt-6">
          <ErrorState mensaje={deseos.error.message} onReintentar={() => deseos.refetch()} />
        </div>
      ) : (
        <m.div
          key={vista}
          variants={variantesEscalonadas}
          initial="inicial"
          animate="visible"
          className="mt-6 flex flex-col gap-3"
        >
          {vista === 'activos' && activos.length > 0 && (
            <m.div variants={variantesElemento} className="mb-1">
              <p className="text-apagado text-sm">Llevas apartado</p>
              <AnimatedMoney centavos={ahorrado} className="cifras font-bold text-4xl tracking-tight" />
              <p className="text-apagado text-xs">
                de <Money centavos={total} className="font-medium text-texto-suave" /> entre{' '}
                {activos.length === 1 ? '1 deseo' : `${activos.length} deseos`}
              </p>
            </m.div>
          )}

          {vista === 'activos' && (
            <m.div variants={variantesElemento} className="mb-1">
              <SavingsAccountCard />
            </m.div>
          )}

          {lista.length === 0 && (
            <EmptyState
              icono={Target}
              titulo={vista === 'activos' ? 'Aún no tienes deseos' : 'Nada por aquí todavía'}
              descripcion={
                vista === 'activos'
                  ? 'Agrega lo que quieres comprar y te decimos cuánto ahorrar por día, semana, quincena o mes, o en cuántas cuotas sacarlo.'
                  : 'Aquí aparecen los deseos que compraste o cancelaste.'
              }
              accion={
                vista === 'activos' && (
                  <Button variante="secundario" icono={<Plus className="size-4" />} onClick={() => setCreando(true)}>
                    Agregar deseo
                  </Button>
                )
              }
            />
          )}

          {lista.map((d) => (
            <m.div key={d.id} variants={variantesElemento}>
              <TarjetaDeseo deseo={d} />
            </m.div>
          ))}
        </m.div>
      )}

      <WishFormSheet abierto={creando} onCerrar={() => setCreando(false)} />
    </>
  );
}

/**
 * Tarjeta resumen de un deseo con su avance de ahorro.
 */
function TarjetaDeseo({ deseo }: { deseo: Deseo }) {
  const estado =
    deseo.status === 'purchased'
      ? `Comprado${deseo.purchasedAt ? ` el ${fechaCompacta(deseo.purchasedAt)}` : ''}`
      : deseo.status === 'cancelled'
        ? 'Cancelado'
        : null;

  return (
    <Link
      to={`/deseos/${deseo.id}`}
      className={cn(
        'flex flex-col gap-3 rounded-[20px] border border-borde bg-superficie p-4 transition-colors hover:border-borde-fuerte',
        deseo.status === 'cancelled' && 'opacity-60',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{deseo.name}</p>
          <p className="text-apagado text-xs">
            {estado ??
              [`Prioridad ${PRIORIDADES[deseo.priority].toLowerCase()}`, deseo.categoryName]
                .filter(Boolean)
                .join(' · ')}
          </p>
        </div>
        <Money centavos={deseo.priceCents} className="text-lg" />
      </div>
      {deseo.status === 'active' && (
        <>
          <ProgressBar porcentaje={deseo.percentSaved} etiqueta={`Ahorrado para ${deseo.name}`} />
          <div className="flex justify-between text-apagado text-xs">
            <span>
              {deseo.remainingCents > 0 ? (
                <>
                  Faltan <Money centavos={deseo.remainingCents} className="font-medium text-texto-suave" />
                </>
              ) : (
                <span className="font-medium text-acento">¡Ya puedes comprarlo!</span>
              )}
            </span>
            {deseo.targetDate && <span>Para el {fechaCompacta(deseo.targetDate)}</span>}
          </div>
        </>
      )}
    </Link>
  );
}
