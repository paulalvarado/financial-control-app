/**
 * Hoja para registrar la compra de un deseo:
 * - Al contado: crea el gasto en la cuenta elegida.
 * - A cuotas: crea la deuda por lo financiado (precio − prima) y el gasto de la prima, si hubo.
 * - Solo marcar: lo marca como comprado sin registrar nada (si el gasto ya está anotado).
 */
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { MoneyField } from '@/components/ui/MoneyField';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Select } from '@/components/ui/Select';
import { Sheet } from '@/components/ui/Sheet';
import { avisar } from '@/components/ui/Toaster';
import { useCuentas } from '@/features/accounts/api';
import { useCategorias } from '@/features/categories/api';
import { centavosATexto } from '@/features/transactions/lib/amount-input';
import { ApiError } from '@/lib/api-client';
import { hoyIso } from '@/lib/dates';
import { textoACentavos } from '@/lib/money';
import { useUiStore } from '@/stores/ui.store';
import { type DatosCompra, type Deseo, useComprarDeseo, useResumenAhorro } from '../api';
import { esTasaValida, FRECUENCIAS_PLAN, type FrecuenciaPlan, porcentajeABp } from '../lib/frequency';

type ModoCompra = DatosCompra['mode'];
type FrecuenciaCuotas = Exclude<FrecuenciaPlan, 'daily'>;

/** Cuotas que propone el plan para la frecuencia elegida en el detalle. */
export interface CuotasSugeridas {
  frequency: FrecuenciaPlan;
  count: number;
  installmentCents: number;
}

interface PurchaseSheetProps {
  abierto: boolean;
  onCerrar: () => void;
  deseo: Deseo;
  cuotasSugeridas?: CuotasSugeridas | null;
}

const MODOS = [
  { valor: 'cash', etiqueta: 'Al contado' },
  { valor: 'installments', etiqueta: 'A cuotas' },
  { valor: 'none', etiqueta: 'Solo marcar' },
] as const;

/** Las deudas no tienen frecuencia diaria: las cuotas son semanales, quincenales (15 y fin de mes) o mensuales. */
const FRECUENCIAS_CUOTAS: FrecuenciaCuotas[] = ['weekly', 'semimonthly', 'monthly'];

/**
 * Formulario de compra con valores sugeridos (precio, prima = lo ahorrado, cuotas del plan).
 */
