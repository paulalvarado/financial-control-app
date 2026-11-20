/**
 * Gráfica de barras agrupadas: ingresos vs gastos por mes.
 *
 * Decisiones (guía de dataviz):
 * - Un solo eje Y, con guías discretas en 0, mitad y techo.
 * - Dos series con colores validados para daltonismo; leyenda siempre visible.
 * - Barras finas con 2 px de separación y esquinas redondeadas solo en el extremo del dato.
 * - Tocar un mes lo selecciona y muestra sus valores en el panel superior (funciona en táctil).
 * - Vista de tabla alternativa para lectores de pantalla y para leer cifras exactas.
 */
import { m } from 'motion/react';
import { useState } from 'react';
import { Money } from '@/components/shared/Money';
import { cn } from '@/lib/cn';
import { mesCorto, mesLargo } from '@/lib/dates';
import { formatearCompacto } from '@/lib/money';
import type { MesResumen } from '../api';
import { marcasEje, techoEje } from '../lib/scale';

/** Alto del área de barras en px. */
const ALTO = 160;

/**
 * Barras agrupadas con panel de lectura y alternativa en tabla.
 */
export function IncomeExpenseChart({ datos }: { datos: MesResumen[] }) {
  const [indice, setIndice] = useState(datos.length - 1);
  const [verTabla, setVerTabla] = useState(false);
  const techo = techoEje(Math.max(...datos.map((d) => Math.max(d.incomeCents, d.expenseCents))));
  const seleccionado = datos[indice] ?? datos.at(-1);

  return (
    <div className="flex flex-col gap-4">
      {/* Leyenda + alternar tabla */}
      <div className="flex items-center justify-between gap-3 text-xs">
        <div className="flex gap-4 text-texto-suave">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-serie-ingreso" aria-hidden="true" /> Ingresos
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-serie-gasto" aria-hidden="true" /> Gastos
          </span>
        </div>
        <button type="button" onClick={() => setVerTabla((v) => !v)} className="font-medium text-acento">
          {verTabla ? 'Ver gráfica' : 'Ver tabla'}
        </button>
      </div>

      {verTabla ? (
        <table className="w-full text-sm">
          <caption className="sr-only">Ingresos y gastos por mes</caption>
          <thead className="text-apagado text-xs">
            <tr>
              <th className="py-1 text-left font-medium">Mes</th>
              <th className="py-1 text-right font-medium">Ingresos</th>
              <th className="py-1 text-right font-medium">Gastos</th>
              <th className="py-1 text-right font-medium">Balance</th>
            </tr>
          </thead>
          <tbody>
            {datos.map((d) => (
              <tr key={d.month} className="border-borde border-t">
                <td className="py-2">{mesCorto(d.month)}</td>
                <td className="py-2 text-right">
                  <Money centavos={d.incomeCents} className="font-medium" />
                </td>
                <td className="py-2 text-right">
                  <Money centavos={d.expenseCents} className="font-medium" />
                </td>
                <td className="py-2 text-right">
                  <Money
                    centavos={d.balanceCents}
                    className={cn('font-medium', d.balanceCents < 0 && 'text-peligro')}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <>
          {/* Panel de lectura del mes seleccionado */}
          {seleccionado && (
            <div
              aria-live="polite"
              className="flex items-baseline justify-between rounded-xl bg-superficie-2 px-3 py-2 text-sm"
            >
              <span className="font-medium">{mesLargo(seleccionado.month)}</span>
              <span className="flex gap-3 text-texto-suave">
                <span>
                  Ingresos <Money centavos={seleccionado.incomeCents} className="text-texto" />
                </span>
                <span>
                  Gastos <Money centavos={seleccionado.expenseCents} className="text-texto" />
                </span>
              </span>
            </div>
          )}

          <div className="flex gap-2">
            {/* Eje Y */}
            <div
              className="relative w-10 shrink-0 text-[10px] text-apagado"
              style={{ height: ALTO }}
              aria-hidden="true"
            >
              {marcasEje(techo).map((marca) => (
                <span
                  key={marca}
                  className="-translate-y-1/2 absolute right-0"
                  style={{ top: ALTO - (marca / techo) * ALTO }}
                >
                  {formatearCompacto(marca)}
                </span>
              ))}
            </div>

            {/* Área de barras con guías */}
            <div className="relative flex-1">
              {marcasEje(techo).map((marca) => (
                <div
                  key={marca}
                  aria-hidden="true"
                  className={cn(
                    'absolute inset-x-0 border-t',
                    marca === 0 ? 'border-borde-fuerte' : 'border-borde/60 border-dashed',
                  )}
                  style={{ top: ALTO - (marca / techo) * ALTO }}
                />
              ))}
              <div className="relative flex items-end justify-between gap-1" style={{ height: ALTO }}>
                {datos.map((d, i) => (
                  <button
                    key={d.month}
                    type="button"
                    onClick={() => setIndice(i)}
                    onMouseEnter={() => setIndice(i)}
                    aria-label={`${mesLargo(d.month)}: ingresos ${formatearCompacto(d.incomeCents)}, gastos ${formatearCompacto(d.expenseCents)}`}
                    aria-pressed={i === indice}
                    className={cn(
                      'flex h-full flex-1 items-end justify-center gap-[2px] rounded-lg transition-opacity',
                      i === indice ? 'bg-superficie-2/60' : 'opacity-60 hover:opacity-100',
                    )}
                  >
                    {[
                      { valor: d.incomeCents, color: 'bg-serie-ingreso' },
                      { valor: d.expenseCents, color: 'bg-serie-gasto' },
                    ].map((barra, j) => (
                      <m.span
                        key={barra.color}
                        className={cn('w-2.5 origin-bottom rounded-t-[4px]', barra.color)}
                        style={{ height: Math.max(barra.valor > 0 ? 2 : 0, (barra.valor / techo) * ALTO) }}
                        initial={{ scaleY: 0 }}
                        animate={{ scaleY: 1 }}
                        transition={{ duration: 0.5, delay: i * 0.05 + j * 0.03, ease: [0.22, 1, 0.36, 1] }}
                      />
                    ))}
                  </button>
                ))}
              </div>
              {/* Eje X */}
              <div className="mt-1.5 flex justify-between gap-1 text-[11px] text-apagado" aria-hidden="true">
                {datos.map((d, i) => (
                  <span key={d.month} className={cn('flex-1 text-center', i === indice && 'font-semibold text-texto')}>
                    {mesCorto(d.month)}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
