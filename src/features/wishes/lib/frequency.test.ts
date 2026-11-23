/**
 * Pruebas de los textos de frecuencias y plazos de los deseos.
 */
import { describe, expect, it } from 'vitest';
import { esTasaValida, periodos, plazo, porcentajeABp, textoMeses, textoTasa } from './frequency';

describe('plazos de deseos', () => {
  it('nombra los periodos en singular y plural', () => {
    expect(periodos(1, 'semimonthly')).toBe('1 quincena');
    expect(periodos(3, 'semimonthly')).toBe('3 quincenas');
    // 24 quincenas al año: 6 quincenas son 3 meses.
    expect(plazo(6, 'semimonthly')).toBe('6 quincenas (≈ 3 meses)');
    expect(periodos(1, 'monthly')).toBe('1 mes');
    expect(periodos(1200, 'daily')).toBe('1,200 días');
  });

  it('escribe meses y años', () => {
    expect(textoMeses(1)).toBe('1 mes');
    expect(textoMeses(11)).toBe('11 meses');
    expect(textoMeses(12)).toBe('1 año');
    expect(textoMeses(14)).toBe('1 año y 2 meses');
    expect(textoMeses(25)).toBe('2 años y 1 mes');
  });

  it('agrega el equivalente en meses cuando ayuda', () => {
    expect(plazo(3, 'weekly')).toBe('3 semanas');
    expect(plazo(10, 'weekly')).toBe('10 semanas (≈ 2 meses)');
    expect(plazo(6, 'monthly')).toBe('6 meses');
    expect(plazo(18, 'monthly')).toBe('18 meses (1 año y 6 meses)');
    expect(plazo(90, 'daily')).toBe('90 días (≈ 3 meses)');
  });
});

describe('tasas', () => {
  it('convierte porcentaje a puntos básicos y valida', () => {
    expect(porcentajeABp('12.5')).toBe(1250);
    expect(porcentajeABp('0')).toBe(0);
    expect(porcentajeABp(' ')).toBeNull();
    expect(esTasaValida('24')).toBe(true);
    expect(esTasaValida('12,75')).toBe(true);
    expect(esTasaValida('abc')).toBe(false);
    expect(esTasaValida('5000')).toBe(false);
    expect(textoTasa(null)).toBe('Sin intereses');
    expect(textoTasa(2400)).toBe('24 % anual');
  });
});
