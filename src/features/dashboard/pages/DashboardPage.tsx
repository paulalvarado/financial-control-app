/**
 * Inicio (dashboard). Responde de un vistazo: ¿cuánto tengo?, ¿cuánto llevo este mes? y
 * ¿qué tengo que pagar pronto? Los datos vienen de `GET /dashboard`.
 */

import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Bell,
  CalendarClock,
  ChevronRight,
  MailCheck,
  Plus,
  Receipt,
  Target,
} from 'lucide-react';
import { m } from 'motion/react';
import { Link } from 'react-router';
import { AnimatedMoney } from '@/components/motion/AnimatedMoney';
import { variantesElemento, variantesEscalonadas } from '@/components/motion/variants';
import { CategoryIcon } from '@/components/shared/CategoryIcon';
import { EmptyState } from '@/components/shared/EmptyState';
import { Money } from '@/components/shared/Money';
import { ErrorState, ListSkeleton } from '@/components/shared/States';
import { Button } from '@/components/ui/Button';
import { SectionTitle } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Skeleton } from '@/components/ui/Skeleton';
import { useSesion } from '@/features/auth/api';
import { IncomeToConfirm } from '@/features/recurring/components/IncomeToConfirm';
import { TransactionRow } from '@/features/transactions/components/TransactionRow';
import { mesSiguiente as proximoMes } from '@/features/transactions/lib/budget-month';
import { cn } from '@/lib/cn';
import { fechaCompacta, fechaCorta, nombreDeMes, nombreMes, relativoEnDias, saludo } from '@/lib/dates';
import { useUiStore } from '@/stores/ui.store';
import { type Dashboard, useDashboard } from '../api';

/**
 * Página de inicio con aparición escalonada de sus bloques.
 */
