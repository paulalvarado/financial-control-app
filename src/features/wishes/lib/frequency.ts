/**
 * Textos de las frecuencias de ahorro y pago de los deseos (diario, semanal, quincenal y
 * mensual) y de los plazos: "3 quincenas", "≈ 2 meses", "1 año y 3 meses".
 * "Quincenal" es `semimonthly`: los días 15 y fin de mes (24 al año), como se paga el salario.
 */

/** Frecuencias que calcula la API para un plan de deseo. */
export type FrecuenciaPlan = 'daily' | 'weekly' | 'semimonthly' | 'monthly';

interface TextosFrecuencia {
  /** Para controles: "Quincenal". */
  etiqueta: string;
  /** Nombre del periodo en singular y plural: "quincena" / "quincenas". */
  singular: string;
  plural: string;
  /** Monto por periodo: "por quincena". */
  porPeriodo: string;
  /** Periodos por año (para convertir a meses). */
  porAnio: number;
}

/** Textos por frecuencia, en el orden en que se muestran. */
export const FRECUENCIAS_PLAN: Record<FrecuenciaPlan, TextosFrecuencia> = {
  daily: { etiqueta: 'Diario', singular: 'día', plural: 'días', porPeriodo: 'al día', porAnio: 365 },
  weekly: { etiqueta: 'Semanal', singular: 'semana', plural: 'semanas', porPeriodo: 'por semana', porAnio: 52 },
  semimonthly: {
    etiqueta: 'Quincenal',
    singular: 'quincena',
    plural: 'quincenas',
    porPeriodo: 'por quincena',
    porAnio: 24,
  },
  monthly: { etiqueta: 'Mensual', singular: 'mes', plural: 'meses', porPeriodo: 'al mes', porAnio: 12 },
};

/** Orden de las frecuencias en el selector. */
export const ORDEN_FRECUENCIAS: readonly FrecuenciaPlan[] = ['daily', 'weekly', 'semimonthly', 'monthly'];

/**
 * Cantidad de periodos con su nombre: `periodos(3, 'semimonthly')` → "3 quincenas".
 */
export function periodos(cantidad: number, frecuencia: FrecuenciaPlan): string {
  const f = FRECUENCIAS_PLAN[frecuencia];
  return `${cantidad.toLocaleString('es-US')} ${cantidad === 1 ? f.singular : f.plural}`;
}

/**
 * Meses como texto legible: 1 → "1 mes", 14 → "1 año y 2 meses", 24 → "2 años".
 */
export function textoMeses(meses: number): string {
  if (meses < 12) return `${meses} ${meses === 1 ? 'mes' : 'meses'}`;
  const anios = Math.floor(meses / 12);
  const resto = meses % 12;
  const textoAnios = `${anios} ${anios === 1 ? 'año' : 'años'}`;
  return resto === 0 ? textoAnios : `${textoAnios} y ${textoMeses(resto)}`;
}

/**
 * Plazo con su equivalente aproximado en meses cuando ayuda a dimensionarlo:
 * - `plazo(12, 'monthly')` → "12 meses (1 año)"
 * - `plazo(10, 'weekly')` → "10 semanas (≈ 2 meses)"
 * - `plazo(3, 'weekly')` → "3 semanas"
 */
export function plazo(cantidad: number, frecuencia: FrecuenciaPlan): string {
  const base = periodos(cantidad, frecuencia);
  if (frecuencia === 'monthly') return cantidad >= 12 ? `${base} (${textoMeses(cantidad)})` : base;
  // Solo se agrega cuando el plazo llega al menos a un mes (3 semanas se entiende solo).
  const mesesExactos = (cantidad * 12) / FRECUENCIAS_PLAN[frecuencia].porAnio;
  return mesesExactos >= 1 ? `${base} (≈ ${textoMeses(Math.round(mesesExactos))})` : base;
}

/**
 * Tasa escrita en porcentaje ("12.5") → puntos básicos (1250). Vacío → null.
 */
export function porcentajeABp(texto: string): number | null {
  const limpio = texto.trim().replace(',', '.');
  if (!limpio) return null;
  return Math.round(Number(limpio) * 100);
}

/** true si el texto es una tasa válida (vacío, o número con hasta 2 decimales). */
export function esTasaValida(texto: string): boolean {
  const limpio = texto.trim().replace(',', '.');
  return limpio === '' || (/^\d{1,4}(\.\d{1,2})?$/.test(limpio) && Number(limpio) <= 1000);
}

/** Puntos básicos → porcentaje para mostrar: 1250 → "12.5 %". */
export function textoTasa(bp: number | null): string {
  if (!bp) return 'Sin intereses';
  return `${(bp / 100).toLocaleString('es-US')} % anual`;
}
