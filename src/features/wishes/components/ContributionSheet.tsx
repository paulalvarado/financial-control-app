/**
 * Hoja para apartar dinero para un deseo. Es un apartado virtual: el dinero sigue en tu cuenta,
 * la app solo lleva la cuenta de cuánto llevas juntado.
 */
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { MoneyField } from '@/components/ui/MoneyField';
import { Sheet } from '@/components/ui/Sheet';
import { avisar } from '@/components/ui/Toaster';
import { centavosATexto } from '@/features/transactions/lib/amount-input';
import { ApiError } from '@/lib/api-client';
import { hoyIso } from '@/lib/dates';
import { formatearDinero, textoACentavos } from '@/lib/money';
import { type Deseo, useAgregarAporte } from '../api';

interface ContributionSheetProps {
  abierto: boolean;
  onCerrar: () => void;
  deseo: Deseo;
  /** Monto sugerido (p. ej. lo que el plan recomienda apartar por periodo). */
  sugeridoCentavos?: number | null;
}

/**
 * Formulario de aporte con el monto sugerido precargado.
 */
export function ContributionSheet({ abierto, onCerrar, deseo, sugeridoCentavos }: ContributionSheetProps) {
  const agregar = useAgregarAporte(deseo.id);
  const [monto, setMonto] = useState('');
  const [fecha, setFecha] = useState(hoyIso());
  const [nota, setNota] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    // Nunca se sugiere más de lo que falta.
    const sugerido = sugeridoCentavos ? Math.min(sugeridoCentavos, deseo.remainingCents) : 0;
    setMonto(sugerido > 0 ? centavosATexto(sugerido) : '');
    setFecha(hoyIso());
    setNota('');
    setError(null);
  }, [abierto, sugeridoCentavos, deseo.remainingCents]);

  /** Valida y guarda el aporte. */
  const alGuardar = () => {
    const centavos = textoACentavos(monto);
    if (!centavos) return setError('Escribe cuánto apartaste');
    agregar.mutate(
      { amountCents: centavos, date: fecha, notes: nota.trim() || null },
      {
        onSuccess: (actualizado) => {
          avisar({
            mensaje:
              actualizado.remainingCents === 0
                ? `¡Juntaste todo para ${actualizado.name}!`
                : `Apartaste ${formatearDinero(centavos)}. Faltan ${formatearDinero(actualizado.remainingCents)}`,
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
        <p className="text-sm text-texto-suave">
          Anota lo que separaste para <strong>{deseo.name}</strong>. El dinero sigue en tu cuenta: la app solo lleva la
          cuenta de cuánto llevas.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <MoneyField etiqueta="Monto" value={monto} onChange={(e) => setMonto(e.target.value)} />
          <Input etiqueta="Fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </div>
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
