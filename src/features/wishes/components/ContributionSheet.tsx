/**
 * Hoja para apartar dinero para un deseo.
 *
 * - Con cuenta de ahorro elegida: se indica de qué cuenta sale el dinero y la app crea la
 *   transferencia hacia la cuenta de ahorro ("Ya estaba en …" no mueve nada).
 * - Sin cuenta de ahorro: es un apartado virtual, la app solo lleva la cuenta de lo juntado.
 */
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { MoneyField } from '@/components/ui/MoneyField';
import { Select } from '@/components/ui/Select';
import { Sheet } from '@/components/ui/Sheet';
import { avisar } from '@/components/ui/Toaster';
import { useCuentas } from '@/features/accounts/api';
import { centavosATexto } from '@/features/transactions/lib/amount-input';
import { ApiError } from '@/lib/api-client';
import { hoyIso } from '@/lib/dates';
import { formatearDinero, textoACentavos } from '@/lib/money';
import { useUiStore } from '@/stores/ui.store';
import { type Deseo, useAgregarAporte, useResumenAhorro } from '../api';

interface ContributionSheetProps {
  abierto: boolean;
  onCerrar: () => void;
  deseo: Deseo;
  /** Monto sugerido (p. ej. lo que el plan recomienda apartar por periodo). */
  sugeridoCentavos?: number | null;
}

/**
 * Formulario de aporte con el monto sugerido precargado y la cuenta de origen.
 */
export function ContributionSheet({ abierto, onCerrar, deseo, sugeridoCentavos }: ContributionSheetProps) {
  const agregar = useAgregarAporte(deseo.id);
  const cuentas = useCuentas();
  const ahorro = useResumenAhorro();
  const ultimaCuentaId = useUiStore((s) => s.ultimaCuentaId);
  const [monto, setMonto] = useState('');
  const [fecha, setFecha] = useState(hoyIso());
  const [nota, setNota] = useState('');
  const [origenId, setOrigenId] = useState('');
  const [error, setError] = useState<string | null>(null);

  const cuentaAhorro = ahorro.data?.account ?? null;
  // Las tarjetas de crédito no se ofrecen como origen del ahorro.
  const origenes = (cuentas.data ?? []).filter((c) => c.type !== 'credit_card' && c.id !== cuentaAhorro?.id);

  useEffect(() => {
    if (!abierto) return;
    // Nunca se sugiere más de lo que falta.
    const sugerido = sugeridoCentavos ? Math.min(sugeridoCentavos, deseo.remainingCents) : 0;
    setMonto(sugerido > 0 ? centavosATexto(sugerido) : '');
    setFecha(hoyIso());
    setNota('');
    setError(null);
  }, [abierto, sugeridoCentavos, deseo.remainingCents]);

  // Origen propuesto: la última cuenta usada (si sirve) o la primera disponible.
  // biome-ignore lint/correctness/useExhaustiveDependencies: origenes se deriva de cuentas.data y cuentaAhorro
  useEffect(() => {
    if (!abierto || !cuentaAhorro) return;
    const ultima = origenes.find((c) => c.id === ultimaCuentaId);
    setOrigenId(String(ultima?.id ?? origenes[0]?.id ?? cuentaAhorro.id));
  }, [abierto, cuentaAhorro?.id, cuentas.data, ultimaCuentaId]);

  const origen = origenes.find((c) => String(c.id) === origenId);

  /** Valida y guarda el aporte. */
  const alGuardar = () => {
    const centavos = textoACentavos(monto);
    if (!centavos) return setError('Escribe cuánto apartaste');
    agregar.mutate(
      {
        amountCents: centavos,
        date: fecha,
        notes: nota.trim() || null,
        fromAccountId: cuentaAhorro && origenId ? Number(origenId) : undefined,
      },
      {
        onSuccess: (actualizado) => {
          const destino = cuentaAhorro && origen ? ` a ${cuentaAhorro.name}` : '';
          avisar({
            mensaje:
              actualizado.remainingCents === 0
                ? `¡Juntaste todo para ${actualizado.name}!`
                : `Apartaste ${formatearDinero(centavos)}${destino}. Faltan ${formatearDinero(actualizado.remainingCents)}`,
          });
          onCerrar();
        },
        onError: (e) => setError(e instanceof ApiError ? e.message : 'No se pudo guardar'),
      },
    );
  };

  return (
    <Sheet abierto={abierto} onCerrar={onCerrar} titulo="Apartar dinero">
      <div className="flex flex-col gap-4 pb-2">
        {!cuentaAhorro && (
          <p className="text-sm text-texto-suave">
            Anota lo que separaste para <strong>{deseo.name}</strong>. El dinero sigue en tu cuenta: la app solo lleva
            la cuenta de cuánto llevas. Elige una cuenta de ahorro en Deseos para que se mueva solo.
          </p>
        )}
        <div className="grid grid-cols-2 gap-3">
          <MoneyField etiqueta="Monto" value={monto} onChange={(e) => setMonto(e.target.value)} />
          <Input etiqueta="Fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </div>
        {cuentaAhorro && (
          <div className="flex flex-col gap-1.5">
            <Select etiqueta="Sale de" value={origenId} onChange={(e) => setOrigenId(e.target.value)}>
              {origenes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {formatearDinero(c.balanceCents)}
                </option>
              ))}
              <option value={cuentaAhorro.id}>Ya estaba en {cuentaAhorro.name}</option>
            </Select>
            <p className="text-apagado text-xs">
              {origen
                ? `Se transfiere de ${origen.name} a ${cuentaAhorro.name}.`
                : `No se mueve dinero: solo se aparta para ${deseo.name}.`}
            </p>
          </div>
        )}
        <Input etiqueta="Nota" placeholder="Opcional" value={nota} onChange={(e) => setNota(e.target.value)} />
        {error && (
          <p role="alert" className="rounded-xl bg-peligro/10 px-3 py-2 text-peligro-suave text-sm">
            {error}
          </p>
        )}
        <Button tamano="lg" ancho cargando={agregar.isPending} onClick={alGuardar}>
          Apartar
        </Button>
      </div>
    </Sheet>
  );
}
