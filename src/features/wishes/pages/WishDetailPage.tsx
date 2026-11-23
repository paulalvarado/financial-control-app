/**
 * Detalle de un deseo (`/deseos/:id`): avance de lo ahorrado, plan de compra (contado o cuotas
 * por día, semana, quincena o mes), aportes y registro de la compra.
 */
import {
  Ban,
  ChevronLeft,
  CircleCheck,
  ExternalLink,
  Pencil,
  PiggyBank,
  RotateCcw,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { AnimatedMoney } from '@/components/motion/AnimatedMoney';
import { Money } from '@/components/shared/Money';
import { ErrorState, ListSkeleton } from '@/components/shared/States';
import { Button } from '@/components/ui/Button';
import { Card, SectionTitle } from '@/components/ui/Card';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { avisar } from '@/components/ui/Toaster';
import { fechaLarga } from '@/lib/dates';
import {
  type AporteDeseo,
  type OpcionPlan,
  PRIORIDADES,
  useDeseo,
  useEliminarAporte,
  useEliminarDeseo,
  useGuardarDeseo,
} from '../api';
import { ContributionSheet } from '../components/ContributionSheet';
import { PurchaseSheet } from '../components/PurchaseSheet';
import { WishFormSheet } from '../components/WishFormSheet';
import { WishPlan } from '../components/WishPlan';

/**
 * Página de detalle de un deseo.
 */
export function WishDetailPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const deseo = useDeseo(id);
  const guardar = useGuardarDeseo();
  const eliminar = useEliminarDeseo();
  const eliminarAporte = useEliminarAporte(id);
  const [editando, setEditando] = useState(false);
  const [apartando, setApartando] = useState(false);
  const [comprando, setComprando] = useState(false);
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);
  const [aporteAQuitar, setAporteAQuitar] = useState<AporteDeseo | null>(null);
  const [opcion, setOpcion] = useState<OpcionPlan | null>(null);
  const [opcionCuotas, setOpcionCuotas] = useState<OpcionPlan | null>(null);
  // Estable para que el plan no vuelva a avisar en cada render.
  const alCambiarOpcion = useCallback((o: OpcionPlan | null, cuotas: OpcionPlan | null) => {
    setOpcion(o);
    setOpcionCuotas(cuotas);
  }, []);

  if (deseo.isPending) return <ListSkeleton filas={5} />;
  if (deseo.isError) return <ErrorState mensaje={deseo.error.message} onReintentar={() => deseo.refetch()} />;
  const d = deseo.data;
  const activo = d.status === 'active';

  /** Cancela o reactiva el deseo. */
  const alternarCancelado = () =>
    guardar.mutate(
      { id, status: activo ? 'cancelled' : 'active' },
      { onSuccess: () => avisar({ mensaje: activo ? 'Deseo cancelado' : 'Deseo reactivado' }) },
    );

  return (
    <>
      <Link to="/deseos" className="-ml-1 mb-3 inline-flex items-center gap-1 text-apagado text-sm">
        <ChevronLeft className="size-4" aria-hidden="true" /> Deseos
      </Link>

      <header className="mb-5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-apagado text-sm">
            {[`Prioridad ${PRIORIDADES[d.priority].toLowerCase()}`, d.categoryName].filter(Boolean).join(' · ')}
          </p>
          <h1 className="font-bold font-display text-[28px] leading-tight">{d.name}</h1>
          <p className="mt-1 text-sm text-texto-suave">
            Precio <Money centavos={d.priceCents} className="font-semibold text-texto" />
            {d.url && (
              <a
                href={d.url}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-2 inline-flex items-center gap-1 font-medium text-acento"
              >
                Ver producto <ExternalLink className="size-3.5" aria-hidden="true" />
              </a>
            )}
          </p>
        </div>
        {d.status !== 'purchased' && (
          <div className="flex gap-1">
            <button
              type="button"
              aria-label="Editar deseo"
              onClick={() => setEditando(true)}
              className="flex size-10 items-center justify-center rounded-xl text-texto-suave hover:bg-superficie"
            >
              <Pencil className="size-5" />
            </button>
            <button
              type="button"
              aria-label="Eliminar deseo"
              onClick={() => setConfirmarEliminar(true)}
              className="flex size-10 items-center justify-center rounded-xl text-peligro-suave hover:bg-peligro/10"
            >
              <Trash2 className="size-5" />
            </button>
          </div>
        )}
      </header>

      {/* Lo ahorrado */}
      <section className="mb-6 flex flex-col gap-2" aria-label="Lo ahorrado">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-apagado text-sm">Llevas apartado</p>
            <AnimatedMoney centavos={d.savedCents} className="cifras block font-bold text-[34px] leading-none" />
          </div>
          <p className="text-right text-apagado text-sm">
            {d.remainingCents > 0 ? (
              <>
                Faltan <Money centavos={d.remainingCents} className="font-semibold text-texto" />
              </>
            ) : (
              <span className="font-semibold text-acento">¡Completo!</span>
            )}
          </p>
        </div>
        <ProgressBar porcentaje={d.percentSaved} etiqueta={`Ahorrado para ${d.name}`} />
        <p className="text-apagado text-xs">{d.percentSaved} % del precio</p>
      </section>

      {d.status === 'purchased' && (
        <Card className="mb-6 flex items-start gap-3 border-acento/40">
          <CircleCheck className="size-6 shrink-0 text-acento" aria-hidden="true" />
          <div className="flex flex-col gap-1 text-sm">
            <p className="font-semibold">Comprado{d.purchasedAt ? ` el ${fechaLarga(d.purchasedAt)}` : ''}</p>
            {d.debtId && (
              <Link to={`/deudas/${d.debtId}`} className="font-medium text-acento">
                Ver las cuotas en Deudas
              </Link>
            )}
          </div>
        </Card>
      )}

      {d.status === 'cancelled' && (
        <Card className="mb-6 flex items-center justify-between gap-3">
          <p className="text-sm text-texto-suave">Cancelaste este deseo.</p>
          <Button variante="secundario" icono={<RotateCcw className="size-4" />} onClick={alternarCancelado}>
            Reactivar
          </Button>
        </Card>
      )}

      {activo && (
        <>
          <div className="mb-6 grid grid-cols-2 gap-2">
            <Button
              variante="secundario"
              tamano="lg"
              icono={<PiggyBank className="size-5" />}
              onClick={() => setApartando(true)}
            >
              Apartar
            </Button>
            <Button tamano="lg" icono={<ShoppingBag className="size-5" />} onClick={() => setComprando(true)}>
              Lo compré
            </Button>
          </div>

          <div className="mb-6">
            <WishPlan idDeseo={id} onOpcion={alCambiarOpcion} />
          </div>
        </>
      )}

      {/* Aportes */}
      <section className="mb-6 flex flex-col gap-2">
        <SectionTitle>Aportes</SectionTitle>
        {(d.contributions ?? []).length === 0 ? (
          <p className="py-3 text-apagado text-sm">
            Aún no has apartado dinero. Cada vez que separes algo, regístralo con “Apartar”.
          </p>
        ) : (
          <ul>
            {d.contributions?.map((aporte) => (
              <li key={aporte.id} className="flex items-center gap-3 border-borde border-b py-3 last:border-0">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-sm">{fechaLarga(aporte.date)}</p>
                  {(aporte.fromAccountName || aporte.notes) && (
                    <p className="truncate text-apagado text-xs">
                      {[aporte.fromAccountName && `Desde ${aporte.fromAccountName}`, aporte.notes]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  )}
                </div>
                <Money centavos={aporte.amountCents} tono="ingreso" />
                {activo && (
                  <button
                    type="button"
                    aria-label={`Quitar aporte del ${fechaLarga(aporte.date)}`}
                    onClick={() => setAporteAQuitar(aporte)}
                    className="flex size-9 items-center justify-center rounded-lg text-apagado hover:text-peligro-suave"
                  >
                    <Trash2 className="size-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {d.notes && <p className="mb-6 whitespace-pre-line text-sm text-texto-suave">{d.notes}</p>}

      {activo && (
        <Button variante="fantasma" ancho icono={<Ban className="size-4" />} onClick={alternarCancelado}>
          Ya no lo quiero
        </Button>
      )}

      <WishFormSheet abierto={editando} onCerrar={() => setEditando(false)} deseo={d} />
      <ContributionSheet
        abierto={apartando}
        onCerrar={() => setApartando(false)}
        deseo={d}
        sugeridoCentavos={opcion?.cash?.amountPerPeriodCents}
      />
      <PurchaseSheet
        abierto={comprando}
        onCerrar={() => setComprando(false)}
        deseo={d}
        cuotasSugeridas={
          opcionCuotas?.installments
            ? {
                frequency: opcionCuotas.frequency,
                count: opcionCuotas.installments.count,
                installmentCents: opcionCuotas.installments.installmentCents,
              }
            : null
        }
      />
      <ConfirmSheet
        abierto={aporteAQuitar !== null}
        onCerrar={() => setAporteAQuitar(null)}
        onConfirmar={() =>
          aporteAQuitar &&
          eliminarAporte.mutate(aporteAQuitar.id, {
            onSuccess: () => {
              setAporteAQuitar(null);
              avisar({ mensaje: 'Aporte quitado' });
            },
          })
        }
        titulo="¿Quitar este aporte?"
        descripcion={
          aporteAQuitar?.fromAccountName
            ? `Baja lo que llevas apartado y el dinero vuelve a ${aporteAQuitar.fromAccountName}.`
            : 'Baja lo que llevas apartado. No mueve dinero de tus cuentas.'
        }
        etiquetaConfirmar="Quitar"
        peligro
        cargando={eliminarAporte.isPending}
      />
      <ConfirmSheet
        abierto={confirmarEliminar}
        onCerrar={() => setConfirmarEliminar(false)}
        onConfirmar={() =>
          eliminar.mutate(d.id, {
            onSuccess: () => {
              avisar({ mensaje: 'Deseo eliminado' });
              navigate('/deseos', { replace: true });
            },
          })
        }
        titulo="¿Eliminar el deseo?"
        descripcion="Se borran el deseo y sus aportes. Si solo ya no lo quieres, puedes cancelarlo y conservar el historial."
        etiquetaConfirmar="Eliminar"
        peligro
        cargando={eliminar.isPending}
      />
    </>
  );
}
