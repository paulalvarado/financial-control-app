/**
 * Proveedores globales de la app: datos del servidor (TanStack Query) y animaciones (Motion).
 */
import { QueryClientProvider } from '@tanstack/react-query';
import { LazyMotion, MotionConfig } from 'motion/react';
import { type ReactNode, useState } from 'react';
import { crearQueryClient } from '@/lib/query-client';

/** Carga diferida de las funcionalidades de Motion (ver lib/motion-features.ts). */
const cargarFuncionesMotion = () => import('@/lib/motion-features').then((modulo) => modulo.default);

/**
 * Envuelve la app con los proveedores.
 *
 * - `MotionConfig reducedMotion="user"`: si el sistema pide reducir movimiento, Motion quita
 *   desplazamientos y deja solo fundidos.
 * - `LazyMotion strict`: obliga a usar componentes `m.*` (más livianos que `motion.*`).
 */
export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(crearQueryClient);

  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <LazyMotion features={cargarFuncionesMotion} strict>
          {children}
        </LazyMotion>
      </MotionConfig>
    </QueryClientProvider>
  );
}
