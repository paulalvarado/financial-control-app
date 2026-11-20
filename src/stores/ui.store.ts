/**
 * Estado global de la interfaz (no del servidor) con Zustand.
 * Los datos del servidor viven en TanStack Query; aquí solo va lo que es puramente visual o
 * preferencias locales del dispositivo.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Movimiento, TipoMovimiento } from '@/features/transactions/api';

export type { TipoMovimiento };

interface EstadoUi {
  /** Si la hoja de alta/edición de movimientos está abierta. */
  altaRapidaAbierta: boolean;
  /** Tipo preseleccionado al abrir el alta rápida. */
  tipoAltaRapida: TipoMovimiento;
  /** Movimiento que se está editando (null = alta nueva). */
  movimientoEnEdicion: Movimiento | null;
  /** Última cuenta usada; se recuerda en este dispositivo para el siguiente registro. */
  ultimaCuentaId: number | null;

  /** Abre el alta rápida, opcionalmente con un tipo preseleccionado. */
  abrirAltaRapida: (tipo?: TipoMovimiento) => void;
  /** Abre la hoja para editar un movimiento existente. */
  editarMovimiento: (movimiento: Movimiento) => void;
  /** Cierra la hoja. */
  cerrarAltaRapida: () => void;
  /** Guarda la última cuenta usada. */
  recordarCuenta: (id: number) => void;
}

export const useUiStore = create<EstadoUi>()(
  persist(
    (set) => ({
      altaRapidaAbierta: false,
      tipoAltaRapida: 'expense',
      movimientoEnEdicion: null,
      ultimaCuentaId: null,
      abrirAltaRapida: (tipo = 'expense') =>
        set({ altaRapidaAbierta: true, tipoAltaRapida: tipo, movimientoEnEdicion: null }),
      editarMovimiento: (movimiento) =>
        set({ altaRapidaAbierta: true, tipoAltaRapida: movimiento.type, movimientoEnEdicion: movimiento }),
      cerrarAltaRapida: () => set({ altaRapidaAbierta: false }),
      recordarCuenta: (id) => set({ ultimaCuentaId: id }),
    }),
    {
      name: 'fc-ui',
      // Solo se persiste la preferencia; el estado de la hoja no debe sobrevivir a una recarga.
      partialize: (estado) => ({ ultimaCuentaId: estado.ultimaCuentaId }),
    },
  ),
);
