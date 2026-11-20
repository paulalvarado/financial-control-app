/**
 * Definición de las secciones de la barra inferior. El orden determina la dirección de la
 * transición entre pestañas (hacia la derecha o hacia la izquierda).
 */
import { ArrowUpDown, CreditCard, Ellipsis, House, type LucideIcon } from 'lucide-react';

export interface SeccionNavegacion {
  ruta: string;
  etiqueta: string;
  icono: LucideIcon;
}

/** Secciones principales. El botón "+" (alta rápida) va en el centro y no es una ruta. */
export const SECCIONES: readonly SeccionNavegacion[] = [
  { ruta: '/', etiqueta: 'Inicio', icono: House },
  { ruta: '/movimientos', etiqueta: 'Movimientos', icono: ArrowUpDown },
  { ruta: '/deudas', etiqueta: 'Deudas', icono: CreditCard },
  { ruta: '/mas', etiqueta: 'Más', icono: Ellipsis },
];

/**
 * Posición de una ruta para calcular la dirección de la animación.
 * Las subrutas (p. ej. /deudas/4) cuentan como un nivel más profundo que su sección.
 *
 * @returns Un número comparable: índice de la sección + 0.5 si es una subruta.
 */
export function posicionDeRuta(pathname: string): number {
  const indice = SECCIONES.findIndex((s) =>
    s.ruta === '/' ? pathname === '/' : pathname === s.ruta || pathname.startsWith(`${s.ruta}/`),
  );
  if (indice === -1) return 0;
  const seccion = SECCIONES[indice];
  const esSubruta = seccion !== undefined && pathname !== seccion.ruta;
  return indice + (esSubruta ? 0.5 : 0);
}
