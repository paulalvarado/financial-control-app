/**
 * Mes contable de los ingresos ("fondos iniciales") en la interfaz.
 *
 * Un ingreso de fin de mes (el salario del 30, un pago de proyecto del 29) puede contar para el
 * mes siguiente sin cambiar su fecha real. La regla oficial vive en la API
 * (`financial-control-api/src/lib/budget-month.ts`); aquí se replica para mostrar el valor
 * sugerido mientras se llena el formulario.
 */

/** Mes `YYYY-MM` de una fecha `YYYY-MM-DD`. */
export function mesDeFecha(fecha: string): string {
  return fecha.slice(0, 7);
}

/** Suma (o resta) meses a un `YYYY-MM`. */
export function sumarMesesAMes(mes: string, meses: number): string {
  const [y, m] = mes.split('-').map(Number) as [number, number];
  const total = y * 12 + (m - 1) + meses;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
}

/** Mes siguiente a un `YYYY-MM`. */
export function mesSiguiente(mes: string): string {
  return sumarMesesAMes(mes, 1);
}

/**
 * true si la fecha cae en los últimos `ultimosDias` días de su mes (funciona igual en febrero).
 */
export function enUltimosDias(fecha: string, ultimosDias: number): boolean {
  const [y, m, d] = fecha.split('-').map(Number) as [number, number, number];
  const diasDelMes = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return ultimosDias > 0 && diasDelMes - d < ultimosDias;
}

/**
 * Si un ingreso con esa fecha debería contar para el mes siguiente según el ajuste.
 *
 * @param ultimosDias Últimos días del mes configurados; null = asignación automática desactivada.
 */
export function pasaAlMesSiguiente(fecha: string, ultimosDias: number | null): boolean {
  return !!ultimosDias && enUltimosDias(fecha, ultimosDias);
}
