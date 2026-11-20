/**
 * Estructura de las pantallas autenticadas: contenido animado + barra inferior + alta rápida.
 */
import { QuickAddSheet } from '@/features/transactions/components/QuickAddSheet';
import { AnimatedOutlet } from './AnimatedOutlet';
import { BottomNav } from './BottomNav';

/**
 * Contenedor móvil centrado (máx. 512 px). El padding inferior deja espacio a la barra flotante.
 */
export function AppShell() {
  return (
    <div className="relative mx-auto min-h-dvh w-full max-w-lg overflow-x-clip">
      <main className="px-5 pt-7 pb-32">
        <AnimatedOutlet />
      </main>
      <BottomNav />
      <QuickAddSheet />
    </div>
  );
}
