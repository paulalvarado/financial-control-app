/**
 * Plan de compra de un deseo: cuánto puede destinar el usuario al mes (sugerido desde su
 * historial), la recomendación y, para la frecuencia elegida (diaria, semanal, quincenal o
 * mensual), cuánto ahorrar para comprarlo al contado, en cuántas cuotas sacarlo y cuánto apartar
 * para llegar a la fecha objetivo.
 */
import { CalendarCheck, CreditCard, Lightbulb, PiggyBank, TriangleAlert } from 'lucide-react';
import { m } from 'motion/react';
import { type ReactNode, useEffect, useState } from 'react';
import { Money } from '@/components/shared/Money';
import { Card, SectionTitle } from '@/components/ui/Card';
import { MoneyField } from '@/components/ui/MoneyField';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';
import { fechaLarga } from '@/lib/dates';
import { formatearDinero, textoACentavos } from '@/lib/money';
import { type OpcionPlan, type PlanDeseo, usePlanDeseo } from '../api';
import { FRECUENCIAS_PLAN, type FrecuenciaPlan, ORDEN_FRECUENCIAS, plazo, textoTasa } from '../lib/frequency';

interface WishPlanProps {
  idDeseo: number;
  /**
   * Avisa la opción visible (para precargar el aporte) y la opción de cuotas a proponer al
   * comprar: la visible, o la mensual si la visible es diaria (no hay deudas diarias).
   */
  onOpcion?: (opcion: OpcionPlan | null, cuotas: OpcionPlan | null) => void;
}

/**
 * Sección "¿Cómo lo compro?" del detalle de un deseo.
 */