export function PurchaseSheet({ abierto, onCerrar, deseo, cuotasSugeridas }: PurchaseSheetProps) {
  const comprar = useComprarDeseo(deseo.id);
  const cuentas = useCuentas();
  const categorias = useCategorias();
  const ultimaCuentaId = useUiStore((s) => s.ultimaCuentaId);
  const ahorro = useResumenAhorro();
  // Lo ahorrado está en la cuenta de ahorro: se propone pagar desde ahí.
  const cuentaAhorroId = ahorro.data?.account?.id;

  const [modo, setModo] = useState<ModoCompra>('cash');
  const [fecha, setFecha] = useState(hoyIso());
  const [precio, setPrecio] = useState('');
  const [cuentaId, setCuentaId] = useState('');
  const [categoriaId, setCategoriaId] = useState('');
  const [frecuencia, setFrecuencia] = useState<FrecuenciaCuotas>('monthly');
  const [numeroCuotas, setNumeroCuotas] = useState('');
  const [cuota, setCuota] = useState('');
  const [tasa, setTasa] = useState('');
  const [prima, setPrima] = useState('');
  const [tienda, setTienda] = useState('');
  const [error, setError] = useState<string | null>(null);

  const categoriasGasto = (categorias.data ?? []).filter((c) => c.kind === 'expense' && !c.isSystem);
  const otrosGastos = categoriasGasto.find((c) => c.name === 'Otros gastos');

  // Valores sugeridos cada vez que se abre.
  useEffect(() => {
    if (!abierto) return;
    const sugeridas = cuotasSugeridas && cuotasSugeridas.frequency !== 'daily' ? cuotasSugeridas : null;
    setModo(sugeridas && !deseo.annualInterestRateBp ? 'installments' : 'cash');
    setFecha(hoyIso());
    setPrecio(centavosATexto(deseo.priceCents));
    setCuentaId(String(cuentaAhorroId ?? ultimaCuentaId ?? cuentas.data?.[0]?.id ?? ''));
    setCategoriaId(String(deseo.categoryId ?? otrosGastos?.id ?? ''));
    setFrecuencia((sugeridas?.frequency as FrecuenciaCuotas | undefined) ?? 'monthly');
    setNumeroCuotas(sugeridas ? String(sugeridas.count) : '');
    setCuota(sugeridas ? centavosATexto(sugeridas.installmentCents) : '');
    setTasa(deseo.annualInterestRateBp ? String(deseo.annualInterestRateBp / 100) : '');
    // Lo ahorrado se propone como prima (si ya alcanza para todo, lo lógico es comprar al contado).
    setPrima(deseo.savedCents > 0 && deseo.savedCents < deseo.priceCents ? centavosATexto(deseo.savedCents) : '');
    setTienda('');
    setError(null);
  }, [abierto, deseo, cuotasSugeridas, cuentaAhorroId, ultimaCuentaId, cuentas.data, otrosGastos?.id]);

  const centavosPrima = textoACentavos(prima || '0') ?? 0;

  /** Arma los datos según el modo, valida y registra la compra. */
  const alRegistrar = () => {
    let datos: DatosCompra;
    if (modo === 'none') {
      datos = { mode: 'none', date: fecha };
    } else if (modo === 'cash') {
      const centavos = textoACentavos(precio);
      if (!centavos) return setError('Escribe cuánto pagaste');
      if (!cuentaId) return setError('Elige la cuenta');
      datos = {
        mode: 'cash',
        date: fecha,
        accountId: Number(cuentaId),
        amountCents: centavos,
        categoryId: categoriaId ? Number(categoriaId) : undefined,
      };
    } else {
      const centavosCuota = textoACentavos(cuota);
      const cuotas = Number(numeroCuotas);
      if (!Number.isInteger(cuotas) || cuotas < 1) return setError('Indica cuántas cuotas son');
      if (!centavosCuota) return setError('Escribe el monto de la cuota');
      if (!esTasaValida(tasa)) return setError('Revisa la tasa');
      if (textoACentavos(prima || '0') === null) return setError('Revisa la prima');
      if (centavosPrima >= deseo.priceCents) return setError('La prima cubre todo: regístralo al contado');
      if (centavosPrima > 0 && !cuentaId) return setError('Elige la cuenta de la prima');
      datos = {
        mode: 'installments',
        date: fecha,
        frequency: frecuencia,
        installments: cuotas,
        installmentCents: centavosCuota,
        annualInterestRateBp: porcentajeABp(tasa),
        downPaymentCents: centavosPrima,
        accountId: cuentaId ? Number(cuentaId) : undefined,
        categoryId: categoriaId ? Number(categoriaId) : undefined,
        counterparty: tienda.trim() || null,
      };
    }

    comprar.mutate(datos, {
      onSuccess: () => {
        avisar({
          mensaje:
            modo === 'installments'
              ? '¡Compra registrada! Las cuotas quedaron en Deudas'
              : `¡Disfruta tu ${deseo.name.toLowerCase()}!`,
        });
        onCerrar();
      },
      onError: (e) => setError(e instanceof ApiError ? e.message : 'No se pudo registrar la compra'),
    });
  };

  const opcionesCuentas = (cuentas.data ?? []).map((c) => ({ valor: c.id, etiqueta: c.name }));
  const opcionesCategorias = categoriasGasto.map((c) => ({ valor: c.id, etiqueta: c.name }));

  return (
    <Sheet abierto={abierto} onCerrar={onCerrar} titulo="Registrar compra">
      <div className="flex flex-col gap-4 pb-2">
        <SegmentedControl etiqueta="¿Cómo lo compraste?" opciones={MODOS} valor={modo} onChange={setModo} />

        {modo === 'cash' && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <MoneyField etiqueta="Precio pagado" value={precio} onChange={(e) => setPrecio(e.target.value)} />
              <Input etiqueta="Fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Select
                etiqueta="Pagado desde"
                value={cuentaId}
                vacio="Elegir cuenta…"
                onChange={(e) => setCuentaId(e.target.value)}
                opciones={opcionesCuentas}
              />
              <Select
                etiqueta="Categoría"
                value={categoriaId}
                onChange={(e) => setCategoriaId(e.target.value)}
                opciones={opcionesCategorias}
              />
            </div>
            <p className="text-apagado text-xs">Se registra como gasto en la cuenta elegida.</p>
          </>
        )}

        {modo === 'installments' && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Select
                etiqueta="Frecuencia"
                value={frecuencia}
                onChange={(e) => setFrecuencia(e.target.value as FrecuenciaCuotas)}
                opciones={FRECUENCIAS_CUOTAS.map((f) => ({ valor: f, etiqueta: FRECUENCIAS_PLAN[f].etiqueta }))}
              />
              <Input
                etiqueta="Número de cuotas"
                inputMode="numeric"
                value={numeroCuotas}
                onChange={(e) => setNumeroCuotas(e.target.value.replace(/\D/g, ''))}
              />
              <MoneyField etiqueta="Cuota" value={cuota} onChange={(e) => setCuota(e.target.value)} />
              <Input
                etiqueta="Tasa anual (%)"
                inputMode="decimal"
                placeholder="Sin intereses"
                value={tasa}
                onChange={(e) => setTasa(e.target.value)}
              />
              <MoneyField
                etiqueta="Prima"
                placeholder="Opcional"
                value={prima}
                onChange={(e) => setPrima(e.target.value)}
              />
              <Input etiqueta="Fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
              <Select
                etiqueta="Cuenta de pago"
                value={cuentaId}
                vacio="Elegir cuenta…"
                onChange={(e) => setCuentaId(e.target.value)}
                opciones={opcionesCuentas}
              />
              <Input
                etiqueta="Tienda"
                placeholder="Opcional"
                value={tienda}
                onChange={(e) => setTienda(e.target.value)}
              />
            </div>
            {centavosPrima > 0 && (
              <Select
                etiqueta="Categoría de la prima"
                value={categoriaId}
                onChange={(e) => setCategoriaId(e.target.value)}
                opciones={opcionesCategorias}
              />
            )}
            <p className="text-apagado text-xs">
              Se crea una deuda por el precio menos la prima, con sus cuotas y avisos de pago. La prima se registra como
              gasto.
            </p>
          </>
        )}

        {modo === 'none' && (
          <>
            <Input etiqueta="Fecha de compra" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
            <p className="text-apagado text-xs">
              Solo se marca como comprado. Úsalo si ya anotaste el gasto o la deuda por tu cuenta.
            </p>
          </>
        )}

        {error && (
          <p role="alert" className="rounded-xl bg-peligro/10 px-3 py-2 text-peligro-suave text-sm">
            {error}
          </p>
        )}
        <Button tamano="lg" ancho cargando={comprar.isPending} onClick={alRegistrar}>
          Registrar compra
        </Button>
      </div>
    </Sheet>
  );
}
