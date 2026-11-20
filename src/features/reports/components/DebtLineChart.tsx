/**
 * Línea de la deuda pendiente al cierre de cada mes. Una sola serie (sin leyenda: el título la
 * nombra), línea de 2 px, punto en el mes seleccionado y panel de lectura al tocar.
 */
import { m } from 'motion/react';
import { useState } from 'react';
import { Money } from '@/components/shared/Money';
import { cn } from '@/lib/cn';
import { mesCorto, mesLargo } from '@/lib/dates';
import { formatearCompacto } from '@/lib/money';
import { marcasEje, techoEje } from '../lib/scale';

/** Dimensiones del lienzo SVG (se escala al ancho disponible). */
const ANCHO = 300;
const ALTO = 120;
const MARGEN = 6;

/**
 * Gráfica de línea con selección por toque.
 */
export function DebtLineChart({ datos }: { datos: { month: string; iOweCents: number }[] }) {
  const [indice, setIndice] = useState(datos.length - 1);
  const techo = techoEje(Math.max(...datos.map((d) => d.iOweCents)));
  const paso = datos.length > 1 ? (ANCHO - MARGEN * 2) / (datos.length - 1) : 0;
  const x = (i: number) => MARGEN + i * paso;
  const y = (v: number) => ALTO - MARGEN - (v / techo) * (ALTO - MARGEN * 2);
  const puntos = datos.map((d, i) => `${x(i)},${y(d.iOweCents)}`).join(' ');
  const seleccionado = datos[indice];

  return (
    <div className="flex flex-col gap-3">
      {seleccionado && (
        <div
          aria-live="polite"
          className="flex items-baseline justify-between rounded-xl bg-superficie-2 px-3 py-2 text-sm"
        >
          <span className="font-medium">{mesLargo(seleccionado.month)}</span>
          <Money centavos={seleccionado.iOweCents} />
        </div>
      )}
      <div className="flex gap-2">
        <div className="relative w-10 shrink-0 text-[10px] text-apagado" aria-hidden="true">
          {marcasEje(techo).map((marca) => (
            <span
              key={marca}
              className="-translate-y-1/2 absolute right-0"
              style={{ top: `${(y(marca) / ALTO) * 100}%` }}
            >
              {formatearCompacto(marca)}
            </span>
          ))}
        </div>
        <div className="relative flex-1">
          <svg
            viewBox={`0 0 ${ANCHO} ${ALTO}`}
            preserveAspectRatio="none"
            className="block h-[140px] w-full overflow-visible"
            role="img"
            aria-label={`Deuda pendiente: de ${formatearCompacto(datos[0]?.iOweCents ?? 0)} a ${formatearCompacto(datos.at(-1)?.iOweCents ?? 0)}`}
          >
            {marcasEje(techo).map((marca) => (
              <line
                key={marca}
                x1={0}
                x2={ANCHO}
                y1={y(marca)}
                y2={y(marca)}
                stroke="var(--color-borde)"
                strokeDasharray={marca === 0 ? undefined : '3 3'}
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <m.polyline
              points={puntos}
              fill="none"
              stroke="var(--color-serie-neutra)"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            />
            {seleccionado && (
              <>
                <line
                  x1={x(indice)}
                  x2={x(indice)}
                  y1={0}
                  y2={ALTO}
                  stroke="var(--color-borde-fuerte)"
                  vectorEffect="non-scaling-stroke"
                />
                <circle
                  cx={x(indice)}
                  cy={y(seleccionado.iOweCents)}
                  r={4.5}
                  fill="var(--color-serie-neutra)"
                  stroke="var(--color-superficie)"
                  strokeWidth={2}
                  vectorEffect="non-scaling-stroke"
                />
              </>
            )}
          </svg>
          {/* Zonas táctiles por mes: botones reales (teclado y lector de pantalla), más anchos que la marca */}
          <div className="absolute inset-x-0 top-0 flex h-[140px]">
            {datos.map((d, i) => (
              <button
                key={d.month}
                type="button"
                aria-label={`${mesLargo(d.month)}: ${formatearCompacto(d.iOweCents)}`}
                aria-pressed={i === indice}
                onClick={() => setIndice(i)}
                onMouseEnter={() => setIndice(i)}
                className="h-full flex-1"
              />
            ))}
          </div>
          <div className="mt-1.5 flex justify-between text-[10px] text-apagado" aria-hidden="true">
            {datos.map((d, i) => (
              <span
                key={d.month}
                className={cn(i === indice && 'font-semibold text-texto', i % 2 === 1 && i !== indice && 'invisible')}
              >
                {mesCorto(d.month)}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
