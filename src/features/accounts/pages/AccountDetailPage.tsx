/**
 * Detalle de una cuenta: saldo, acciones (editar, ajustar saldo, archivar, eliminar) y sus
 * movimientos.
 */
import { Archive, ArchiveRestore, ChevronLeft, Pencil, Scale, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { AnimatedMoney } from '@/components/motion/AnimatedMoney';
import { ErrorState, ListSkeleton } from '@/components/shared/States';
import { Button } from '@/components/ui/Button';
import { SectionTitle } from '@/components/ui/Card';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { MoneyField } from '@/components/ui/MoneyField';
import { Sheet } from '@/components/ui/Sheet';
import { avisar } from '@/components/ui/Toaster';
import { TransactionList } from '@/features/transactions/components/TransactionList';
import { ApiError } from '@/lib/api-client';
import { formatearDinero, textoACentavos } from '@/lib/money';
import { TIPOS_CUENTA, useAjustarSaldo, useCuenta, useEliminarCuenta, useGuardarCuenta } from '../api';
import { AccountFormSheet } from '../components/AccountFormSheet';

/**
 * Página de detalle (`/cuentas/:id`).
 */
export function AccountDetailPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const cuenta = useCuenta(id);
  const guardar = useGuardarCuenta();
  const eliminar = useEliminarCuenta();
  const [editando, setEditando] = useState(false);
  const [ajustando, setAjustando] = useState(false);
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);

  if (cuenta.isPending) return <ListSkeleton filas={4} />;
  if (cuenta.isError) return <ErrorState mensaje={cuenta.error.message} onReintentar={() => cuenta.refetch()} />;
  const c = cuenta.data;

  /** Archiva o reactiva la cuenta. */
  const alternarArchivo = () =>
    guardar.mutate(
      {
        id,
        name: c.name,
        type: c.type,
        initialBalanceCents: c.initialBalanceCents,
        includeInTotal: c.includeInTotal,
        archived: !c.archived,
      },
      { onSuccess: () => avisar({ mensaje: c.archived ? 'Cuenta reactivada' : 'Cuenta archivada' }) },
    );

  /** Elimina la cuenta (solo si no tiene movimientos) y vuelve a la lista. */
  const alEliminar = () =>
    eliminar.mutate(id, {
      onSuccess: () => {
        avisar({ mensaje: 'Cuenta eliminada' });
        navigate('/cuentas', { replace: true });
      },
      onError: (e) => {
        setConfirmarEliminar(false);
        avisar({ tipo: 'error', mensaje: e instanceof ApiError ? e.message : 'No se pudo eliminar' });
      },
    });

  return (
    <>
      <Link to="/cuentas" className="-ml-1 mb-3 inline-flex items-center gap-1 text-apagado text-sm">
        <ChevronLeft className="size-4" aria-hidden="true" /> Cuentas
      </Link>
      <header className="mb-5">
        <p className="text-apagado text-sm">
          {TIPOS_CUENTA[c.type].etiqueta}
          {c.archived && ' · Archivada'}
        </p>
        <h1 className="font-bold font-display text-[28px] leading-tight">{c.name}</h1>
        <AnimatedMoney
          centavos={c.balanceCents}
          className="cifras mt-2 block font-bold text-[40px] leading-none tracking-tight"
        />
      </header>

      <div className="-mx-5 mb-6 flex gap-2 overflow-x-auto px-5 pb-1">
        <Button variante="secundario" icono={<Pencil className="size-4" />} onClick={() => setEditando(true)}>
          Editar
        </Button>
        <Button variante="secundario" icono={<Scale className="size-4" />} onClick={() => setAjustando(true)}>
          Ajustar saldo
        </Button>
        <Button
          variante="secundario"
          icono={c.archived ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />}
          onClick={alternarArchivo}
        >
          {c.archived ? 'Reactivar' : 'Archivar'}
        </Button>
        <Button variante="peligro" icono={<Trash2 className="size-4" />} onClick={() => setConfirmarEliminar(true)}>
          Eliminar
        </Button>
      </div>

      <SectionTitle>Movimientos</SectionTitle>
      <div className="mt-3">
        <TransactionList filtros={{ accountId: id }} textoVacio="Esta cuenta aún no tiene movimientos" />
      </div>

      <AccountFormSheet abierto={editando} onCerrar={() => setEditando(false)} cuenta={c} />
      <AjusteSaldoSheet
        abierto={ajustando}
        onCerrar={() => setAjustando(false)}
        id={id}
        saldoActual={c.balanceCents}
        esTarjeta={c.type === 'credit_card'}
      />
      <ConfirmSheet
        abierto={confirmarEliminar}
        onCerrar={() => setConfirmarEliminar(false)}
        onConfirmar={alEliminar}
        titulo="¿Eliminar la cuenta?"
        descripcion="Solo se puede eliminar si no tiene movimientos. Si los tiene, archívala para conservar el historial."
        etiquetaConfirmar="Eliminar"
        peligro
        cargando={eliminar.isPending}
      />
    </>
  );
}

/**
 * Hoja para escribir el saldo real; la API crea un movimiento de ajuste por la diferencia.
 */
function AjusteSaldoSheet({
  abierto,
  onCerrar,
  id,
  saldoActual,
  esTarjeta,
}: {
  abierto: boolean;
  onCerrar: () => void;
  id: number;
  saldoActual: number;
  esTarjeta: boolean;
}) {
  const ajustar = useAjustarSaldo();
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string | null>(null);

  const alAjustar = () => {
    const valor = textoACentavos(texto);
    if (valor === null) return setError('Escribe un monto válido');
    // En tarjetas se escribe lo usado (positivo) y el saldo real es negativo.
    ajustar.mutate(
      { id, realBalanceCents: esTarjeta ? -valor : valor },
      {
        onSuccess: () => {
          avisar({ mensaje: 'Saldo ajustado' });
          setTexto('');
          onCerrar();
        },
        onError: (e) => setError(e instanceof ApiError ? e.message : 'No se pudo ajustar'),
      },
    );
  };

  return (
    <Sheet abierto={abierto} onCerrar={onCerrar} titulo="Ajustar saldo">
      <div className="flex flex-col gap-4 pb-2">
        <p className="text-sm text-texto-suave">
          Saldo en la app: <strong className="cifras">{formatearDinero(esTarjeta ? -saldoActual : saldoActual)}</strong>
          {esTarjeta && ' usado'}. Escribe el {esTarjeta ? 'monto usado' : 'saldo'} real y se registrará un ajuste por
          la diferencia.
        </p>
        <MoneyField
          etiqueta={esTarjeta ? 'Monto usado real' : 'Saldo real'}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          error={error ?? undefined}
        />
        <Button tamano="lg" ancho cargando={ajustar.isPending} onClick={alAjustar}>
          Ajustar
        </Button>
      </div>
    </Sheet>
  );
}
