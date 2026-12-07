/**
 * Menú "Más": instalación de la app (si corresponde), accesos a las secciones secundarias y
 * cierre de sesión.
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
  Sunrise,
  Tags,
  Target,
  Wallet,
} from 'lucide-react';
import { m } from 'motion/react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { variantesElemento, variantesEscalonadas } from '@/components/motion/variants';
import { InstallCard } from '@/components/shared/InstallCard';
import { Button } from '@/components/ui/Button';
import { useCerrarSesion } from '@/features/auth/api';

interface OpcionMenu {
  etiqueta: string;
  descripcion: string;
  icono: LucideIcon;
  /** Ruta de la sección; sin ruta = aún no disponible. */
  ruta?: string;
  /** Fase del roadmap en la que se habilita (docs/10-roadmap.md). */
  fase: number;
}

/** Secciones secundarias. Se irán habilitando según el roadmap. */
const OPCIONES: OpcionMenu[] = [
  { etiqueta: 'Cuentas', descripcion: 'Efectivo, bancos y tarjetas', icono: Wallet, ruta: '/cuentas', fase: 2 },
  {
    etiqueta: 'Deseos',
    descripcion: 'Lo que quieres comprar: ahorro o cuotas',
    icono: Target,
    ruta: '/deseos',
    fase: 6,
  },
  { etiqueta: 'Categorías', descripcion: 'De gastos e ingresos', icono: Tags, ruta: '/ajustes/categorias', fase: 2 },
  {
    etiqueta: 'Presupuestos',
    descripcion: 'Límites mensuales por categoría',
    icono: PiggyBank,
    ruta: '/presupuestos',
    fase: 3,
  },
  {
    etiqueta: 'Recurrentes',
    descripcion: 'Salario, suscripciones y servicios',
    icono: Repeat,
    ruta: '/recurrentes',
    fase: 3,
  },
  {
    etiqueta: 'Fondos iniciales',
    descripcion: 'Ingresos de fin de mes para el mes siguiente',
    icono: Sunrise,
    ruta: '/fondos-iniciales',
    fase: 3,
  },
  { etiqueta: 'Reportes', descripcion: 'Gráficas y exportación', icono: BarChart3, ruta: '/reportes', fase: 4 },
  {
    etiqueta: 'Por aprobar',
    descripcion: 'Gastos detectados en Gmail',
    icono: MailCheck,
    ruta: '/por-aprobar',
    fase: 5,
  },
  {
    etiqueta: 'Ajustes',
    descripcion: 'Notificaciones, dispositivos y Gmail',
    icono: Settings,
    ruta: '/ajustes',
    fase: 3,
  },
];

/**
 * Página "Más" con la lista de secciones y los botones de cierre de sesión.
 */
export function MorePage() {
  const cerrarSesion = useCerrarSesion();

  return (
    <>
      <PageHeader titulo="Más" />
      <div className="mb-4 empty:hidden">
        <InstallCard />
      </div>
      <m.ul
        variants={variantesEscalonadas}
        initial="inicial"
        animate="visible"
        className="flex flex-col overflow-hidden rounded-[20px] border border-borde bg-superficie"
      >
        {OPCIONES.map((opcion) => (
          <m.li key={opcion.etiqueta} variants={variantesElemento} className="border-borde not-last:border-b">
            <FilaMenu opcion={opcion} />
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

/**
 * Fila del menú: enlace si la sección ya existe; si no, informativa con la fase en que llega.
 */
function FilaMenu({ opcion }: { opcion: OpcionMenu }) {
  const contenido = (
    <>
      <span className="flex size-10 items-center justify-center rounded-xl bg-superficie-2 text-apagado">
        <opcion.icono className="size-5" aria-hidden="true" />
      </span>
      <span className="flex-1">
        <span className="block font-medium text-[15px]">{opcion.etiqueta}</span>
        <span className="block text-apagado text-xs">{opcion.descripcion}</span>
      </span>
      {!opcion.ruta && (
        <span className="rounded-full bg-superficie-2 px-2 py-0.5 font-medium text-[11px] text-texto-suave">
          Fase {opcion.fase}
        </span>
      )}
      <ChevronRight className="size-4 text-apagado/60" aria-hidden="true" />
    </>
  );

  if (!opcion.ruta) {
    return (
      <div className="flex items-center gap-3 px-4 py-3.5 opacity-60" aria-disabled="true">
        {contenido}
      </div>
    );
  }
  return (
    <Link to={opcion.ruta} className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-superficie-2">
      {contenido}
    </Link>
  );
}
