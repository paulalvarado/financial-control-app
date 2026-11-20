/**
 * Inicio (dashboard). Responde de un vistazo: ¿cuánto tengo?, ¿cuánto llevo este mes? y
 * ¿qué tengo que pagar pronto?
 *
 * Fase 1: estructura visual con valores en cero. Fase 2: los datos vendrán de `GET /dashboard`.
 */

import { Bell, CalendarClock, Plus, Receipt } from 'lucide-react';
import { m } from 'motion/react';
import { AnimatedMoney } from '@/components/motion/AnimatedMoney';
import { variantesElemento, variantesEscalonadas } from '@/components/motion/variants';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/Button';
import { useSesion } from '@/features/auth/api';
import { fechaCorta, nombreMes, saludo } from '@/lib/dates';
import { useUiStore } from '@/stores/ui.store';

/** Resumen provisional hasta conectar `GET /dashboard` en la fase 2. */
const RESUMEN_VACIO = { patrimonioCentavos: 0, ingresosMesCentavos: 0, gastosMesCentavos: 0 };

/**
 * Página de inicio con aparición escalonada de sus bloques.
 */
export function DashboardPage() {
  const { data: sesion } = useSesion();
  const abrirAltaRapida = useUiStore((s) => s.abrirAltaRapida);
  const resumen = RESUMEN_VACIO;
  const porcentajeGastado =
    resumen.ingresosMesCentavos > 0
      ? Math.min(100, Math.round((resumen.gastosMesCentavos / resumen.ingresosMesCentavos) * 100))
      : 0;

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
        <button
          type="button"
          aria-label="Notificaciones"
          className="flex size-11 items-center justify-center rounded-full border border-borde-fuerte bg-superficie text-texto"
        >
          <Bell className="size-5" aria-hidden="true" />
        </button>
      </m.header>

      {/* Patrimonio disponible */}
      <m.section variants={variantesElemento} aria-label="Patrimonio disponible">
        <p className="text-apagado text-sm">Patrimonio disponible</p>
        <AnimatedMoney
          centavos={resumen.patrimonioCentavos}
          className="cifras mt-1 block font-bold text-[46px] leading-none tracking-tight"
        />
      </m.section>

      {/* Resumen del mes (tarjeta lima) */}
      <m.section
        variants={variantesElemento}
        aria-label={`Resumen de ${nombreMes()}`}
        className="flex flex-col gap-4 rounded-3xl bg-acento p-5 text-acento-tinta"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-bold font-display">{nombreMes()}</h2>
          <p className="font-semibold text-xs">{porcentajeGastado} % de tus ingresos gastado</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="font-medium text-xs">Ingresos</p>
            <AnimatedMoney centavos={resumen.ingresosMesCentavos} className="cifras font-bold text-[22px]" />
          </div>
          <div>
            <p className="font-medium text-xs">Gastos</p>
            <AnimatedMoney centavos={resumen.gastosMesCentavos} className="cifras font-bold text-[22px]" />
          </div>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-acento-tinta/15">
          <m.div
            className="h-full origin-left rounded-full bg-acento-tinta"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: porcentajeGastado / 100 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
          />
        </div>
      </m.section>

      {/* Próximos pagos */}
      <m.section variants={variantesElemento} className="flex flex-col gap-3">
        <h2 className="font-bold font-display text-[17px]">Próximos pagos</h2>
        <EmptyState
          icono={CalendarClock}
          titulo="Sin pagos próximos"
          descripcion="Cuando registres deudas o gastos recurrentes, sus vencimientos aparecerán aquí."
        />
      </m.section>

      {/* Últimos movimientos */}
      <m.section variants={variantesElemento} className="flex flex-col gap-3">
        <h2 className="font-bold font-display text-[17px]">Últimos movimientos</h2>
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
      </m.section>
    </m.div>
  );
}