export function DashboardPage() {
  const { data: sesion } = useSesion();
  const dashboard = useDashboard();
  const abrirAltaRapida = useUiStore((s) => s.abrirAltaRapida);
  const editarMovimiento = useUiStore((s) => s.editarMovimiento);
  const datos = dashboard.data;

  return (
    <m.div variants={variantesEscalonadas} initial="inicial" animate="visible" className="flex flex-col gap-6">
      {/* Encabezado: avatar, saludo y notificaciones */}
      <m.header variants={variantesElemento} className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-full border border-borde-fuerte bg-superficie-2 font-bold font-display text-acento">
            {sesion?.username.charAt(0).toUpperCase() ?? 'A'}
          </span>
          <div>
            <p className="text-apagado text-xs">{fechaCorta()}</p>
            <h1 className="font-semibold">{saludo()}</h1>
          </div>
        </div>
        <Link
          to="/notificaciones"
          aria-label={
            datos?.unreadNotifications ? `Notificaciones, ${datos.unreadNotifications} sin leer` : 'Notificaciones'
          }
          className="relative flex size-11 items-center justify-center rounded-full border border-borde-fuerte bg-superficie text-texto"
        >
          <Bell className="size-5" aria-hidden="true" />
          {!!datos?.unreadNotifications && (
            <span className="absolute top-2 right-2.5 size-2.5 rounded-full border-2 border-superficie bg-gasto" />
          )}
        </Link>
      </m.header>

      {dashboard.isError && <ErrorState mensaje={dashboard.error.message} onReintentar={() => dashboard.refetch()} />}

      {/* Patrimonio disponible */}
      <m.section variants={variantesElemento} aria-label="Patrimonio disponible">
        <p className="text-apagado text-sm">Patrimonio disponible</p>
        {datos ? (
          <AnimatedMoney
            centavos={datos.netWorthCents}
            className="cifras mt-1 block font-bold text-[46px] leading-none tracking-tight"
          />
        ) : (
          <Skeleton className="mt-2 h-11 w-52" />
        )}
        {datos && (datos.cashCents !== 0 || datos.debts.iOweCents > 0 || datos.debts.owedToMeCents > 0) && (
          <div className="mt-3 flex flex-wrap gap-2">
            {datos.cashCents !== 0 && (
              <Link
                to="/cuentas"
                className="inline-flex items-center gap-1.5 rounded-full bg-superficie-2 px-3 py-1.5 font-medium text-texto-suave text-xs"
              >
                <Banknote className="size-3.5" aria-hidden="true" />
                En efectivo <Money centavos={datos.cashCents} className="text-texto" />
              </Link>
            )}
            {(datos.debts.iOweCents > 0 || datos.debts.owedToMeCents > 0) && (
              <Link
                to="/deudas"
                className="inline-flex items-center gap-1.5 rounded-full bg-superficie-2 px-3 py-1.5 font-medium text-texto-suave text-xs"
              >
                Debes <Money centavos={datos.debts.iOweCents} className="text-gasto" />
                {datos.debts.owedToMeCents > 0 && (
                  <>
                    · Te deben <Money centavos={datos.debts.owedToMeCents} className="text-acento" />
                  </>
                )}
                <ChevronRight className="size-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>
        )}
      </m.section>

      {/* Resumen del mes (tarjeta lima) */}
      <m.div variants={variantesElemento}>
        <ResumenMes datos={datos} />
      </m.div>

      {/* Salario u otros ingresos que ya pueden haber llegado: se confirman con un toque */}
      {!!datos?.incomeToConfirm?.length && (
        <m.div variants={variantesElemento}>
          <IncomeToConfirm ingresos={datos.incomeToConfirm} />
        </m.div>
      )}

      {/* Gastos detectados por aprobar (fase 5) */}
      {!!datos?.pendingApprovals && (
        <m.div variants={variantesElemento}>
          <Link
            to="/por-aprobar"
            className="flex items-center gap-3 rounded-[18px] border border-borde-fuerte bg-superficie px-4 py-3.5"
          >
            <span className="flex size-10 items-center justify-center rounded-xl bg-gasto/15 text-gasto">
              <MailCheck className="size-5" aria-hidden="true" />
            </span>
            <span className="flex-1 font-medium text-sm">
              {datos.pendingApprovals} {datos.pendingApprovals === 1 ? 'gasto' : 'gastos'} de Gmail por aprobar
            </span>
            <span className="font-semibold text-acento text-sm">Revisar</span>
          </Link>
        </m.div>
      )}

      {/* Próximos pagos */}
      <m.section variants={variantesElemento} className="flex flex-col gap-3">
        <SectionTitle>Próximos pagos</SectionTitle>
        {!datos ? (
          <ListSkeleton filas={2} />
        ) : datos.upcomingPayments.length === 0 ? (
          <EmptyState
            icono={CalendarClock}
            titulo="Sin pagos en los próximos 15 días"
            descripcion="Aquí aparecen las cuotas de tus deudas y los gastos recurrentes."
          />
        ) : (
          <div className="-mx-5 flex snap-x gap-2.5 overflow-x-auto px-5 pb-1">
            {datos.upcomingPayments.map((pago) => (
              <Link
                key={`${pago.kind}-${pago.id}-${pago.dueDate}`}
                to={pago.kind === 'debt' ? `/deudas/${pago.id}` : '/recurrentes'}
                className="flex w-40 shrink-0 snap-start flex-col gap-2.5 rounded-[18px] border border-borde-fuerte bg-superficie p-3.5"
              >
                <span
                  className={cn(
                    'self-start rounded-full px-2 py-0.5 font-bold text-[11px]',
                    pago.daysLeft <= 2 ? 'bg-gasto text-acento-tinta' : 'bg-borde text-texto-suave',
                  )}
                >
                  {pago.daysLeft <= 7 ? relativoEnDias(pago.daysLeft) : fechaCompacta(pago.dueDate)}
                </span>
                <span className="truncate font-medium text-[13px]">{pago.name}</span>
                {pago.amountCents !== null ? (
                  <Money
                    centavos={pago.amountCents}
                    tono={pago.direction === 'in' ? 'ingreso' : 'neutro'}
                    className="font-bold text-lg"
                  />
                ) : (
                  <span className="text-apagado text-sm">Monto variable</span>
                )}
              </Link>
            ))}
          </div>
        )}
      </m.section>

      {/* Presupuestos en riesgo (fase 3) */}
      {!!datos?.budgetsAtRisk.length && (
        <m.section variants={variantesElemento} className="flex flex-col gap-3">
          <SectionTitle accion={<EnlaceVerTodo a="/presupuestos" />}>Presupuestos en riesgo</SectionTitle>
          {datos.budgetsAtRisk.map((p) => (
            <div key={p.id} className="flex items-center gap-3">
              <CategoryIcon icono={p.categoryIcon} color={p.categoryColor} tamano={36} />
              <div className="flex flex-1 flex-col gap-1.5">
                <div className="flex justify-between text-sm">
                  <span className="font-medium">{p.categoryName}</span>
                  <span className={cn('cifras font-semibold', p.percent >= 100 ? 'text-peligro' : 'text-alerta')}>
                    {p.percent} %
                  </span>
                </div>
                <ProgressBar porcentaje={p.percent} tono="auto" etiqueta={`Presupuesto de ${p.categoryName}`} />
              </div>
            </div>
          ))}
        </m.section>
      )}

      {/* Deseo principal: el de mayor prioridad y su avance */}
      {datos?.wishes?.top && (
        <m.section variants={variantesElemento} className="flex flex-col gap-3">
          <SectionTitle accion={<EnlaceVerTodo a="/deseos" />}>Tus deseos</SectionTitle>
          <Link
            to={`/deseos/${datos.wishes.top.id}`}
            className="flex items-center gap-3 rounded-[18px] border border-borde bg-superficie px-4 py-3.5"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-superficie-2 text-texto-suave">
              <Target className="size-5" aria-hidden="true" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <div className="flex justify-between gap-2 text-sm">
                <span className="truncate font-medium">{datos.wishes.top.name}</span>
                <span className="cifras shrink-0 font-semibold text-texto-suave">
                  {datos.wishes.top.percentSaved} %
                </span>
              </div>
              <ProgressBar
                porcentaje={datos.wishes.top.percentSaved}
                etiqueta={`Ahorrado para ${datos.wishes.top.name}`}
              />
              <p className="text-apagado text-xs">
                <Money centavos={datos.wishes.top.savedCents} className="font-medium text-texto-suave" /> de{' '}
                <Money centavos={datos.wishes.top.priceCents} className="font-medium" />
                {datos.wishes.activeCount > 1 &&
                  ` · ${datos.wishes.activeCount - 1} ${datos.wishes.activeCount === 2 ? 'deseo' : 'deseos'} más`}
              </p>
            </div>
          </Link>
        </m.section>
      )}

      {/* Últimos movimientos */}
      <m.section variants={variantesElemento} className="flex flex-col gap-2">
        <SectionTitle accion={<EnlaceVerTodo a="/movimientos" />}>Últimos movimientos</SectionTitle>
        {!datos ? (
          <ListSkeleton filas={3} />
        ) : datos.recentTransactions.length === 0 ? (
          <EmptyState
            icono={Receipt}
            titulo="Aún no hay movimientos"
            descripcion="Registra tu primer gasto o ingreso con el botón +."
            accion={
              <Button variante="secundario" icono={<Plus className="size-4" />} onClick={() => abrirAltaRapida()}>
                Registrar movimiento
              </Button>
            }
          />
        ) : (
          <div>
            {datos.recentTransactions.map((mov) => (
              <TransactionRow key={mov.id} movimiento={mov} onPulsar={editarMovimiento} />
            ))}
          </div>
        )}
      </m.section>
    </m.div>
  );
}

/** Enlace "Ver todo" de los encabezados de sección. */
function EnlaceVerTodo({ a }: { a: string }) {
  return (
    <Link to={a} className="font-medium text-acento text-sm">
      Ver todo
    </Link>
  );
}

/**
 * Tarjeta lima con ingresos, gastos, el porcentaje de ingresos ya gastado y la comparación de
 * gastos con el mes anterior.
 *
 * Los ingresos incluyen los fondos iniciales (ingresos de fin del mes anterior pasados a este).
 * Si hay gastos sin ingresos, invita a revisar si algo de fin de mes debería contar aquí.
 */
function ResumenMes({ datos }: { datos: Dashboard | undefined }) {
  const ingresos = datos?.currentMonth.incomeCents ?? 0;
  const gastos = datos?.currentMonth.expenseCents ?? 0;
  const fondosIniciales = datos?.currentMonth.openingFundsCents ?? 0;
  const pasanAlSiguiente = datos?.currentMonth.carriedOverCents ?? 0;
  const gastosPrevios = datos?.previousMonth.expenseCents ?? 0;
  const porcentaje = ingresos > 0 ? Math.round((gastos / ingresos) * 100) : 0;
  const variacion = gastosPrevios > 0 ? Math.round(((gastos - gastosPrevios) / gastosPrevios) * 100) : null;

  return (
    <section
      className="flex flex-col gap-4 rounded-3xl bg-acento p-5 text-acento-tinta"
      aria-label={`Resumen de ${nombreMes()}`}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold font-display">{nombreMes()}</h2>
        <p className="font-semibold text-xs">
          {ingresos > 0 ? `${porcentaje} % de tus ingresos gastado` : 'Sin ingresos este mes'}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <p className="flex items-center gap-1 font-medium text-xs">
            <ArrowDownLeft className="size-3.5" aria-hidden="true" /> Ingresos
          </p>
          <AnimatedMoney centavos={ingresos} className="cifras font-bold text-[22px]" />
          {fondosIniciales > 0 && (
            <Link to="/fondos-iniciales" className="block font-medium text-[11px] underline-offset-2 hover:underline">
              Incluye <Money centavos={fondosIniciales} /> del mes anterior
            </Link>
          )}
        </div>
        <div>
          <p className="flex items-center gap-1 font-medium text-xs">
            <ArrowUpRight className="size-3.5" aria-hidden="true" /> Gastos
          </p>
          <AnimatedMoney centavos={gastos} className="cifras font-bold text-[22px]" />
        </div>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-acento-tinta/15">
        <m.div
          className="h-full origin-left rounded-full bg-acento-tinta"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: Math.min(porcentaje, 100) / 100 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
        />
      </div>
      {datos && ingresos === 0 && gastos > 0 && (
        <Link
          to="/fondos-iniciales"
          className="flex items-center justify-between gap-2 rounded-2xl bg-acento-tinta/10 px-3 py-2 font-medium text-xs"
        >
          ¿Recibiste ingresos a fin del mes pasado? Haz que cuenten para este mes
          <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
        </Link>
      )}
      {datos && pasanAlSiguiente > 0 && (
        <p className="font-medium text-xs">
          <Money centavos={pasanAlSiguiente} /> de ingresos de este mes cuentan para{' '}
          {nombreDeMes(proximoMes(datos.month))}
        </p>
      )}
      {variacion !== null && (
        <p className="font-medium text-xs">
          {variacion === 0
            ? 'Gastas lo mismo que el mes pasado'
            : `${Math.abs(variacion)} % ${variacion > 0 ? 'más' : 'menos'} en gastos que el mes pasado`}
        </p>
      )}
    </section>
  );
}
