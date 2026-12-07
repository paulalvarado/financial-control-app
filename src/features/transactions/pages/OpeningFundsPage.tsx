/**
 * Fondos iniciales (`/fondos-iniciales`): ingresos de fin del mes anterior que se usan en el mes
 * elegido (el salario del 30, un pago de proyecto del 29…).
 *
 * - Lista todos los ingresos del mes anterior con un interruptor para que cuenten (o no) en este.
 * - Configura la asignación automática: los ingresos de los últimos N días del mes pasan solos.
 * La fecha real y los saldos no cambian; solo los totales mensuales (inicio y reportes).
 */
import { ChevronLeft, ChevronRight, Sunrise } from 'lucide-react';
import { m } from 'motion/react';
import { useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { variantesElemento, variantesEscalonadas } from '@/components/motion/variants';
import { CategoryIcon } from '@/components/shared/CategoryIcon';
import { EmptyState } from '@/components/shared/EmptyState';
import { Money } from '@/components/shared/Money';
import { ErrorState, ListSkeleton } from '@/components/shared/States';
import { Card, SectionTitle } from '@/components/ui/Card';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { Switch } from '@/components/ui/Switch';
import { avisar } from '@/components/ui/Toaster';
import { useAjustes, useGuardarAjustes } from '@/features/settings/api';
import { fechaCompacta, hoyIso, mesLargo, nombreDeMes } from '@/lib/dates';
import { type IngresoFondoInicial, useAsignarMesContable, useFondosIniciales } from '../api';
import { mesDeFecha, mesSiguiente, sumarMesesAMes } from '../lib/budget-month';

/** Días al final del mes que se pueden elegir para la asignación automática. */
const OPCIONES_DIAS = [1, 2, 3, 4, 5, 6, 7, 10];
/** Valor sugerido al activar la asignación automática. */
const DIAS_POR_DEFECTO = 5;

/**
 * Página de fondos iniciales con selector de mes (hasta el mes siguiente al actual).
 */
export function OpeningFundsPage() {
  const mesActual = mesDeFecha(hoyIso());
  const [mes, setMes] = useState(mesActual);
  const fondos = useFondosIniciales(mes);
  const asignar = useAsignarMesContable();
  const datos = fondos.data;
  const anterior = sumarMesesAMes(mes, -1);

  /** Pasa un ingreso a este mes o lo regresa al suyo. */
  const alternar = (ingreso: IngresoFondoInicial, contar: boolean) =>
    asignar.mutate(
      { id: ingreso.id, budgetMonth: contar ? mes : null },
      { onError: () => avisar({ tipo: 'error', mensaje: 'No se pudo cambiar el mes del ingreso' }) },
    );

  return (
    <>
      <Link to="/mas" className="-ml-1 mb-3 inline-flex items-center gap-1 text-apagado text-sm">
        <ChevronLeft className="size-4" aria-hidden="true" /> Más
      </Link>
      <PageHeader titulo="Fondos iniciales" subtitulo="Ingresos de fin de mes" />

      <m.div variants={variantesEscalonadas} initial="inicial" animate="visible" className="flex flex-col gap-6">
        {/* Selector de mes */}
        <m.div variants={variantesElemento} className="flex items-center justify-between gap-2">
          <button
            type="button"
            aria-label="Mes anterior"
            onClick={() => setMes(anterior)}
            className="flex size-10 items-center justify-center rounded-xl border border-borde-fuerte bg-superficie"
          >
            <ChevronLeft className="size-5" aria-hidden="true" />
          </button>
          <p className="font-bold font-display" aria-live="polite">
            {mesLargo(mes)}
          </p>
          <button
            type="button"
            aria-label="Mes siguiente"
            disabled={mes >= mesSiguiente(mesActual)}
            onClick={() => setMes(mesSiguiente(mes))}
            className="flex size-10 items-center justify-center rounded-xl border border-borde-fuerte bg-superficie disabled:opacity-40"
          >
            <ChevronRight className="size-5" aria-hidden="true" />
          </button>
        </m.div>

        {fondos.isError && <ErrorState mensaje={fondos.error.message} onReintentar={() => fondos.refetch()} />}

        {/* Total de fondos iniciales del mes */}
        <m.section variants={variantesElemento} aria-label={`Fondos iniciales de ${nombreDeMes(mes)}`}>
          <Card className="flex flex-col gap-2">
            <p className="text-apagado text-sm">Fondos iniciales de {nombreDeMes(mes)}</p>
            {datos ? (
              <Money centavos={datos.totalCents} className="font-bold text-[32px] leading-none" />
            ) : (
              <Skeleton className="h-8 w-40" />
            )}
            <p className="text-texto-suave text-xs">
              Ingresos de {nombreDeMes(anterior)} que usas en {nombreDeMes(mes)}. Se suman a los ingresos del mes en el
              inicio y en los reportes; la fecha y el saldo de tus cuentas no cambian.
            </p>
          </Card>
        </m.section>

        {/* Ingresos del mes anterior */}
        <m.section variants={variantesElemento} className="flex flex-col gap-2">
          <SectionTitle>Ingresos de {nombreDeMes(anterior)}</SectionTitle>
          {!datos ? (
            <ListSkeleton filas={3} />
          ) : datos.items.length === 0 ? (
            <EmptyState
              icono={Sunrise}
              titulo={`Sin ingresos en ${nombreDeMes(anterior)}`}
              descripcion="Cuando registres ingresos a fin de mes, aquí decides si cuentan para el mes siguiente."
            />
          ) : (
            <ul>
              {datos.items.map((ingreso) => (
                <FilaIngreso
                  key={ingreso.id}
                  ingreso={ingreso}
                  mes={mes}
                  ocupado={asignar.isPending && asignar.variables?.id === ingreso.id}
                  onCambiar={(contar) => alternar(ingreso, contar)}
                />
              ))}
            </ul>
          )}
        </m.section>

        <m.div variants={variantesElemento}>
          <AsignacionAutomatica />
        </m.div>
      </m.div>
    </>
  );
}

/**
 * Fila de un ingreso del mes anterior con su interruptor "cuenta para {mes}".
 */
function FilaIngreso({
  ingreso,
  mes,
  ocupado,
  onCambiar,
}: {
  ingreso: IngresoFondoInicial;
  mes: string;
  ocupado: boolean;
  onCambiar: (contar: boolean) => void;
}) {
  const titulo = ingreso.description || ingreso.categoryName || 'Ingreso';
  return (
    <li className="flex items-center gap-3 py-2.5">
      <CategoryIcon icono={ingreso.categoryIcon} color={ingreso.categoryColor} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-medium text-[15px]">{titulo}</span>
        <span className="truncate text-apagado text-xs">
          {fechaCompacta(ingreso.date)} · {ingreso.accountName}
        </span>
      </span>
      <Money centavos={ingreso.amountCents} tono="ingreso" className="text-[15px]" />
      <Switch
        activo={ingreso.counts}
        deshabilitado={ocupado}
        onCambiar={onCambiar}
        etiqueta={`${titulo}: cuenta para ${nombreDeMes(mes)}`}
      />
    </li>
  );
}

/**
 * Ajuste de asignación automática: los ingresos de los últimos N días del mes (y el salario
 * programado en esas fechas) cuentan solos para el mes siguiente.
 */
function AsignacionAutomatica() {
  const ajustes = useAjustes();
  const guardar = useGuardarAjustes();
  const dias = ajustes.data?.openingFunds.lastDays ?? null;

  /** Guarda el nuevo valor y avisa si falla. */
  const cambiar = (lastDays: number | null) =>
    guardar.mutate(
      { openingFunds: { lastDays } },
      { onError: () => avisar({ tipo: 'error', mensaje: 'No se pudo guardar el ajuste' }) },
    );

  return (
    <section className="flex flex-col gap-3">
      <SectionTitle>Asignación automática</SectionTitle>
      <Card className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <p className="font-medium text-[15px]">Pasar solos los ingresos de fin de mes</p>
            <p className="text-apagado text-xs">
              {dias
                ? `Los ingresos de los últimos ${dias === 1 ? 'día' : `${dias} días`} del mes cuentan para el siguiente.`
                : 'Desactivado: cada ingreso cuenta en su mes salvo que lo cambies.'}
            </p>
          </div>
          <Switch
            activo={dias !== null}
            deshabilitado={!ajustes.data || guardar.isPending}
            onCambiar={(activo) => cambiar(activo ? DIAS_POR_DEFECTO : null)}
            etiqueta="Pasar solos los ingresos de fin de mes"
          />
        </div>
        {dias !== null && (
          <Select
            etiqueta="Desde cuántos días antes del fin de mes"
            value={dias}
            onChange={(e) => cambiar(Number(e.target.value))}
            opciones={OPCIONES_DIAS.map((n) => ({
              valor: n,
              etiqueta: n === 1 ? 'Solo el último día' : `Últimos ${n} días`,
            }))}
          />
        )}
        <p className="text-texto-suave text-xs">
          Aplica a los ingresos nuevos y al salario recurrente según su fecha programada, aunque llegue antes. Siempre
          puedes cambiarlo en cada ingreso o en esta pantalla.
        </p>
      </Card>
    </section>
  );
}
