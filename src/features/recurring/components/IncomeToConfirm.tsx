/**
 * Tarjeta del inicio "¿Ya te llegó tu salario?": ingresos recurrentes que ya pueden haber llegado
 * (desde `earlyDays` antes de su fecha) y esperan que el usuario los confirme. "Ya llegó" registra
 * el ingreso con la fecha de hoy si llegó antes; "Ajustar" abre la regla para cambiar monto o fecha.
 */
import { HandCoins } from 'lucide-react';
import { useNavigate } from 'react-router';
import { Money } from '@/components/shared/Money';
import { Button } from '@/components/ui/Button';
import { avisar } from '@/components/ui/Toaster';
import type { IngresoPorConfirmar } from '@/features/dashboard/api';
import { ApiError } from '@/lib/api-client';
import { fechaCompacta, relativoEnDias } from '@/lib/dates';
import { useRegistrarOcurrencia } from '../api';

/**
 * Texto de cuándo se espera el ingreso: "Esperado mañana (30 nov)", "Hoy toca",
 * "Se esperaba ayer". En automático, recuerda que ese día se registra solo.
 */
export function textoEsperado(ingreso: Pick<IngresoPorConfirmar, 'daysLeft' | 'expectedDate' | 'mode'>) {
  const { daysLeft, expectedDate, mode } = ingreso;
  if (daysLeft < 0) return `Se esperaba ${relativoEnDias(daysLeft)} (${fechaCompacta(expectedDate)})`;
  if (daysLeft === 0) return 'Hoy toca';
  const base = `Esperado ${relativoEnDias(daysLeft)} (${fechaCompacta(expectedDate)})`;
  return mode === 'auto' ? `${base}; si no lo confirmas, se registra solo ese día` : base;
}

/**
 * Lista de ingresos por confirmar; no muestra nada si no hay.
 */
export function IncomeToConfirm({ ingresos }: { ingresos: IngresoPorConfirmar[] }) {
  if (ingresos.length === 0) return null;
  return (
    <section aria-label="Ingresos por confirmar" className="flex flex-col gap-2">
      {ingresos.map((ingreso) => (
        <TarjetaIngreso key={ingreso.id} ingreso={ingreso} />
      ))}
    </section>
  );
}

/** Tarjeta de un ingreso con sus acciones. */
function TarjetaIngreso({ ingreso }: { ingreso: IngresoPorConfirmar }) {
  const registrar = useRegistrarOcurrencia();
  const navigate = useNavigate();
  // "Salario ACME" → "salario ACME" para leerse dentro de la pregunta.
  const nombre = ingreso.name.charAt(0).toLowerCase() + ingreso.name.slice(1);

  /** Confirma el ingreso con el monto estimado (fecha: hoy si llegó antes). */
  const confirmar = () =>
    registrar.mutate(
      { id: ingreso.id },
      {
        onSuccess: () => avisar({ mensaje: `${ingreso.name} registrado` }),
        onError: (e) => avisar({ tipo: 'error', mensaje: e instanceof ApiError ? e.message : 'No se pudo registrar' }),
      },
    );

  return (
    <div className="flex flex-col gap-3 rounded-[18px] border border-acento/40 bg-superficie p-4">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-acento/15 text-acento">
          <HandCoins className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">¿Ya te llegó tu {nombre}?</p>
          <p className="text-apagado text-xs">
            {textoEsperado(ingreso)} · {ingreso.accountName}
          </p>
        </div>
        <Money centavos={ingreso.amountCents} tono="ingreso" className="font-bold" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button cargando={registrar.isPending} onClick={confirmar}>
          Ya llegó
        </Button>
        <Button variante="secundario" onClick={() => navigate(`/recurrentes?confirmar=${ingreso.id}`)}>
          Ajustar
        </Button>
      </div>
    </div>
  );
}
