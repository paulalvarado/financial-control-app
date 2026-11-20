/**
 * Recurrentes (`/recurrentes`): salario, suscripciones y servicios. Cada regla puede solo
 * recordar (y registrarse con un toque) o registrarse sola en su fecha.
 */

import { ChevronLeft, Plus, Repeat } from 'lucide-react';
import { m } from 'motion/react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { variantesElemento, variantesEscalonadas } from '@/components/motion/variants';
import { CategoryIcon } from '@/components/shared/CategoryIcon';
import { EmptyState } from '@/components/shared/EmptyState';
import { Money } from '@/components/shared/Money';
import { ErrorState, ListSkeleton } from '@/components/shared/States';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { MoneyField } from '@/components/ui/MoneyField';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Select } from '@/components/ui/Select';
import { Sheet } from '@/components/ui/Sheet';
import { Switch } from '@/components/ui/Switch';
import { avisar } from '@/components/ui/Toaster';
import { useCuentas } from '@/features/accounts/api';
import { useCategorias } from '@/features/categories/api';
import { centavosATexto } from '@/features/transactions/lib/amount-input';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import { deFechaIso, fechaCompacta, hoyIso, relativoEnDias } from '@/lib/dates';
import { textoACentavos } from '@/lib/money';
import {
  FRECUENCIAS_RECURRENTE,
  type FrecuenciaRecurrente,
  type ModoRecurrente,
  type Recurrente,
  useEliminarRecurrente,
  useGuardarRecurrente,
  useRecurrentes,
  useRegistrarOcurrencia,
  useSaltarOcurrencia,
} from '../api';

/** Días desde hoy hasta una fecha `YYYY-MM-DD`. */
function diasHasta(fecha: string) {
  return Math.round((deFechaIso(fecha).getTime() - deFechaIso(hoyIso()).getTime()) / 86_400_000);
}

/**
 * Página de recurrentes.
 */
export function RecurringPage() {
  const recurrentes = useRecurrentes();
  const [seleccionado, setSeleccionado] = useState<Recurrente | null>(null);
  const [editando, setEditando] = useState<Recurrente | 'nuevo' | null>(null);
  const lista = recurrentes.data ?? [];

  return (
    <>
      <Link to="/mas" className="-ml-1 mb-3 inline-flex items-center gap-1 text-apagado text-sm">
        <ChevronLeft className="size-4" aria-hidden="true" /> Más
      </Link>
      <PageHeader
        titulo="Recurrentes"
        subtitulo="Ingresos y gastos fijos"
        acciones={
          <Button icono={<Plus className="size-4" />} onClick={() => setEditando('nuevo')}>
            Nuevo
          </Button>
        }
      />

      {recurrentes.isPending ? (
        <ListSkeleton />
      ) : recurrentes.isError ? (
        <ErrorState mensaje={recurrentes.error.message} onReintentar={() => recurrentes.refetch()} />
      ) : lista.length === 0 ? (
        <EmptyState
          icono={Repeat}
          titulo="Sin recurrentes"
          descripcion="Agrega tu salario, suscripciones o servicios: te avisamos y los registras con un toque."
          accion={<Button onClick={() => setEditando('nuevo')}>Agregar recurrente</Button>}
        />
      ) : (
        <m.ul variants={variantesEscalonadas} initial="inicial" animate="visible" className="flex flex-col gap-2">
          {lista.map((r) => {
            const dias = diasHasta(r.nextDate);
            return (
              <m.li key={r.id} variants={variantesElemento}>
                <button
                  type="button"
                  onClick={() => setSeleccionado(r)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-[18px] border border-borde bg-superficie p-3.5 text-left transition-colors hover:border-borde-fuerte',
                    !r.active && 'opacity-50',
                  )}
                >
                  <CategoryIcon icono={r.categoryIcon} color={r.categoryColor} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{r.name}</span>
                    <span className="block text-apagado text-xs">
                      {FRECUENCIAS_RECURRENTE[r.frequency]} · {r.mode === 'auto' ? 'Automático' : 'Recordatorio'}
                      {!r.active && ' · Pausado'}
                    </span>
                  </span>
                  <span className="text-right">
                    <Money
                      centavos={r.amountCents}
                      tono={r.type === 'income' ? 'ingreso' : 'neutro'}
                      className="block"
                    />
                    <span
                      className={cn('text-[11px]', dias <= 1 && r.active ? 'font-semibold text-gasto' : 'text-apagado')}
                    >
                      {dias <= 7 ? relativoEnDias(dias) : fechaCompacta(r.nextDate)}
                    </span>
                  </span>
                </button>
              </m.li>
            );
          })}
        </m.ul>
      )}

      <DetalleRecurrente
        recurrente={seleccionado}
        onCerrar={() => setSeleccionado(null)}
        onEditar={(r) => {
          setSeleccionado(null);
          setEditando(r);
        }}
      />
      <FormularioRecurrente
        abierto={editando !== null}
        onCerrar={() => setEditando(null)}
        recurrente={editando === 'nuevo' ? null : editando}
      />
    </>
  );
}

