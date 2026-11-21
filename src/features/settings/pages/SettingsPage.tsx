/**
 * Ajustes (`/ajustes`): instalación de la app, notificaciones push en este dispositivo, dispositivos registrados, tipos
 * de aviso, recordatorio de cuotas, horario de silencio y accesos a categorías y Gmail.
 */
import {
  BellRing,
  ChevronLeft,
  ChevronRight,
  DatabaseBackup,
  Download,
  Mail,
  Share,
  Smartphone,
  Tags,
  Trash2,
} from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { InstallCard } from '@/components/shared/InstallCard';
import { Button } from '@/components/ui/Button';
import { Card, SectionTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Switch } from '@/components/ui/Switch';
import { avisar } from '@/components/ui/Toaster';
import { descargarArchivo, useCrearRespaldo, useRespaldos } from '@/features/reports/api';
import { cn } from '@/lib/cn';
import { fechaCompacta, haceCuanto } from '@/lib/dates';
import { firebaseConfigurado, soportaPush } from '@/lib/firebase';
import { esIos, esPwaInstalada } from '@/lib/pwa-install';
import {
  type Ajustes,
  useActivarPush,
  useAjustes,
  useDispositivos,
  useEstadoPush,
  useGuardarAjustes,
  useProbarPush,
  useRevocarDispositivo,
} from '../api';

/** Tipos de aviso configurables, con su descripción. */
const TIPOS_AVISO: { clave: string; titulo: string; descripcion: string }[] = [
  { clave: 'debt_due', titulo: 'Cuotas por vencer', descripcion: 'Antes del vencimiento de cada deuda' },
  { clave: 'recurring_due', titulo: 'Pagos recurrentes', descripcion: 'El día anterior y el mismo día' },
  { clave: 'recurring_created', titulo: 'Registros automáticos', descripcion: 'Cuando se registra un recurrente' },
  { clave: 'budget_threshold', titulo: 'Presupuestos', descripcion: 'Al llegar al 80 % y al 100 %' },
  { clave: 'monthly_summary', titulo: 'Resumen mensual', descripcion: 'El día 1 de cada mes' },
  { clave: 'detected_expense', titulo: 'Gastos de Gmail', descripcion: 'Para aprobar gastos detectados' },
];

/** Opciones de días de anticipación para cuotas. */
const DIAS_RECORDATORIO = [0, 1, 2, 3, 5, 7];

/**
 * Página de ajustes.
 */
export function SettingsPage() {
  const ajustes = useAjustes();
  const guardar = useGuardarAjustes();

  /** Guarda un cambio parcial y avisa si falla. */
  const cambiar = (cambios: Partial<Omit<Ajustes, 'baseCurrency'>>) =>
    guardar.mutate(cambios, { onError: () => avisar({ tipo: 'error', mensaje: 'No se pudo guardar el ajuste' }) });

  const a = ajustes.data;

  return (
    <>
      <Link to="/mas" className="-ml-1 mb-3 inline-flex items-center gap-1 text-apagado text-sm">
        <ChevronLeft className="size-4" aria-hidden="true" /> Más
      </Link>
      <PageHeader titulo="Ajustes" />

      <div className="flex flex-col gap-8">
        <InstallCard incluirManual />
        <SeccionPush />

        {a && (
          <>
            <section className="flex flex-col gap-3">
              <SectionTitle>Tipos de aviso</SectionTitle>
              <Card className="flex flex-col divide-y divide-borde p-0">
                {TIPOS_AVISO.map((t) => (
                  <Fila key={t.clave} titulo={t.titulo} descripcion={t.descripcion}>
                    <Switch
                      etiqueta={t.titulo}
                      activo={a.notificationTypes[t.clave] !== false}
                      onCambiar={(v) => cambiar({ notificationTypes: { [t.clave]: v } })}
                    />
                  </Fila>
                ))}
              </Card>
            </section>

            <section className="flex flex-col gap-3">
              <SectionTitle>Recordar cuotas</SectionTitle>
              <p className="-mt-1 text-apagado text-sm">Días antes del vencimiento en que te avisamos.</p>
              <div className="flex flex-wrap gap-2">
                {DIAS_RECORDATORIO.map((dia) => {
                  const activo = a.debtReminderDays.includes(dia);
                  return (
                    <button
                      key={dia}
                      type="button"
                      aria-pressed={activo}
                      onClick={() =>
                        cambiar({
                          debtReminderDays: activo
                            ? a.debtReminderDays.filter((d) => d !== dia)
                            : [...a.debtReminderDays, dia],
                        })
                      }
                      className={cn(
                        'h-10 rounded-full border px-4 font-medium text-sm transition-colors',
                        activo ? 'border-acento bg-acento/15 text-acento' : 'border-borde-fuerte text-texto-suave',
                      )}
                    >
                      {dia === 0 ? 'El mismo día' : dia === 1 ? '1 día antes' : `${dia} días antes`}
                    </button>
                  );
                })}
              </div>
            </section>

            <HorarioSilencio ajustes={a} onCambiar={cambiar} />
          </>
        )}

        <SeccionRespaldos />

        <section className="flex flex-col gap-3">
          <SectionTitle>Datos</SectionTitle>
          <Card className="flex flex-col divide-y divide-borde p-0">
            <EnlaceAjuste a="/ajustes/categorias" icono={<Tags className="size-5" />} titulo="Categorías" />
            <EnlaceAjuste
              a="/ajustes/gmail"
              icono={<Mail className="size-5" />}
              titulo="Gmail"
              descripcion="Detectar gastos en tus correos"
            />
          </Card>
        </section>
      </div>
    </>
  );
}

