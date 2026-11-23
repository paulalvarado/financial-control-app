/**
 * Cuenta de ahorro de los deseos: tarjeta con su saldo y lo apartado, y la hoja para elegirla.
 * Con una cuenta elegida, cada aporte a un deseo se transfiere a esa cuenta.
 */
import { PiggyBank } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Money } from '@/components/shared/Money';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Select } from '@/components/ui/Select';
import { Sheet } from '@/components/ui/Sheet';
import { avisar } from '@/components/ui/Toaster';
import { useCuentas } from '@/features/accounts/api';
import { ApiError } from '@/lib/api-client';
import { useElegirCuentaAhorro, useResumenAhorro } from '../api';

/**
 * Tarjeta de la cuenta de ahorro en la lista de deseos (o la invitación a elegir una).
 */
export function SavingsAccountCard() {
  const ahorro = useResumenAhorro();
  const [eligiendo, setEligiendo] = useState(false);
  if (!ahorro.data) return null;
  const { account: cuenta, reservedCents: apartado, freeCents: libre } = ahorro.data;

  return (
    <>
      <Card className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-acento/15 text-acento">
          <PiggyBank className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          {cuenta ? (
            <>
              <p className="text-apagado text-xs">Cuenta de ahorro</p>
              <p className="truncate font-medium">
                {cuenta.name} · <Money centavos={cuenta.balanceCents} />
              </p>
              <p className="text-apagado text-xs">
                <Money centavos={apartado} /> apartado para deseos
                {/* Aportes virtuales de antes o dinero usado en otra cosa: se informa sin alarmar. */}
                {libre !== null && libre < 0 && (
                  <>
                    {' · '}
                    <Money centavos={-libre} /> fuera de esta cuenta
                  </>
                )}
              </p>
            </>
          ) : (
            <>
              <p className="font-medium">¿Dónde juntas el dinero?</p>
              <p className="text-apagado text-xs">Elige una cuenta y cada aporte se transfiere ahí.</p>
            </>
          )}
        </div>
        <Button variante="secundario" onClick={() => setEligiendo(true)}>
          {cuenta ? 'Cambiar' : 'Elegir'}
        </Button>
      </Card>
      <SavingsAccountSheet abierto={eligiendo} onCerrar={() => setEligiendo(false)} actualId={cuenta?.id ?? null} />
    </>
  );
}

interface SavingsAccountSheetProps {
  abierto: boolean;
  onCerrar: () => void;
  /** Cuenta de ahorro actual (null = ninguna). */
  actualId: number | null;
}

/**
 * Hoja para elegir la cuenta de ahorro (cualquier cuenta activa menos tarjetas de crédito).
 */
export function SavingsAccountSheet({ abierto, onCerrar, actualId }: SavingsAccountSheetProps) {
  const cuentas = useCuentas();
  const elegir = useElegirCuentaAhorro();
  const [cuentaId, setCuentaId] = useState('');
  const [error, setError] = useState<string | null>(null);

  const opciones = (cuentas.data ?? []).filter((c) => c.type !== 'credit_card');

  // Sin cuenta elegida se propone la primera de tipo ahorro.
  // biome-ignore lint/correctness/useExhaustiveDependencies: opciones se deriva de cuentas.data
  useEffect(() => {
    if (!abierto) return;
    const propuesta = actualId ?? opciones.find((c) => c.type === 'savings')?.id ?? null;
    setCuentaId(propuesta ? String(propuesta) : '');
    setError(null);
  }, [abierto, actualId, cuentas.data]);

  /** Guarda la cuenta elegida (vacío = ninguna). */
  const alGuardar = () =>
    elegir.mutate(cuentaId ? Number(cuentaId) : null, {
      onSuccess: (resumen) => {
        avisar({
          mensaje: resumen.account
            ? `Tus aportes se juntarán en ${resumen.account.name}`
            : 'Los aportes vuelven a ser solo apartados',
        });
        onCerrar();
      },
      onError: (e) => setError(e instanceof ApiError ? e.message : 'No se pudo guardar'),
    });

  return (
    <Sheet abierto={abierto} onCerrar={onCerrar} titulo="Cuenta de ahorro">
      <div className="flex flex-col gap-4 pb-2">
        <p className="text-sm text-texto-suave">
          Cada vez que apartes dinero para un deseo se transfiere a esta cuenta desde la que elijas. Al comprarlo, se
          paga desde aquí.
        </p>
        <Select
          etiqueta="Cuenta"
          value={cuentaId}
          vacio="Ninguna (solo llevar la cuenta)"
          onChange={(e) => setCuentaId(e.target.value)}
          opciones={opciones.map((c) => ({ valor: c.id, etiqueta: c.name }))}
        />
        <p className="text-apagado text-xs">
          Los aportes que ya hiciste no se mueven: si ese dinero está en otra cuenta, transfiérelo a esta.
        </p>
        {error && (
          <p role="alert" className="rounded-xl bg-peligro/10 px-3 py-2 text-peligro-suave text-sm">
            {error}
          </p>
        )}
        <Button tamano="lg" ancho cargando={elegir.isPending} onClick={alGuardar}>
          Guardar
        </Button>
      </div>
    </Sheet>
  );
}