/**
 * Hoja de acciones de una regla. Se mantiene montada y muestra el contenido solo cuando hay
 * una regla seleccionada.
 */
function DetalleRecurrente({
  recurrente,
  onCerrar,
  onEditar,
}: {
  recurrente: Recurrente | null;
  onCerrar: () => void;
  onEditar: (r: Recurrente) => void;
}) {
  return (
    <Sheet abierto={recurrente !== null} onCerrar={onCerrar} titulo={recurrente?.name ?? ''}>
      {recurrente && <AccionesRecurrente r={recurrente} onCerrar={onCerrar} onEditar={onEditar} />}
    </Sheet>
  );
}

/**
 * Acciones sobre una regla: registrar la ocurrencia (con monto ajustable), saltarla, pausar,
 * editar o eliminar.
 */
function AccionesRecurrente({
  r,
  onCerrar,
  onEditar,
}: {
  r: Recurrente;
  onCerrar: () => void;
  onEditar: (r: Recurrente) => void;
}) {
  const registrar = useRegistrarOcurrencia();
  const saltar = useSaltarOcurrencia();
  const guardar = useGuardarRecurrente();
  const eliminar = useEliminarRecurrente();
  const [monto, setMonto] = useState(() => centavosATexto(r.amountCents));

  /** Cierra la hoja mostrando un aviso. */
  const terminar = (mensaje: string) => {
    avisar({ mensaje });
    onCerrar();
  };

  return (
    <div className="flex flex-col gap-4 pb-2">
      <p className="text-sm text-texto-suave">
        Próxima: <strong>{fechaCompacta(r.nextDate)}</strong> · {r.categoryName} · {r.accountName}
      </p>
      {r.active && (
        <div className="flex flex-col gap-3 rounded-2xl bg-superficie-2 p-4">
          <MoneyField etiqueta="Monto de esta vez" value={monto} onChange={(e) => setMonto(e.target.value)} />
          <div className="flex gap-2">
            <Button
              className="flex-1"
              cargando={registrar.isPending}
              onClick={() =>
                registrar.mutate(
                  { id: r.id, amountCents: textoACentavos(monto) ?? undefined },
                  {
                    onSuccess: () => terminar(`${r.name} registrado`),
                    onError: (e) =>
                      avisar({ tipo: 'error', mensaje: e instanceof ApiError ? e.message : 'No se pudo registrar' }),
                  },
                )
              }
            >
              Registrar ahora
            </Button>
            <Button
              variante="secundario"
              cargando={saltar.isPending}
              onClick={() => saltar.mutate(r.id, { onSuccess: () => terminar('Ocurrencia saltada') })}
            >
              Saltar
            </Button>
          </div>
        </div>
      )}
      <div className="flex items-center justify-between rounded-xl border border-borde px-4 py-3">
        <span className="font-medium text-sm">{r.active ? 'Activo' : 'Pausado'}</span>
        <Switch
          etiqueta="Activo"
          activo={r.active}
          onCambiar={(v) => guardar.mutate({ id: r.id, active: v }, { onSuccess: onCerrar })}
        />
      </div>
      <div className="flex gap-2">
        <Button variante="secundario" className="flex-1" onClick={() => onEditar(r)}>
          Editar
        </Button>
        <Button
          variante="peligro"
          className="flex-1"
          cargando={eliminar.isPending}
          onClick={() => eliminar.mutate(r.id, { onSuccess: () => terminar('Recurrente eliminado') })}
        >
          Eliminar
        </Button>
      </div>
    </div>
  );
}

/**
 * Formulario de alta/edición de un recurrente.
 */
