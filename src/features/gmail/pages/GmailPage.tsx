/**
 * Gmail (`/ajustes/gmail`): conexión de solo lectura, sincronización manual y reglas por
 * remitente para detectar gastos (con probador sobre un correo pegado).
 */
import { ChevronLeft, Mail, Plus, RefreshCw, ShieldCheck, Unplug } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { Money } from '@/components/shared/Money';
import { ErrorState, ListSkeleton } from '@/components/shared/States';
import { Button } from '@/components/ui/Button';
import { Card, SectionTitle } from '@/components/ui/Card';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Sheet } from '@/components/ui/Sheet';
import { Switch } from '@/components/ui/Switch';
import { avisar } from '@/components/ui/Toaster';
import { useCuentas } from '@/features/accounts/api';
import { useCategorias } from '@/features/categories/api';
import { ApiError } from '@/lib/api-client';
import { haceCuanto } from '@/lib/dates';
import {
  iniciarConexionGmail,
  type ReglaCorreo,
  useDesconectarGmail,
  useEliminarRegla,
  useEstadoGmail,
  useGuardarRegla,
  useProbarRegla,
  useReglas,
  useSincronizarGmail,
} from '../api';

/** Expresión genérica para montos ("$12.50", "USD 1,234.56"); igual a la de la API. */
const REGEX_MONTO = String.raw`(?:US\$|USD|\$)\s?([\d.,]+\d)`;

/** Mensajes según el resultado que devuelve el callback de Google. */
const RESULTADOS: Record<string, { mensaje: string; tipo: 'exito' | 'error' }> = {
  conectado: { mensaje: 'Gmail conectado', tipo: 'exito' },
  cancelado: { mensaje: 'Conexión cancelada', tipo: 'error' },
  error: { mensaje: 'No se pudo conectar Gmail', tipo: 'error' },
};

/**
 * Página de configuración de Gmail.
 */
export function GmailPage() {
  const [parametros, setParametros] = useSearchParams();
  const estado = useEstadoGmail();
  const reglas = useReglas();
  const sincronizar = useSincronizarGmail();
  const desconectar = useDesconectarGmail();
  const [conectando, setConectando] = useState(false);
  const [confirmarDesconexion, setConfirmarDesconexion] = useState(false);
  const [editando, setEditando] = useState<ReglaCorreo | 'nueva' | null>(null);

  // Resultado del regreso desde Google (?gmail=conectado|cancelado|error).
  useEffect(() => {
    const resultado = parametros.get('gmail');
    if (!resultado) return;
    const r = RESULTADOS[resultado];
    if (r) avisar(r);
    setParametros({}, { replace: true });
  }, [parametros, setParametros]);

  const e = estado.data;

  return (
    <>
      <Link to="/ajustes" className="-ml-1 mb-3 inline-flex items-center gap-1 text-apagado text-sm">
        <ChevronLeft className="size-4" aria-hidden="true" /> Ajustes
      </Link>
      <PageHeader titulo="Gmail" subtitulo="Detectar gastos en tus correos" />

      {estado.isPending ? (
        <ListSkeleton filas={2} />
      ) : estado.isError ? (
        <ErrorState mensaje={estado.error.message} onReintentar={() => estado.refetch()} />
      ) : (
        <div className="flex flex-col gap-8">
          <Card className="flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-acento/15 text-acento">
                <Mail className="size-5" aria-hidden="true" />
              </span>
              <div className="text-sm">
                {!e?.configured ? (
                  <>
                    <p className="font-medium">Falta configurar Google</p>
                    <p className="text-apagado">
                      La API necesita GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET (credenciales OAuth de Google Cloud).
                    </p>
                  </>
                ) : e.connected ? (
                  <>
                    <p className="font-medium">{e.email}</p>
                    <p className="text-apagado">
                      {e.lastSyncAt ? `Última revisión ${haceCuanto(e.lastSyncAt)}` : 'Aún no se ha revisado'} · cada 15
                      min
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-medium">Sin conectar</p>
                    <p className="text-apagado">
                      Conecta tu Gmail para que te preguntemos por los gastos que detectemos.
                    </p>
                  </>
                )}
              </div>
            </div>
            <p className="flex items-center gap-2 rounded-xl bg-superficie-2 px-3 py-2 text-texto-suave text-xs">
              <ShieldCheck className="size-4 shrink-0 text-acento" aria-hidden="true" />
              Solo lectura: no puede enviar, borrar ni modificar correos. Nada se registra sin tu aprobación.
            </p>
            {e?.configured &&
              (e.connected ? (
                <div className="flex flex-wrap gap-2">
                  <Button
                    icono={<RefreshCw className="size-4" />}
                    cargando={sincronizar.isPending}
                    onClick={() =>
                      sincronizar.mutate(undefined, {
                        onSuccess: (r) =>
                          avisar({
                            mensaje: r.detected ? `${r.detected} gastos nuevos por aprobar` : 'Sin gastos nuevos',
                          }),
                        onError: (err) => avisar({ tipo: 'error', mensaje: err.message }),
                      })
                    }
                  >
                    Revisar ahora
                  </Button>
                  <Button
                    variante="peligro"
                    icono={<Unplug className="size-4" />}
                    onClick={() => setConfirmarDesconexion(true)}
                  >
                    Desconectar
                  </Button>
                </div>
              ) : (
                <Button
                  cargando={conectando}
                  onClick={() => {
                    setConectando(true);
                    iniciarConexionGmail().catch((err) => {
                      setConectando(false);
                      avisar({ tipo: 'error', mensaje: err instanceof ApiError ? err.message : 'No se pudo iniciar' });
                    });
                  }}
                >
                  Conectar Gmail
                </Button>
              ))}
          </Card>

          <section className="flex flex-col gap-3">
            <SectionTitle
              accion={
                <Button variante="fantasma" icono={<Plus className="size-4" />} onClick={() => setEditando('nueva')}>
                  Nueva
                </Button>
              }
            >
              Reglas por remitente
            </SectionTitle>
            <p className="-mt-1 text-apagado text-sm">
              Cada banco o servicio escribe distinto: una regla dice de quién es el correo y cómo leer el monto.
            </p>
            {(reglas.data ?? []).length === 0 ? (
              <Card className="text-apagado text-sm">
                Agrega una regla por cada remitente (p. ej. las alertas de compra de tu banco).
              </Card>
            ) : (
              <Card className="flex flex-col divide-y divide-borde p-0">
                {reglas.data?.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setEditando(r)}
                    className="flex items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-superficie-2"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-sm">{r.name}</span>
                      <span className="block truncate text-apagado text-xs">
                        {r.fromPattern}
                        {r.categoryName ? ` · ${r.categoryName}` : ''}
                        {!r.active ? ' · Pausada' : ''}
                      </span>
                    </span>
                  </button>
                ))}
              </Card>
            )}
          </section>
        </div>
      )}

      <ConfirmSheet
        abierto={confirmarDesconexion}
        onCerrar={() => setConfirmarDesconexion(false)}
        onConfirmar={() =>
          desconectar.mutate(undefined, {
            onSuccess: () => {
              setConfirmarDesconexion(false);
              avisar({ mensaje: 'Gmail desconectado' });
            },
          })
        }
        titulo="¿Desconectar Gmail?"
        descripcion="Se revoca el acceso en Google y se borra el token. Los gastos ya detectados se conservan."
        etiquetaConfirmar="Desconectar"
        peligro
        cargando={desconectar.isPending}
      />
      <ReglaSheet
        regla={editando === 'nueva' ? null : editando}
        abierta={editando !== null}
        onCerrar={() => setEditando(null)}
      />
    </>
  );
}

