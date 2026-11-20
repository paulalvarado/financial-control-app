/**
 * Menú "Más": accesos a las secciones secundarias y cierre de sesión.
 */
import {
  BarChart3,
  ChevronRight,
  LogOut,
  type LucideIcon,
  MailCheck,
  MonitorSmartphone,
  PiggyBank,
  Repeat,
  Settings,
  Wallet,
} from 'lucide-react';
import { m } from 'motion/react';
import { PageHeader } from '@/components/layout/PageHeader';
import { variantesElemento, variantesEscalonadas } from '@/components/motion/variants';
import { Button } from '@/components/ui/Button';
import { useCerrarSesion } from '@/features/auth/api';

interface OpcionMenu {
  etiqueta: string;
  descripcion: string;
  icono: LucideIcon;
  /** Fase del roadmap en la que se habilita (docs/10-roadmap.md). */
  fase: number;
}

/** Secciones secundarias. Se irán habilitando según el roadmap. */
const OPCIONES: OpcionMenu[] = [
  { etiqueta: 'Cuentas', descripcion: 'Efectivo, bancos y tarjetas', icono: Wallet, fase: 2 },
  { etiqueta: 'Presupuestos', descripcion: 'Límites mensuales por categoría', icono: PiggyBank, fase: 3 },
  { etiqueta: 'Recurrentes', descripcion: 'Salario, suscripciones y servicios', icono: Repeat, fase: 3 },
  { etiqueta: 'Reportes', descripcion: 'Gráficas y exportación', icono: BarChart3, fase: 4 },
  { etiqueta: 'Por aprobar', descripcion: 'Gastos detectados en Gmail', icono: MailCheck, fase: 5 },
  { etiqueta: 'Ajustes', descripcion: 'Moneda, notificaciones y categorías', icono: Settings, fase: 2 },
];

/**
 * Página "Más" con la lista de secciones y los botones de cierre de sesión.
 */
export function MorePage() {
  const cerrarSesion = useCerrarSesion();

  return (
    <>
      <PageHeader titulo="Más" />
      <m.ul
        variants={variantesEscalonadas}
        initial="inicial"
        animate="visible"
        className="flex flex-col overflow-hidden rounded-[20px] border border-borde bg-superficie"
      >
        {OPCIONES.map((opcion) => (
          <m.li key={opcion.etiqueta} variants={variantesElemento} className="border-borde not-last:border-b">
            <div className="flex items-center gap-3 px-4 py-3.5" aria-disabled="true">
              <span className="flex size-10 items-center justify-center rounded-xl bg-superficie-2 text-apagado">
                <opcion.icono className="size-5" aria-hidden="true" />
              </span>
              <div className="flex-1">
                <p className="font-medium text-[15px]">{opcion.etiqueta}</p>
                <p className="text-apagado text-xs">{opcion.descripcion}</p>
              </div>
              <span className="rounded-full bg-superficie-2 px-2 py-0.5 font-medium text-[11px] text-texto-suave">
                Fase {opcion.fase}
              </span>
              <ChevronRight className="size-4 text-apagado/60" aria-hidden="true" />
            </div>
          </m.li>
        ))}
      </m.ul>

      <div className="mt-8 flex flex-col gap-3">
        <Button
          variante="secundario"
          tamano="lg"
          ancho
          icono={<LogOut className="size-5" aria-hidden="true" />}
          cargando={cerrarSesion.isPending && !cerrarSesion.variables?.todas}
          onClick={() => cerrarSesion.mutate({})}
        >
          Cerrar sesión
        </Button>
        <Button
          variante="peligro"
          tamano="lg"
          ancho
          icono={<MonitorSmartphone className="size-5" aria-hidden="true" />}
          cargando={cerrarSesion.isPending && cerrarSesion.variables?.todas}
          onClick={() => cerrarSesion.mutate({ todas: true })}
        >
          Cerrar sesión en todos los dispositivos
        </Button>
      </div>
    </>
  );
}