function FormularioRecurrente({
  abierto,
  onCerrar,
  recurrente,
}: {
  abierto: boolean;
  onCerrar: () => void;
  recurrente: Recurrente | null;
}) {
  const cuentas = useCuentas();
  const categorias = useCategorias();
  const guardar = useGuardarRecurrente();
  const [tipo, setTipo] = useState<'expense' | 'income'>('expense');
  const [nombre, setNombre] = useState('');
  const [monto, setMonto] = useState('');
  const [categoriaId, setCategoriaId] = useState('');
  const [cuentaId, setCuentaId] = useState('');
  const [frecuencia, setFrecuencia] = useState<FrecuenciaRecurrente>('monthly');
  const [fecha, setFecha] = useState(hoyIso());
  const [modo, setModo] = useState<ModoRecurrente>('remind');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    setTipo(recurrente?.type ?? 'expense');
    setNombre(recurrente?.name ?? '');
    setMonto(recurrente ? centavosATexto(recurrente.amountCents) : '');
    setCategoriaId(recurrente ? String(recurrente.categoryId) : '');
    setCuentaId(recurrente ? String(recurrente.accountId) : String(cuentas.data?.[0]?.id ?? ''));
    setFrecuencia(recurrente?.frequency ?? 'monthly');
    setFecha(recurrente?.nextDate ?? hoyIso());
    setModo(recurrente?.mode ?? 'remind');
    setError(null);
  }, [abierto, recurrente, cuentas.data]);

  const delTipo = (categorias.data ?? []).filter((c) => c.kind === tipo && !c.isSystem && !c.archived);

  const alGuardar = () => {
    const centavos = textoACentavos(monto);
    if (!nombre.trim()) return setError('Ponle un nombre');
    if (!centavos) return setError('Escribe el monto');
    if (!categoriaId || !cuentaId) return setError('Elige categoría y cuenta');
    guardar.mutate(
      {
        id: recurrente?.id,
        name: nombre.trim(),
        type: tipo,
        amountCents: centavos,
        categoryId: Number(categoriaId),
        accountId: Number(cuentaId),
        frequency: frecuencia,
        nextDate: fecha,
        dayOfMonth: Number(fecha.slice(8, 10)),
        mode: modo,
      },
      {
        onSuccess: () => {
          avisar({ mensaje: recurrente ? 'Recurrente actualizado' : 'Recurrente creado' });
          onCerrar();
        },
        onError: (e) => setError(e instanceof ApiError ? e.message : 'No se pudo guardar'),
      },
    );
  };

  return (
    <Sheet abierto={abierto} onCerrar={onCerrar} titulo={recurrente ? 'Editar recurrente' : 'Nuevo recurrente'}>
      <div className="flex flex-col gap-4 pb-2">
        <SegmentedControl
          etiqueta="Tipo"
          opciones={[
            { valor: 'expense', etiqueta: 'Gasto' },
            { valor: 'income', etiqueta: 'Ingreso' },
          ]}
          valor={tipo}
          onChange={(v) => {
            setTipo(v);
            setCategoriaId('');
          }}
        />
        <Input
          etiqueta="Nombre"
          placeholder="Ej. Netflix, Salario"
          value={nombre}
          maxLength={60}
          onChange={(e) => setNombre(e.target.value)}
        />
        <div className="grid grid-cols-2 gap-3">
          <MoneyField etiqueta="Monto" value={monto} onChange={(e) => setMonto(e.target.value)} />
          <Select
            etiqueta="Frecuencia"
            value={frecuencia}
            onChange={(e) => setFrecuencia(e.target.value as FrecuenciaRecurrente)}
            opciones={Object.entries(FRECUENCIAS_RECURRENTE).map(([valor, etiqueta]) => ({ valor, etiqueta }))}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Select
            etiqueta="Categoría"
            vacio="Elegir…"
            value={categoriaId}
            onChange={(e) => setCategoriaId(e.target.value)}
            opciones={delTipo.map((c) => ({ valor: c.id, etiqueta: c.name }))}
          />
          <Select
            etiqueta="Cuenta"
            value={cuentaId}
            onChange={(e) => setCuentaId(e.target.value)}
            opciones={(cuentas.data ?? []).map((c) => ({ valor: c.id, etiqueta: c.name }))}
          />
        </div>
        <Input etiqueta="Próxima fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        <SegmentedControl
          etiqueta="Modo"
          opciones={[
            { valor: 'remind', etiqueta: 'Recordarme' },
            { valor: 'auto', etiqueta: 'Registrar solo' },
          ]}
          valor={modo}
          onChange={setModo}
        />
        <p className="-mt-2 text-apagado text-xs">
          {modo === 'auto'
            ? 'Se registra automáticamente en su fecha y te avisamos.'
            : 'Te avisamos el día anterior y el mismo día; lo registras con un toque.'}
        </p>
        {error && (
          <p role="alert" className="rounded-xl bg-peligro/10 px-3 py-2 text-peligro-suave text-sm">
            {error}
          </p>
        )}
        <Button tamano="lg" ancho cargando={guardar.isPending} onClick={alGuardar}>
          {recurrente ? 'Guardar cambios' : 'Crear recurrente'}
        </Button>
      </div>
    </Sheet>
  );
}