/** Fila de ajuste con título, descripción y control a la derecha. */
function Fila({ titulo, descripcion, children }: { titulo: string; descripcion?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3">
      <div>
        <p className="font-medium text-sm">{titulo}</p>
        {descripcion && <p className="text-apagado text-xs">{descripcion}</p>}
      </div>
      {children}
    </div>
  );
}

/** Enlace a una sub-página de ajustes. */
function EnlaceAjuste({
  a,
  icono,
  titulo,
  descripcion,
}: {
  a: string;
  icono: ReactNode;
  titulo: string;
  descripcion?: string;
}) {
  return (
    <Link to={a} className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-superficie-2">
      <span className="text-apagado">{icono}</span>
      <span className="flex-1">
        <span className="block font-medium text-sm">{titulo}</span>
        {descripcion && <span className="block text-apagado text-xs">{descripcion}</span>}
      </span>
      <ChevronRight className="size-4 text-apagado/60" aria-hidden="true" />
    </Link>
  );
}

/**
 * Activación de notificaciones en este dispositivo, prueba de envío y lista de dispositivos.
 */
function SeccionPush() {
  const estado = useEstadoPush();
  const dispositivos = useDispositivos();
  const activar = useActivarPush();
  const probar = useProbarPush();
  const revocar = useRevocarDispositivo();
  const [soportado, setSoportado] = useState<boolean | null>(null);
  const permiso = typeof Notification !== 'undefined' ? Notification.permission : 'denied';
  const iosSinInstalar = esIos() && !esPwaInstalada();

  useEffect(() => {
    soportaPush()
      .then(setSoportado)
      .catch(() => setSoportado(false));
  }, []);

  const apiLista = estado.data?.configured === true;

  return (
    <section className="flex flex-col gap-3">
      <SectionTitle>Notificaciones push</SectionTitle>
      <Card className="flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-acento/15 text-acento">
            <BellRing className="size-5" aria-hidden="true" />
          </span>
          <div className="text-sm">
            <p className="font-medium">Avisos en este dispositivo</p>
            <p className="text-apagado">
              {!firebaseConfigurado || !apiLista
                ? 'Falta completar la configuración de Firebase (clave VAPID y cuenta de servicio).'
                : iosSinInstalar
                  ? 'En iPhone primero instala la app en la pantalla de inicio.'
                  : soportado === false
                    ? 'Este navegador no admite notificaciones push.'
                    : permiso === 'granted'
                      ? 'Permiso concedido.'
                      : permiso === 'denied'
                        ? 'Bloqueadas: habilítalas en los ajustes del navegador para este sitio.'
                        : 'Actívalas para recibir recordatorios de pagos y alertas.'}
            </p>
          </div>
        </div>

        {iosSinInstalar && (
          <p className="flex items-center gap-2 rounded-xl bg-superficie-2 px-3 py-2 text-sm text-texto-suave">
            <Share className="size-4 shrink-0" aria-hidden="true" /> En Safari: Compartir → "Agregar a inicio", y abre
            la app desde ese ícono.
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <Button
            disabled={
              !firebaseConfigurado || !apiLista || iosSinInstalar || soportado === false || permiso === 'denied'
            }
            cargando={activar.isPending}
            onClick={() =>
              activar.mutate(undefined, {
                onSuccess: () => avisar({ mensaje: 'Notificaciones activadas en este dispositivo' }),
                onError: (e) => avisar({ tipo: 'error', mensaje: e.message }),
              })
            }
          >
            {permiso === 'granted' ? 'Volver a registrar' : 'Activar en este dispositivo'}
          </Button>
          <Button
            variante="secundario"
            disabled={!apiLista}
            cargando={probar.isPending}
            onClick={() =>
              probar.mutate(undefined, { onSuccess: () => avisar({ mensaje: 'Notificación de prueba enviada' }) })
            }
          >
            Enviar prueba
          </Button>
        </div>

        {(dispositivos.data ?? []).length > 0 && (
          <ul className="flex flex-col divide-y divide-borde border-borde border-t">
            {dispositivos.data?.map((d) => (
              <li
                key={d.id}
                className="flex items-center gap-3 pt-3 [&:not(:first-child)]:pb-0 [&:not(:last-child)]:pb-3"
              >
                <Smartphone className={cn('size-5', d.active ? 'text-acento' : 'text-apagado')} aria-hidden="true" />
                <div className="flex-1 text-sm">
                  <p className="font-medium">{d.label}</p>
                  <p className="text-apagado text-xs">
                    {d.active ? `Activo · ${haceCuanto(d.lastSeenAt)}` : 'Inactivo (token vencido)'}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Quitar ${d.label}`}
                  onClick={() => revocar.mutate(d.id)}
                  className="flex size-9 items-center justify-center rounded-lg text-apagado hover:text-peligro-suave"
                >
                  <Trash2 className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  );
}

/**
 * Horario de silencio: en esa franja los avisos se guardan pero no suenan en el teléfono.
 */
function HorarioSilencio({
  ajustes,
  onCambiar,
}: {
  ajustes: Ajustes;
  onCambiar: (cambios: Partial<Omit<Ajustes, 'baseCurrency'>>) => void;
}) {
  const q = ajustes.quietHours;
  return (
    <section className="flex flex-col gap-3">
      <SectionTitle>Horario de silencio</SectionTitle>
      <Card className="flex flex-col gap-4">
        <Fila titulo="No enviar push en este horario" descripcion="Los avisos quedan en el centro de notificaciones">
          <Switch
            etiqueta="Horario de silencio"
            activo={q.enabled}
            onCambiar={(v) => onCambiar({ quietHours: { ...q, enabled: v } })}
          />
        </Fila>
        {q.enabled && (
          <div className="grid grid-cols-2 gap-3 px-4 pb-1">
            <Input
              etiqueta="Desde"
              type="time"
              defaultValue={q.start}
              onBlur={(e) =>
                e.target.value &&
                e.target.value !== q.start &&
                onCambiar({ quietHours: { ...q, start: e.target.value } })
              }
            />
            <Input
              etiqueta="Hasta"
              type="time"
              defaultValue={q.end}
              onBlur={(e) =>
                e.target.value && e.target.value !== q.end && onCambiar({ quietHours: { ...q, end: e.target.value } })
              }
            />
          </div>
        )}
      </Card>
    </section>
  );
}

/**
 * Respaldos de la base de datos: se crean solos cada noche; aquí se puede crear uno al momento y
 * descargarlos para guardar una copia fuera del servidor.
 */
function SeccionRespaldos() {
  const respaldos = useRespaldos();
  const crear = useCrearRespaldo();

  return (
    <section className="flex flex-col gap-3">
      <SectionTitle>Respaldos</SectionTitle>
      <Card className="flex flex-col gap-3">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-superficie-2 text-texto-suave">
            <DatabaseBackup className="size-5" aria-hidden="true" />
          </span>
          <p className="text-apagado text-sm">
            Copia automática de la base cada noche (se guardan 30 días). Descarga una de vez en cuando para tener una
            copia fuera del servidor.
          </p>
        </div>
        <Button
          variante="secundario"
          cargando={crear.isPending}
          onClick={() =>
            crear.mutate(undefined, {
              onSuccess: () => avisar({ mensaje: 'Respaldo creado' }),
              onError: () => avisar({ tipo: 'error', mensaje: 'No se pudo crear el respaldo' }),
            })
          }
        >
          Respaldar ahora
        </Button>
        {(respaldos.data ?? []).slice(0, 5).map((r) => (
          <div key={r.name} className="flex items-center gap-3 border-borde border-t pt-3 text-sm">
            <span className="flex-1">
              <span className="block font-medium">{fechaCompacta(r.date)}</span>
              <span className="block text-apagado text-xs">{(r.sizeBytes / 1024).toFixed(0)} KB</span>
            </span>
            <button
              type="button"
              aria-label={`Descargar respaldo del ${fechaCompacta(r.date)}`}
              onClick={() =>
                descargarArchivo(`/backups/${r.name}`, r.name).catch(() =>
                  avisar({ tipo: 'error', mensaje: 'No se pudo descargar' }),
                )
              }
              className="flex size-9 items-center justify-center rounded-lg text-texto-suave hover:text-acento"
            >
              <Download className="size-4" />
            </button>
          </div>
        ))}
      </Card>
    </section>
  );
}
