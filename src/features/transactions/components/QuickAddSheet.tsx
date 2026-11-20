/**
 * Alta rápida de movimientos (botón "+"): tipo, monto con teclado numérico propio y guardar.
 *
 * Fase 1: interfaz completa (tipo y monto funcionan localmente); guardar se habilita en la
 * fase 2 junto con `POST /transactions`, cuentas y categorías.
 */
import { Delete } from 'lucide-react';
import { m } from 'motion/react';
import { useEffect, useState } from 'react';
import { resorte } from '@/components/motion/variants';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { cn } from '@/lib/cn';
import { type TipoMovimiento, useUiStore } from '@/stores/ui.store';
import { aplicarTecla, formatearMontoEnEdicion, TECLAS, type Tecla } from '../lib/amount-input';

/** Opciones del selector de tipo. */
const TIPOS: { valor: TipoMovimiento; etiqueta: string }[] = [
  { valor: 'expense', etiqueta: 'Gasto' },
  { valor: 'income', etiqueta: 'Ingreso' },
  { valor: 'transfer', etiqueta: 'Transferencia' },
];

/** Nombre accesible de cada tecla del teclado numérico. */
function etiquetaTecla(tecla: Tecla): string {
  if (tecla === 'borrar') return 'Borrar';
  if (tecla === '.') return 'Punto decimal';
  return tecla;
}

/**
 * Hoja de alta rápida, controlada por el store de UI.
 */
export function QuickAddSheet() {
  const { altaRapidaAbierta, tipoAltaRapida, cerrarAltaRapida } = useUiStore();
  const [tipo, setTipo] = useState<TipoMovimiento>(tipoAltaRapida);
  const [monto, setMonto] = useState('');

  // Cada vez que se abre, parte del tipo pedido y con el monto vacío.
  useEffect(() => {
    if (altaRapidaAbierta) {
      setTipo(tipoAltaRapida);
      setMonto('');
    }
  }, [altaRapidaAbierta, tipoAltaRapida]);

  return (
    <Sheet abierto={altaRapidaAbierta} onCerrar={cerrarAltaRapida} titulo="Nuevo movimiento">
      <div className="flex flex-col gap-5">
        {/* Selector de tipo con indicador deslizante */}
        <fieldset className="flex gap-1 rounded-2xl border border-borde bg-fondo p-1">
          <legend className="sr-only">Tipo de movimiento</legend>
          {TIPOS.map((opcion) => {
            const activo = opcion.valor === tipo;
            return (
              <button
                key={opcion.valor}
                type="button"
                aria-pressed={activo}
                onClick={() => setTipo(opcion.valor)}
                className={cn(
                  'relative h-10 flex-1 rounded-xl font-medium text-sm transition-colors',
                  activo ? 'text-acento-tinta' : 'text-apagado',
                )}
              >
                {activo && (
                  <m.span
                    layoutId="indicador-tipo-movimiento"
                    transition={resorte.indicador}
                    className="absolute inset-0 rounded-xl bg-acento"
                  />
                )}
                <span className="relative">{opcion.etiqueta}</span>
              </button>
            );
          })}
        </fieldset>

        {/* Monto en edición */}
        <output
          aria-live="polite"
          className={cn(
            'cifras block text-center font-bold text-[48px] leading-none tracking-tight',
            !monto && 'text-apagado',
          )}
        >
          {formatearMontoEnEdicion(monto)}
        </output>

        {/* Teclado numérico */}
        <div className="grid grid-cols-3 gap-2">
          {TECLAS.map((tecla) => (
            <m.button
              key={tecla}
              type="button"
              aria-label={etiquetaTecla(tecla)}
              whileTap={{ scale: 0.9 }}
              transition={resorte.presion}
              onClick={() => setMonto((actual) => aplicarTecla(actual, tecla))}
              className="cifras flex h-13 items-center justify-center rounded-full bg-superficie-2 font-semibold text-xl"
            >
              {tecla === 'borrar' ? <Delete className="size-5" aria-hidden="true" /> : tecla}
            </m.button>
          ))}
        </div>

        <div className="flex flex-col gap-2">
          <Button tamano="lg" ancho disabled>
            Guardar
          </Button>
          <p className="text-center text-apagado text-xs">
            Guardar se habilita en la fase 2, junto con cuentas y categorías.
          </p>
        </div>
      </div>
    </Sheet>
  );
}