export function WishPlan({ idDeseo, onOpcion }: WishPlanProps) {
  const [texto, setTexto] = useState('');
  const [mensual, setMensual] = useState<number | null>(null);
  const [frecuencia, setFrecuencia] = useState<FrecuenciaPlan | null>(null);

  // Espera a que deje de escribir; vacío = usar el monto sugerido por la API.
  useEffect(() => {
    const t = setTimeout(() => setMensual(texto.trim() ? (textoACentavos(texto) ?? null) : null), 400);
    return () => clearTimeout(t);
  }, [texto]);

  const plan = usePlanDeseo(idDeseo, mensual);
  const datos = plan.data;
  // La frecuencia inicial es la del salario del usuario (la que recomienda la API).
  const elegida = frecuencia ?? datos?.preferredFrequency ?? 'monthly';
  const opcion = datos?.options.find((o) => o.frequency === elegida) ?? null;

  const opcionCuotas = elegida === 'daily' ? (datos?.options.find((o) => o.frequency === 'monthly') ?? null) : opcion;
  useEffect(() => onOpcion?.(opcion, opcionCuotas), [opcion, opcionCuotas, onOpcion]);

  if (plan.isError) {
    return <p className="text-peligro-suave text-sm">No se pudo calcular el plan: {plan.error.message}</p>;
  }

  return (
    <section className="flex flex-col gap-3" aria-label="Plan de compra">
      <SectionTitle>¿Cómo lo compro?</SectionTitle>

      {!datos ? (
        <Skeleton className="h-48 w-full rounded-[20px]" />
      ) : datos.remainingCents === 0 ? (
        <Recomendacion plan={datos} />
      ) : (
        <>
          <Card className="flex flex-col gap-3">
            <MoneyField
              etiqueta="Puedo destinar al mes"
              placeholder={centavosAPista(datos.capacity.suggestedMonthlyCents)}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
            />
            <TextoCapacidad plan={datos} />
          </Card>

          <Recomendacion plan={datos} />

          <SegmentedControl
            etiqueta="Frecuencia de ahorro o pago"
            opciones={ORDEN_FRECUENCIAS.map((f) => ({ valor: f, etiqueta: FRECUENCIAS_PLAN[f].etiqueta }))}
            valor={elegida}
            onChange={setFrecuencia}
          />

          {opcion && (
            <m.div
              key={`${elegida}-${datos.monthlyBudgetCents}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col gap-3"
            >
              <TarjetaContado opcion={opcion} />
              <TarjetaCuotas opcion={opcion} tasaBp={datos.annualInterestRateBp} />
              {datos.targetDate && <TarjetaFechaObjetivo opcion={opcion} fecha={datos.targetDate} />}
            </m.div>
          )}
        </>
      )}
    </section>
  );
}

/** Pista del campo mensual: el sugerido sin símbolo ("150.00"), o vacío si no hay. */
function centavosAPista(centavos: number) {
  return centavos > 0 ? (centavos / 100).toFixed(2) : '0.00';
}

/**
 * Explica de dónde sale el monto mensual que se usa en el plan.
 */
function TextoCapacidad({ plan }: { plan: PlanDeseo }) {
  const c = plan.capacity;
  if (!plan.usingSuggested) {
    return (
      <p className="text-apagado text-xs">
        Plan calculado con {formatearDinero(plan.monthlyBudgetCents)} al mes. Borra el monto para volver al sugerido.
      </p>
    );
  }
  if (c.basis === 'none') {
    return (
      <p className="text-apagado text-xs">
        Aún no hay movimientos para estimar cuánto te sobra cada mes. Escribe cuánto puedes apartar.
      </p>
    );
  }
  const periodo =
    c.basis === 'history'
      ? `En ${c.months.length === 1 ? 'el último mes' : `los últimos ${c.months.length} meses`} te sobraron`
      : 'Este mes te van sobrando';
  if (c.freeCents <= 0) {
    return (
      <p className="text-apagado text-xs">
        {c.basis === 'history' ? 'En los últimos meses gastaste' : 'Este mes llevas gastado'} igual o más de lo que
        ganaste. Escribe cuánto podrías apartar si recortas algún gasto.
      </p>
    );
  }
  return (
    <p className="text-apagado text-xs">
      {periodo} <strong className="cifras text-texto-suave">{formatearDinero(c.freeCents)}</strong>
      {c.basis === 'history' ? ' al mes en promedio' : ''}. Te sugerimos destinar el {c.suggestedPercent} %:{' '}
      <strong className="cifras text-texto-suave">{formatearDinero(c.suggestedMonthlyCents)}</strong> al mes, para dejar
      colchón para imprevistos.
    </p>
  );
}

/**
 * Tarjeta lima con lo que conviene hacer, en la frecuencia en que cobra el usuario.
 */
function Recomendacion({ plan }: { plan: PlanDeseo }) {
  const r = plan.recommendation;
  const opcion = plan.options.find((o) => o.frequency === r.frequency);
  const f = FRECUENCIAS_PLAN[r.frequency];
  let titulo: string;
  let detalle: ReactNode;

  switch (r.kind) {
    case 'buy_now':
      titulo = '¡Ya juntaste todo!';
      detalle = 'Puedes comprarlo al contado hoy, sin deudas ni intereses.';
      break;
    case 'installments': {
      const c = opcion?.installments;
      titulo = 'Sácalo a cuotas sin intereses';
      detalle = c && (
        <>
          {plazo(c.count, r.frequency)} de <strong className="cifras">{formatearDinero(c.installmentCents)}</strong>. Lo
          tienes hoy y pagas lo mismo que al contado. Asegúrate de que de verdad sea sin intereses.
        </>
      );
      break;
    }
    case 'save': {
      const c = opcion?.cash;
      titulo = 'Ahorra y cómpralo al contado';
      detalle = c && (
        <>
          Aparta <strong className="cifras">{formatearDinero(c.amountPerPeriodCents)}</strong> {f.porPeriodo} durante{' '}
          {plazo(c.periods, r.frequency)} y lo tienes el {fechaLarga(c.estimatedDate)}.
          {r.interestAvoidedCents > 0 && (
            <> Así te ahorras {formatearDinero(r.interestAvoidedCents)} de intereses frente a comprarlo a cuotas.</>
          )}
        </>
      );
      break;
    }
    default:
      titulo = 'Con este monto no alcanza';
      detalle =
        plan.monthlyBudgetCents > 0
          ? 'Tomaría más de 10 años. Prueba con un monto mensual mayor o busca un precio más bajo.'
          : 'Escribe cuánto puedes destinar al mes para calcular tu plan.';
  }

  const alerta = r.kind === 'no_capacity';
  return (
    <div
      className={cn(
        'flex gap-3 rounded-[20px] p-4',
        alerta ? 'border border-alerta/40 bg-alerta/10' : 'bg-acento text-acento-tinta',
      )}
    >
      {alerta ? (
        <TriangleAlert className="size-5 shrink-0 text-alerta" aria-hidden="true" />
      ) : (
        <Lightbulb className="size-5 shrink-0" aria-hidden="true" />
      )}
      <div className="flex flex-col gap-1">
        <p className="font-bold font-display">{titulo}</p>
        {detalle && <p className={cn('text-sm', alerta && 'text-texto-suave')}>{detalle}</p>}
      </div>
    </div>
  );
}

/** Tarjeta de una opción con ícono, título y contenido. */
function TarjetaOpcion({ icono, titulo, children }: { icono: ReactNode; titulo: string; children: ReactNode }) {
  return (
    <Card className="flex flex-col gap-2">
      <p className="flex items-center gap-2 font-semibold text-sm">
        <span className="flex size-8 items-center justify-center rounded-lg bg-superficie-2 text-texto-suave">
          {icono}
        </span>
        {titulo}
      </p>
      {children}
    </Card>
  );
}

/** Opción al contado: cuánto apartar por periodo y cuándo se completa. */
function TarjetaContado({ opcion }: { opcion: OpcionPlan }) {
  const f = FRECUENCIAS_PLAN[opcion.frequency];
  const c = opcion.cash;
  return (
    <TarjetaOpcion icono={<PiggyBank className="size-4" />} titulo="Ahorrando para pagarlo al contado">
      {c ? (
        <>
          <p className="text-sm text-texto-suave">
            Aparta <Money centavos={c.amountPerPeriodCents} className="font-semibold text-texto" /> {f.porPeriodo}{' '}
            durante {plazo(c.periods, opcion.frequency)}.
          </p>
          <p className="text-apagado text-xs">Lo tendrías el {fechaLarga(c.estimatedDate)}, sin pagar intereses.</p>
        </>
      ) : (
        <p className="text-sm text-texto-suave">
          {opcion.perPeriodCents > 0 ? 'Tomaría más de 10 años con este monto.' : 'Indica un monto mensual.'}
        </p>
      )}
    </TarjetaOpcion>
  );
}

/** Opción a cuotas: menor número de cuotas que caben en el presupuesto, total e intereses. */
function TarjetaCuotas({ opcion, tasaBp }: { opcion: OpcionPlan; tasaBp: number | null }) {
  const c = opcion.installments;
  return (
    <TarjetaOpcion icono={<CreditCard className="size-4" />} titulo="Sacándolo a cuotas">
      {c ? (
        <>
          <p className="text-sm text-texto-suave">
            {plazo(c.count, opcion.frequency)} de{' '}
            <Money centavos={c.installmentCents} className="font-semibold text-texto" /> · {textoTasa(tasaBp)}
          </p>
          <p className="text-apagado text-xs">
            Pagarías <Money centavos={c.totalCents} className="font-medium text-texto-suave" /> en total
            {c.interestCents > 0 ? (
              <>
                , <Money centavos={c.interestCents} className="font-medium text-gasto" /> de intereses
              </>
            ) : (
              ' (igual que al contado)'
            )}
            . Última cuota el {fechaLarga(c.lastDate)}.
          </p>
          {opcion.frequency === 'daily' && (
            <p className="text-apagado text-xs">Pocas tiendas cobran a diario: úsalo como referencia de ahorro.</p>
          )}
        </>
      ) : (
        <p className="text-sm text-texto-suave">
          {opcion.perPeriodCents > 0
            ? 'La cuota que puedes pagar no cubre los intereses o el plazo pasaría de 10 años.'
            : 'Indica un monto mensual.'}
        </p>
      )}
    </TarjetaOpcion>
  );
}

/** Opción para llegar a la fecha objetivo del deseo. */
function TarjetaFechaObjetivo({ opcion, fecha }: { opcion: OpcionPlan; fecha: string }) {
  const f = FRECUENCIAS_PLAN[opcion.frequency];
  const t = opcion.target;
  return (
    <TarjetaOpcion icono={<CalendarCheck className="size-4" />} titulo={`Para tenerlo el ${fechaLarga(fecha)}`}>
      {t ? (
        <>
          <p className="text-sm text-texto-suave">
            Necesitas apartar <Money centavos={t.amountPerPeriodCents} className="font-semibold text-texto" />{' '}
            {f.porPeriodo} durante {plazo(t.periods, opcion.frequency)}.
          </p>
          <p className={cn('text-xs', t.reachable ? 'text-acento' : 'text-alerta')}>
            {t.reachable
              ? 'Cabe en lo que puedes destinar.'
              : `Es más de lo que puedes destinar (${formatearDinero(opcion.perPeriodCents)} ${f.porPeriodo}).`}
          </p>
        </>
      ) : (
        <p className="text-sm text-texto-suave">Esa fecha ya pasó: cámbiala en Editar.</p>
      )}
    </TarjetaOpcion>
  );
}
