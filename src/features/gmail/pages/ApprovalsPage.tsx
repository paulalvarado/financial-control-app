/**
 * Por aprobar (`/por-aprobar`): gastos detectados en Gmail que esperan confirmación.
 *
 * - Tarjeta superior arrastrable: derecha = aprobar, izquierda = descartar (o los botones).
 * - "Editar" permite ajustar monto, categoría, cuenta y descripción antes de aprobar.
 * - Los posibles duplicados se marcan para no registrar dos veces el mismo gasto.
 * Nada se registra sin una acción explícita del usuario.
 */

import { Check, ChevronLeft, CircleAlert, MailCheck, Pencil, X } from 'lucide-react';
import { AnimatePresence, m, type PanInfo, useMotionValue, useTransform } from 'motion/react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { resorte } from '@/components/motion/variants';
import { EmptyState } from '@/components/shared/EmptyState';
import { Money } from '@/components/shared/Money';
import { ErrorState, ListSkeleton } from '@/components/shared/States';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { MoneyField } from '@/components/ui/MoneyField';
import { Select } from '@/components/ui/Select';
import { Sheet } from '@/components/ui/Sheet';
import { avisar } from '@/components/ui/Toaster';
import { useCuentas } from '@/features/accounts/api';
import { useCategorias } from '@/features/categories/api';
import { centavosATexto } from '@/features/transactions/lib/amount-input';
import { ApiError } from '@/lib/api-client';
import { haceCuanto } from '@/lib/dates';
import { textoACentavos } from '@/lib/money';
import { type GastoDetectado, useAprobar, useAprobarListos, usePorAprobar, useRechazar } from '../api';

/** Distancia de arrastre (px) a partir de la cual se decide. */
const UMBRAL_ARRASTRE = 110;

/**
 * Página de aprobación de gastos detectados.
 */
export function ApprovalsPage() {
  const pendientes = usePorAprobar();
  const aprobar = useAprobar();
  const rechazar = useRechazar();
  const aprobarListos = useAprobarListos();
  const [editando, setEditando] = useState<GastoDetectado | null>(null);

  const lista = pendientes.data ?? [];
  const listos = lista.filter((d) => d.suggestedCategoryId && d.suggestedAccountId && !d.possibleDuplicateId).length;
  const actual = lista[0];

  /** Aprueba con las sugerencias; si faltan datos, abre la edición. */
  const alAprobar = (d: GastoDetectado) => {
    if (!d.suggestedCategoryId || !d.suggestedAccountId) return setEditando(d);
    aprobar.mutate(
      { id: d.id },
      {
        onSuccess: () => {
          avisar({ mensaje: 'Gasto registrado' });
          navigator.vibrate?.(10);
        },
        onError: (e) => avisar({ tipo: 'error', mensaje: e instanceof ApiError ? e.message : 'No se pudo aprobar' }),
      },
    );
  };

  const alRechazar = (d: GastoDetectado) =>
    rechazar.mutate(d.id, { onSuccess: () => avisar({ mensaje: 'Descartado' }) });

  return (
    <>
      <Link to="/mas" className="-ml-1 mb-3 inline-flex items-center gap-1 text-apagado text-sm">
        <ChevronLeft className="size-4" aria-hidden="true" /> Más
      </Link>
      <PageHeader
        titulo="Por aprobar"
        subtitulo={lista.length ? `${lista.length} detectados en Gmail` : 'Gastos detectados en Gmail'}
        acciones={
          listos > 1 ? (
            <Button
              variante="secundario"
              cargando={aprobarListos.isPending}
              onClick={() =>
                aprobarListos.mutate(undefined, {
                  onSuccess: (r) => avisar({ mensaje: `${r.approved} gastos registrados` }),
                })
              }
            >
              Aprobar {listos}
            </Button>
          ) : null
        }
      />

      {pendientes.isPending ? (
        <ListSkeleton />
      ) : pendientes.isError ? (
        <ErrorState mensaje={pendientes.error.message} onReintentar={() => pendientes.refetch()} />
      ) : !actual ? (
        <EmptyState
          icono={MailCheck}
          titulo="Todo al día"
          descripcion="Cuando detectemos un gasto en tus correos te preguntaremos aquí si realmente lo hiciste."
          accion={
            <Link to="/ajustes/gmail" className="font-semibold text-acento text-sm">
              Configurar Gmail
            </Link>
          }
        />
      ) : (
        <div className="flex flex-col gap-5">
          <div className="relative h-[290px]">
            {/* Tarjetas de fondo (efecto de pila) */}
            {lista.slice(1, 3).map((d, i) => (
              <div
                key={d.id}
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-[270px] rounded-3xl border border-borde bg-superficie"
                style={{ transform: `translateY(${(i + 1) * 10}px) scale(${1 - (i + 1) * 0.04})`, zIndex: 2 - i }}
              />
            ))}
            <AnimatePresence mode="popLayout">
              <TarjetaArrastrable
                key={actual.id}
                detectado={actual}
                onAprobar={() => alAprobar(actual)}
                onRechazar={() => alRechazar(actual)}
              />
            </AnimatePresence>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <Button variante="peligro" tamano="lg" icono={<X className="size-5" />} onClick={() => alRechazar(actual)}>
              No
            </Button>
            <Button
              variante="secundario"
              tamano="lg"
              icono={<Pencil className="size-4" />}
              onClick={() => setEditando(actual)}
            >
              Editar
            </Button>
            <Button
              tamano="lg"
              icono={<Check className="size-5" />}
              cargando={aprobar.isPending}
              onClick={() => alAprobar(actual)}
            >
              Sí
            </Button>
          </div>
          <p className="text-center text-apagado text-xs">
            Desliza la tarjeta: derecha para aprobar, izquierda para descartar.
          </p>
        </div>
      )}

      <EditarSheet detectado={editando} onCerrar={() => setEditando(null)} />
    </>
  );
}

