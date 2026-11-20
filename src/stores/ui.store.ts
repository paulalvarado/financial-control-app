/**
 * Estado global de la interfaz (no del servidor) con Zustand.
 * Los datos del servidor viven en TanStack Query; aquí solo va lo que es puramente visual.
 */
import { create } from 'zustand';

/** Tipos de movimiento que se pueden registrar desde el alta rápida. */
export type TipoMovimiento = 'expense' | 'income' | 'transfer';

interface EstadoUi {
  /** Si la hoja de alta rápida (botón +) está abierta. */
  altaRapidaAbierta: boolean;
  /** Tipo preseleccionado al abrir el alta rápida. */
  tipoAltaRapida: TipoMovimiento;
  /** Abre el alta rápida, opcionalmente con un tipo preseleccionado. */
  abrirAltaRapida: (tipo?: TipoMovimiento) => void;
  /** Cierra el alta rápida. */
  cerrarAltaRapida: () => void;
}

export const useUiStore = create<EstadoUi>((set) => ({
  altaRapidaAbierta: false,
  tipoAltaRapida: 'expense',
  abrirAltaRapida: (tipo = 'expense') => set({ altaRapidaAbierta: true, tipoAltaRapida: tipo }),
  cerrarAltaRapida: () => set({ altaRapidaAbierta: false }),
}));
