/**
 * Formulario (en hoja inferior) para crear o editar un deseo: nombre, precio, categoría,
 * prioridad, tasa si se compra a cuotas, fecha objetivo, enlace y notas.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { MoneyField } from '@/components/ui/MoneyField';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Select } from '@/components/ui/Select';
import { Sheet } from '@/components/ui/Sheet';
import { avisar } from '@/components/ui/Toaster';
import { useCategorias } from '@/features/categories/api';
import { centavosATexto } from '@/features/transactions/lib/amount-input';
import { ApiError } from '@/lib/api-client';
import { textoACentavos } from '@/lib/money';
import { type Deseo, PRIORIDADES, type PrioridadDeseo, useGuardarDeseo } from '../api';
import { esTasaValida, porcentajeABp } from '../lib/frequency';

const esquema = z.object({
  name: z.string().trim().min(1, 'Ponle un nombre').max(60),
  precio: z.string().refine((v) => (textoACentavos(v) ?? 0) > 0, 'Escribe el precio'),
  categoryId: z.string(),
  priority: z.enum(['high', 'medium', 'low']),
  tasa: z.string().refine(esTasaValida, 'Usa un número, ej. 24'),
  targetDate: z.string(),
  url: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === '' || /^https?:\/\/\S+$/i.test(v), 'Empieza con http:// o https://'),
  notes: z.string().max(500),
});
type Formulario = z.infer<typeof esquema>;

/** Valores del formulario a partir de un deseo existente (o vacíos). */
function valoresIniciales(d?: Deseo | null): Formulario {
  return {
    name: d?.name ?? '',
    precio: d ? centavosATexto(d.priceCents) : '',
    categoryId: d?.categoryId ? String(d.categoryId) : '',
    priority: d?.priority ?? 'medium',
    tasa: d?.annualInterestRateBp ? String(d.annualInterestRateBp / 100) : '',
    targetDate: d?.targetDate ?? '',
    url: d?.url ?? '',
    notes: d?.notes ?? '',
  };
}

interface WishFormSheetProps {
  abierto: boolean;
  onCerrar: () => void;
  /** Deseo a editar; si se omite, crea uno nuevo y abre su detalle. */
  deseo?: Deseo | null;
}

/**
 * Hoja con el formulario de deseo.
 */
export function WishFormSheet({ abierto, onCerrar, deseo }: WishFormSheetProps) {
  const navigate = useNavigate();
  const guardar = useGuardarDeseo();
  const categorias = useCategorias();
  const {
    register,
    handleSubmit,
    reset,
    control,
    setError,
    formState: { errors },
  } = useForm<Formulario>({ resolver: zodResolver(esquema), defaultValues: valoresIniciales(deseo) });

  useEffect(() => {
    if (abierto) reset(valoresIniciales(deseo));
  }, [abierto, deseo, reset]);

  const categoriasGasto = (categorias.data ?? []).filter((c) => c.kind === 'expense' && !c.isSystem);

  /** Convierte el formulario a los datos de la API y guarda. */
  const alEnviar = handleSubmit((f) => {
    guardar.mutate(
      {
        id: deseo?.id,
        name: f.name,
        priceCents: textoACentavos(f.precio) ?? 0,
        categoryId: f.categoryId ? Number(f.categoryId) : null,
        priority: f.priority as PrioridadDeseo,
        annualInterestRateBp: porcentajeABp(f.tasa),
        targetDate: f.targetDate || null,
        url: f.url.trim() || null,
        notes: f.notes.trim() || null,
      },
      {
        onSuccess: (guardado) => {
          avisar({ mensaje: deseo ? 'Deseo actualizado' : 'Deseo agregado' });
          onCerrar();
          if (!deseo) navigate(`/deseos/${guardado.id}`);
        },
        onError: (e) => setError('root', { message: e instanceof ApiError ? e.message : 'No se pudo guardar' }),
      },
    );
  });

  return (
    <Sheet abierto={abierto} onCerrar={onCerrar} titulo={deseo ? 'Editar deseo' : 'Nuevo deseo'}>
      <form onSubmit={alEnviar} noValidate className="flex flex-col gap-4 pb-2">
        <Input
          etiqueta="¿Qué quieres comprar?"
          placeholder="Ej. Consola de videojuegos"
          error={errors.name?.message}
          {...register('name')}
        />
        <div className="grid grid-cols-2 gap-3">
          <MoneyField etiqueta="Precio al contado" error={errors.precio?.message} {...register('precio')} />
          <Select
            etiqueta="Categoría"
            vacio="Sin categoría"
            opciones={categoriasGasto.map((c) => ({ valor: c.id, etiqueta: c.name }))}
            {...register('categoryId')}
          />
        </div>
        <Controller
          control={control}
          name="priority"
          render={({ field }) => (
            <div className="flex flex-col gap-1.5">
              <span className="font-medium text-sm text-texto-suave">Prioridad</span>
              <SegmentedControl
                etiqueta="Prioridad"
                opciones={(Object.keys(PRIORIDADES) as PrioridadDeseo[]).map((valor) => ({
                  valor,
                  etiqueta: PRIORIDADES[valor],
                }))}
                valor={field.value}
                onChange={field.onChange}
              />
            </div>
          )}
        />
        <div className="grid grid-cols-2 gap-3">
          <Input
            etiqueta="Tasa a cuotas (%)"
            inputMode="decimal"
            placeholder="Sin intereses"
            error={errors.tasa?.message}
            {...register('tasa')}
          />
          <Input etiqueta="Lo quiero para" type="date" {...register('targetDate')} />
        </div>
        <p className="-mt-2 text-apagado text-xs">
          La tasa anual que cobra la tienda o la tarjeta si lo sacas a cuotas. Déjala vacía si es sin intereses.
        </p>
        <Input
          etiqueta="Enlace del producto"
          type="url"
          inputMode="url"
          placeholder="Opcional"
          error={errors.url?.message}
          {...register('url')}
        />
        <Input etiqueta="Notas" placeholder="Opcional" {...register('notes')} />

        {errors.root && (
          <p role="alert" className="rounded-xl bg-peligro/10 px-3 py-2 text-peligro-suave text-sm">
            {errors.root.message}
          </p>
        )}
        <Button type="submit" tamano="lg" ancho cargando={guardar.isPending}>
          {deseo ? 'Guardar cambios' : 'Agregar deseo'}
        </Button>
      </form>
    </Sheet>
  );
}
