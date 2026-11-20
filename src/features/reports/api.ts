/**
 * Tipos y hooks de reportes (`/reports`) y respaldos (`/backups`), más la descarga de archivos
 * protegidos por la cookie de sesión (CSV y respaldos).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { claves } from '@/lib/query-keys';

export interface MesResumen {
  month: string;
  incomeCents: number;
  expenseCents: number;
  balanceCents: number;
}

export interface CategoriaReporte {
  categoryId: number;
  name: string;
  icon: string | null;
  color: string | null;
  totalCents: number;
  count: number;
  percent: number;
}

export interface Respaldo {
  name: string;
  date: string;
  sizeBytes: number;
  createdAt: string;
}

/** Ingresos y gastos de los últimos meses. */
export function useResumenMensual(meses = 6) {
  return useQuery({
    queryKey: [...claves.reportes, 'mensual', meses],
    queryFn: () => api.get<MesResumen[]>(`/reports/monthly?months=${meses}`),
  });
}

/** Gasto (o ingreso) por categoría en un rango. */
export function usePorCategoria(desde: string, hasta: string, tipo: 'expense' | 'income' = 'expense') {
  return useQuery({
    queryKey: [...claves.reportes, 'categorias', desde, hasta, tipo],
    queryFn: () =>
      api.get<{ totalCents: number; items: CategoriaReporte[] }>(
        `/reports/by-category?from=${desde}&to=${hasta}&kind=${tipo}`,
      ),
  });
}

/** Deuda pendiente al cierre de cada mes. */
export function useEvolucionDeuda(meses = 12) {
  return useQuery({
    queryKey: [...claves.reportes, 'deuda', meses],
    queryFn: () => api.get<{ month: string; iOweCents: number }[]>(`/reports/debt-evolution?months=${meses}`),
  });
}

/** Respaldos disponibles en el servidor. */
export function useRespaldos() {
  return useQuery({ queryKey: ['backups'], queryFn: () => api.get<Respaldo[]>('/backups') });
}

/** Crea el respaldo de hoy. */
export function useCrearRespaldo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<{ name: string; sizeBytes: number }>('/backups'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['backups'] }),
  });
}

/**
 * Descarga un archivo de la API (con la cookie de sesión) y lo guarda en el dispositivo.
 *
 * @param ruta Ruta relativa a /api/v1, p. ej. `/reports/export.csv?from=…&to=…`.
 * @param nombre Nombre del archivo a guardar.
 */
export async function descargarArchivo(ruta: string, nombre: string) {
  const respuesta = await fetch(`${import.meta.env.VITE_API_URL ?? ''}/api/v1${ruta}`, { credentials: 'include' });
  if (!respuesta.ok) throw new Error('No se pudo descargar el archivo');
  const url = URL.createObjectURL(await respuesta.blob());
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