/**
 * Tarjeta del gasto detectado que se puede arrastrar horizontalmente para decidir.
 */
function TarjetaArrastrable({
  detectado: d,
  onAprobar,
  onRechazar,
}: {
  detectado: GastoDetectado;
  onAprobar: () => void;
  onRechazar: () => void;
}) {
  const x = useMotionValue(0);
  const rotacion = useTransform(x, [-200, 200], [-8, 8]);
  const opacidadSi = useTransform(x, [20, UMBRAL_ARRASTRE], [0, 1]);
  const opacidadNo = useTransform(x, [-UMBRAL_ARRASTRE, -20], [1, 0]);

  /** Decide según la distancia o la velocidad del gesto. */
  const alSoltar = (_: unknown, info: PanInfo) => {
    if (info.offset.x > UMBRAL_ARRASTRE || info.velocity.x > 600) onAprobar();
    else if (info.offset.x < -UMBRAL_ARRASTRE || info.velocity.x < -600) onRechazar();
  };

  return (
    <m.article
      drag="x"
      dragSnapToOrigin
      onDragEnd={alSoltar}
      style={{ x, rotate: rotacion, zIndex: 10 }}
      initial={{ scale: 0.95, opacity: 0, y: 10 }}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      exit={{ x: 0, opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
      transition={resorte.hoja}
      className="absolute inset-x-0 top-0 flex h-[270px] cursor-grab touch-pan-y flex-col gap-3 rounded-3xl border border-borde-fuerte bg-superficie-2 p-5 active:cursor-grabbing"
      aria-label={`Gasto detectado de ${d.merchant ?? d.fromAddress}`}
    >
      <m.span
        style={{ opacity: opacidadSi }}
        className="absolute top-5 right-5 rounded-lg border-2 border-acento px-2 py-0.5 font-bold text-acento text-sm"
      >
        APROBAR
      </m.span>
      <m.span
        style={{ opacity: opacidadNo }}
        className="absolute top-5 right-5 rounded-lg border-2 border-peligro px-2 py-0.5 font-bold text-peligro text-sm"
      >
        DESCARTAR
      </m.span>

      <p className="text-apagado text-xs">
        {haceCuanto(d.receivedAt)} · {d.fromAddress.replace(/<.*>/, '').trim() || d.fromAddress}
      </p>
      <p className="font-display text-[15px] text-texto-suave">¿Gastaste esto?</p>
      <Money centavos={d.amountCents} className="font-bold text-[40px] leading-none" />
      <p className="font-semibold text-lg">{d.merchant ?? 'Comercio no identificado'}</p>
      <p className="line-clamp-2 text-apagado text-sm">{d.subject}</p>
      {d.currency !== 'USD' && (
        <p className="text-alerta text-xs">Monto en {d.currency}: revisa el valor antes de aprobar.</p>
      )}
      {d.possibleDuplicateId && (
        <p className="mt-auto flex items-center gap-2 rounded-xl bg-alerta/10 px-3 py-2 text-alerta text-xs">
          <CircleAlert className="size-4 shrink-0" aria-hidden="true" /> Se parece a un movimiento que ya registraste.
        </p>
      )}
    </m.article>
  );
}

/**
 * Hoja para ajustar el gasto antes de aprobarlo.
 */
function EditarSheet({ detectado, onCerrar }: { detectado: GastoDetectado | null; onCerrar: () => void }) {
  const cuentas = useCuentas();
  const categorias = useCategorias();
  const aprobar = useAprobar();
  const [monto, setMonto] = useState('');
  const [categoriaId, setCategoriaId] = useState('');
  const [cuentaId, setCuentaId] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!detectado) return;
    setMonto(centavosATexto(detectado.amountCents));
    setCategoriaId(detectado.suggestedCategoryId ? String(detectado.suggestedCategoryId) : '');
    setCuentaId(detectado.suggestedAccountId ? String(detectado.suggestedAccountId) : '');
    setDescripcion(detectado.merchant ?? '');
    setError(null);
  }, [detectado]);

  const alAprobar = () => {
    if (!detectado) return;
    const centavos = textoACentavos(monto);
    if (!centavos) return setError('Revisa el monto');
    if (!categoriaId || !cuentaId) return setError('Elige categoría y cuenta');
    aprobar.mutate(
      {
        id: detectado.id,
        amountCents: centavos,
        categoryId: Number(categoriaId),
        accountId: Number(cuentaId),
        description: descripcion.trim() || undefined,
      },
      {
        onSuccess: () => {
          avisar({ mensaje: 'Gasto registrado' });
          onCerrar();
        },
        onError: (e) => setError(e instanceof ApiError ? e.message : 'No se pudo aprobar'),
      },
    );
  };

  return (
    <Sheet abierto={detectado !== null} onCerrar={onCerrar} titulo="Revisar y aprobar">
      <div className="flex flex-col gap-4 pb-2">
        <MoneyField etiqueta="Monto" value={monto} onChange={(e) => setMonto(e.target.value)} />
        <div className="grid grid-cols-2 gap-3">
          <Select
            etiqueta="Categoría"
            vacio="Elegir…"
            value={categoriaId}
            onChange={(e) => setCategoriaId(e.target.value)}
            opciones={(categorias.data ?? [])
              .filter((c) => c.kind === 'expense' && !c.isSystem && !c.archived)
              .map((c) => ({ valor: c.id, etiqueta: c.name }))}
          />
          <Select
            etiqueta="Cuenta"
            vacio="Elegir…"
            value={cuentaId}
            onChange={(e) => setCuentaId(e.target.value)}
            opciones={(cuentas.data ?? []).map((c) => ({ valor: c.id, etiqueta: c.name }))}
          />
        </div>
        <Input
          etiqueta="Descripción"
          value={descripcion}
          maxLength={120}
          onChange={(e) => setDescripcion(e.target.value)}
        />
        {error && (
          <p role="alert" className="rounded-xl bg-peligro/10 px-3 py-2 text-peligro-suave text-sm">
            {error}
          </p>
        )}
        <Button tamano="lg" ancho cargando={aprobar.isPending} onClick={alAprobar}>
          Aprobar y registrar
        </Button>
      </div>
    </Sheet>
  );
}
