/**
 * Pruebas del mes contable de los ingresos (fondos iniciales) en la interfaz.
 */
import { describe, expect, it } from 'vitest';
import { enUltimosDias, mesDeFecha, mesSiguiente, pasaAlMesSiguiente, sumarMesesAMes } from './budget-month';

describe('meses', () => {
  it('avanza y retrocede meses cruzando el año', () => {
    expect(mesDeFecha('2026-11-30')).toBe('2026-11');
    expect(mesSiguiente('2026-12')).toBe('2027-01');
    expect(sumarMesesAMes('2027-01', -1)).toBe('2026-12');
  });
});

describe('fondos iniciales', () => {
  it('reconoce los últimos días del mes, también en febrero', () => {
    expect(enUltimosDias('2026-11-30', 1)).toBe(true);
    expect(enUltimosDias('2026-11-26', 5)).toBe(true);
    expect(enUltimosDias('2026-11-25', 5)).toBe(false);
    expect(enUltimosDias('2026-02-24', 5)).toBe(true);
  });

  it('sugiere pasar al mes siguiente solo con el ajuste activado', () => {
    expect(pasaAlMesSiguiente('2026-11-30', 5)).toBe(true);
    expect(pasaAlMesSiguiente('2026-11-15', 5)).toBe(false);
    expect(pasaAlMesSiguiente('2026-11-30', null)).toBe(false);
  });
});
