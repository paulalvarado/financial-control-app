/**
 * Utilidades de fechas para mostrar en la interfaz. Las fechas contables viajan como
 * `YYYY-MM-DD`; los cortes de mes oficiales los calcula la API con APP_TIMEZONE.
 */
import { LOCALE } from './money';

/**
 * Fecha de hoy en formato contable `YYYY-MM-DD` según la hora local del dispositivo.
 */
export function hoyIso(ahora = new Date()): string {
  const y = ahora.getFullYear();
  const m = String(ahora.getMonth() + 1).padStart(2, '0');
  const d = String(ahora.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Pone en mayúscula solo la primera letra: "vie 20 de nov" → "Vie 20 de nov". */
function primeraMayuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/**
 * Fecha corta para encabezados: "Vie 20 de nov".
 */
export function fechaCorta(fecha = new Date()): string {
  const texto = new Intl.DateTimeFormat(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' })
    .format(fecha)
    .replace(/\./g, '')
    .replace(',', '');
  return primeraMayuscula(texto);
}

/**
 * Nombre del mes con mayúscula inicial: "Noviembre".
 */
export function nombreMes(fecha = new Date()): string {
  return primeraMayuscula(new Intl.DateTimeFormat(LOCALE, { month: 'long' }).format(fecha));
}

/**
 * Saludo según la hora del día: "Buenos días" (5–11), "Buenas tardes" (12–18), "Buenas noches".
 */
export function saludo(ahora = new Date()): string {
  const hora = ahora.getHours();
  if (hora >= 5 && hora < 12) return 'Buenos días';
  if (hora >= 12 && hora < 19) return 'Buenas tardes';
  return 'Buenas noches';
}