/**
 * Formulario de regla con probador: se pega el texto de un correo real y se ve qué extrae.
 */
function ReglaSheet({
  regla,
  abierta,
  onCerrar,
}: {
  regla: ReglaCorreo | null;
  abierta: boolean;
  onCerrar: () => void;
}) {
  const categorias = useCategorias();
  const cuentas = useCuentas();
  const guardar = useGuardarRegla();
  const eliminar = useEliminarRegla();
  const probar = useProbarRegla();
  const [nombre, setNombre] = useState('');
  const [remitente, setRemitente] = useState('');
  const [asunto, setAsunto] = useState('');
  const [regexMonto, setRegexMonto] = useState(REGEX_MONTO);
  const [regexComercio, setRegexComercio] = useState('');
  const [categoriaId, setCategoriaId] = useState('');
  const [cuentaId, setCuentaId] = useState('');
  const [activa, setActiva] = useState(true);
  const [textoPrueba, setTextoPrueba] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierta) return;
    setNombre(regla?.name ?? '');
    setRemitente(regla?.fromPattern ?? '');
    setAsunto(regla?.subjectPattern ?? '');
    setRegexMonto(regla?.amountRegex ?? REGEX_MONTO);
    setRegexComercio(regla?.merchantRegex ?? '');
    setCategoriaId(regla?.defaultCategoryId ? String(regla.defaultCategoryId) : '');
    setCuentaId(regla?.defaultAccountId ? String(regla.defaultAccountId) : '');
    setActiva(regla?.active ?? true);
    setTextoPrueba('');
    setError(null);
    probar.reset();
  }, [abierta, regla, probar.reset]);

  const alGuardar = () =>
    guardar.mutate(
      {
        id: regla?.id,
        name: nombre.trim(),
        fromPattern: remitente.trim(),
        subjectPattern: asunto.trim() || null,
        amountRegex: regexMonto.trim(),
        merchantRegex: regexComercio.trim() || null,
        defaultCategoryId: categoriaId ? Number(categoriaId) : null,
        defaultAccountId: cuentaId ? Number(cuentaId) : null,
        active: activa,
      },
      {
        onSuccess: () => {
          avisar({ mensaje: regla ? 'Regla actualizada' : 'Regla creada' });
          onCerrar();
        },
        onError: (e) => setError(e instanceof ApiError ? e.message : 'No se pudo guardar'),
      },
    );

  const resultado = probar.data;

  return (
    <Sheet abierto={abierta} onCerrar={onCerrar} titulo={regla ? 'Editar regla' : 'Nueva regla'}>
      <div className="flex flex-col gap-4 pb-2">
        <Input
          etiqueta="Nombre"
          placeholder="Ej. Alertas de mi banco"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
        />
        <Input
          etiqueta="Remitente contiene"
          placeholder="alertas@banco.com (varios separados por coma)"
          value={remitente}
          onChange={(e) => setRemitente(e.target.value)}
        />
        <Input
          etiqueta="Asunto contiene (opcional)"
          placeholder="Compra aprobada"
          value={asunto}
          onChange={(e) => setAsunto(e.target.value)}
        />
        <div className="grid grid-cols-2 gap-3">
          <Select
            etiqueta="Categoría sugerida"
            vacio="Ninguna"
            value={categoriaId}
            onChange={(e) => setCategoriaId(e.target.value)}
            opciones={(categorias.data ?? [])
              .filter((c) => c.kind === 'expense' && !c.isSystem && !c.archived)
              .map((c) => ({ valor: c.id, etiqueta: c.name }))}
          />
          <Select
            etiqueta="Cuenta sugerida"
            vacio="Ninguna"
            value={cuentaId}
            onChange={(e) => setCuentaId(e.target.value)}
            opciones={(cuentas.data ?? []).map((c) => ({ valor: c.id, etiqueta: c.name }))}
          />
        </div>

        <details className="rounded-xl border border-borde px-4 py-3">
          <summary className="cursor-pointer font-medium text-sm">Avanzado: cómo leer el monto y el comercio</summary>
          <div className="mt-3 flex flex-col gap-3">
            <Input
              etiqueta="Expresión del monto"
              className="font-mono text-xs"
              value={regexMonto}
              onChange={(e) => setRegexMonto(e.target.value)}
            />
            <Input
              etiqueta="Expresión del comercio (opcional)"
              placeholder="Comercio:\s*(.+)"
              className="font-mono text-xs"
              value={regexComercio}
              onChange={(e) => setRegexComercio(e.target.value)}
            />
            <label className="flex flex-col gap-1.5 font-medium text-sm text-texto-suave">
              Probar con un correo
              <textarea
                rows={4}
                value={textoPrueba}
                onChange={(e) => setTextoPrueba(e.target.value)}
                placeholder="Pega aquí el texto de un correo real"
                className="rounded-xl border border-borde-fuerte bg-fondo p-3 font-normal text-sm text-texto outline-none focus:border-acento/70"
              />
            </label>
            <Button
              variante="secundario"
              disabled={!textoPrueba.trim()}
              cargando={probar.isPending}
              onClick={() =>
                probar.mutate({ amountRegex: regexMonto, merchantRegex: regexComercio || null, text: textoPrueba })
              }
            >
              Probar
            </Button>
            {probar.error && <p className="text-peligro-suave text-sm">{probar.error.message}</p>}
            {resultado &&
              (resultado.matched ? (
                <p className="rounded-xl bg-acento/10 px-3 py-2 text-sm">
                  Monto <Money centavos={resultado.amountCents ?? 0} className="text-acento" />
                  {resultado.merchant ? ` · Comercio: ${resultado.merchant}` : ' · sin comercio'}
                </p>
              ) : (
                <p className="rounded-xl bg-peligro/10 px-3 py-2 text-peligro-suave text-sm">
                  No se encontró un monto.
                </p>
              ))}
          </div>
        </details>

        <div className="flex items-center justify-between rounded-xl bg-superficie-2 px-4 py-3">
          <span className="font-medium text-sm">Activa</span>
          <Switch etiqueta="Regla activa" activo={activa} onCambiar={setActiva} />
        </div>
        {error && (
          <p role="alert" className="rounded-xl bg-peligro/10 px-3 py-2 text-peligro-suave text-sm">
            {error}
          </p>
        )}
        <Button tamano="lg" ancho cargando={guardar.isPending} onClick={alGuardar}>
          {regla ? 'Guardar cambios' : 'Crear regla'}
        </Button>
        {regla && (
          <Button
            variante="peligro"
            ancho
            cargando={eliminar.isPending}
            onClick={() =>
              eliminar.mutate(regla.id, {
                onSuccess: () => {
                  avisar({ mensaje: 'Regla eliminada' });
                  onCerrar();
                },
              })
            }
          >
            Eliminar regla
          </Button>
        )}
      </div>
    </Sheet>
  );
}
