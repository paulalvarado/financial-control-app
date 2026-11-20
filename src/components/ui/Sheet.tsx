/**
 * Hoja inferior (bottom sheet) arrastrable. Patrón principal para formularios rápidos en móvil.
 *
 * - Entra con spring desde abajo y se cierra arrastrando hacia abajo, tocando el fondo o con Esc.
 * - Es un diálogo modal accesible: role="dialog", aria-modal y foco inicial en la hoja.
 * - Bloquea el scroll del body mientras está abierta.
 */
import { AnimatePresence, m, type PanInfo } from 'motion/react';
import { type ReactNode, useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/cn';
import { resorte } from '../motion/variants';

/** Distancia (px) o velocidad (px/s) de arrastre a partir de la cual la hoja se cierra. */
const UMBRAL_DISTANCIA = 120;
const UMBRAL_VELOCIDAD = 500;

interface SheetProps {
  abierto: boolean;
  onCerrar: () => void;
  /** Título visible de la hoja (también nombra el diálogo para lectores de pantalla). */
  titulo: string;
  children: ReactNode;
  className?: string;
}

/**
 * Hoja inferior modal. Se renderiza en un portal sobre `document.body`.
 */
export function Sheet({ abierto, onCerrar, titulo, children, className }: SheetProps) {
  const idTitulo = useId();
  const refHoja = useRef<HTMLDivElement>(null);

  // Esc para cerrar, bloqueo de scroll y foco inicial mientras está abierta.
  useEffect(() => {
    if (!abierto) return;
    const alPresionar = (evento: KeyboardEvent) => evento.key === 'Escape' && onCerrar();
    const overflowPrevio = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', alPresionar);
    refHoja.current?.focus();
    return () => {
      document.body.style.overflow = overflowPrevio;
      document.removeEventListener('keydown', alPresionar);
    };
  }, [abierto, onCerrar]);

  /** Cierra si el arrastre hacia abajo fue suficientemente largo o rápido. */
  const alSoltar = (_: unknown, info: PanInfo) => {
    if (info.offset.y > UMBRAL_DISTANCIA || info.velocity.y > UMBRAL_VELOCIDAD) onCerrar();
  };

  return createPortal(
    <AnimatePresence>
      {abierto && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <m.button
            type="button"
            aria-label="Cerrar"
            tabIndex={-1}
            className="absolute inset-0 cursor-default bg-black/60 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onCerrar}
          />
          <m.div
            ref={refHoja}
            role="dialog"
            aria-modal="true"
            aria-labelledby={idTitulo}
            tabIndex={-1}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={alSoltar}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={resorte.hoja}
            className={cn(
              'pb-seguro relative w-full max-w-lg rounded-t-[28px] border border-borde-fuerte border-b-0 bg-superficie px-5 pt-3 outline-none',
              className,
            )}
          >
            <div aria-hidden="true" className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-borde-fuerte" />
            <h2 id={idTitulo} className="mb-4 font-display font-semibold text-lg">
              {titulo}
            </h2>
            {children}
          </m.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
