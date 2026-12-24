import { useEffect, useMemo, useState } from 'react';
import { Apple, Pencil, Plus, Search, Trash2, UtensilsCrossed } from 'lucide-react';
import { toast } from 'sonner';
import { addDaysISO, MEAL_TYPES, MEAL_TYPE_LABELS, labelOf, mealSchema } from '@lifeos/shared';
import { api } from '@/lib/api';
import { INVALIDATE, useApi, useApiMutation, useNewParam } from '@/lib/hooks';
import { useApp } from '@/lib/app-context';
import { formatDateMedium, formatISODate, numOrNull } from '@/lib/utils';
import { EmptyState, ErrorState, PageHeader, Skeleton, Stat } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { ConfirmDialog, DialogContent } from '@/components/ui/dialog';
import { TableWrap, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { BarSeries, ChartCard, DonutChart } from '@/components/charts';

const round1 = (v: number) => Math.round(v * 100) / 100;

/* ───────────── Biblioteca de alimentos ───────────── */

function FoodFormDialog({ open, onOpenChange, food }: { open: boolean; onOpenChange: (o: boolean) => void; food: any | null }) {
  const [name, setName] = useState('');
  const [servingLabel, setServingLabel] = useState('100 g');
  const [kcal, setKcal] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setName(food?.name ?? '');
    setServingLabel(food?.servingLabel ?? '100 g');
    setKcal(food ? String(food.kcal) : '');
    setProtein(food ? String(food.protein) : '');
    setCarbs(food ? String(food.carbs) : '');
    setFat(food ? String(food.fat) : '');
  }, [open, food]);

  const save = useApiMutation(
    (payload: any) => (food ? api.patch(`/api/foods/${food.id}`, payload) : api.post('/api/foods', payload)),
    { invalidate: INVALIDATE.health, successMessage: food ? 'Alimento actualizado' : 'Alimento creado', onSuccess: () => onOpenChange(false) },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { name: name.trim(), servingLabel: servingLabel.trim() || '1 ración', kcal: numOrNull(kcal), protein: numOrNull(protein), carbs: numOrNull(carbs), fat: numOrNull(fat) };
    if (!payload.name) return setError('El nombre es obligatorio.');
    if (payload.kcal === null || payload.protein === null || payload.carbs === null || payload.fat === null) return setError('Indica calorías, proteínas, carbohidratos y grasas (pueden ser 0).');
    if (payload.kcal < 0 || payload.protein < 0 || payload.carbs < 0 || payload.fat < 0) return setError('Los valores no pueden ser negativos.');
    setError('');
    save.mutate(payload);
  };

  return (
    <DialogContent
      open={open}
      onOpenChange={onOpenChange}
      title={food ? 'Editar alimento' : 'Nuevo alimento'}
      description="Los valores nutricionales son por ración (la que tú definas: 100 g, 1 unidad, 1 vaso…). LifeOS no inventa datos: usa los que registres."
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button type="submit" form="food-form" loading={save.isPending}>
            {food ? 'Guardar cambios' : 'Crear alimento'}
          </Button>
        </>
      }
    >
      <form id="food-form" onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Nombre" required error={error}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej.: Yogur griego natural" maxLength={100} autoFocus />
        </Field>
        <Field label="Ración de referencia" hint="Ej.: 100 g, 1 unidad, 250 ml">
          <Input value={servingLabel} onChange={(e) => setServingLabel(e.target.value)} maxLength={40} placeholder="100 g" />
        </Field>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Field label="Calorías (kcal)" required>
            <Input type="number" step="any" min={0} value={kcal} onChange={(e) => setKcal(e.target.value)} placeholder="0" />
          </Field>
          <Field label="Proteínas (g)">
            <Input type="number" step="any" min={0} value={protein} onChange={(e) => setProtein(e.target.value)} placeholder="0" />
          </Field>
          <Field label="Carbohidratos (g)">
            <Input type="number" step="any" min={0} value={carbs} onChange={(e) => setCarbs(e.target.value)} placeholder="0" />
          </Field>
          <Field label="Grasas (g)">
            <Input type="number" step="any" min={0} value={fat} onChange={(e) => setFat(e.target.value)} placeholder="0" />
          </Field>
        </div>
        <p className="text-[11px] leading-relaxed text-muted">Los valores son por ración. Al añadir el alimento a una comida, multiplica por la cantidad de raciones que indiques.</p>
      </form>
    </DialogContent>
  );
}

/* ───────────── Comidas ───────────── */

type ItemRow = { key: string; foodId: string; foodName: string; quantity: string; kcal: string; protein: string; carbs: string; fat: string };

function newItem(): ItemRow {
  return { key: Math.random().toString(36).slice(2, 10), foodId: '', foodName: '', quantity: '1', kcal: '', protein: '', carbs: '', fat: '' };
}

function MealFormDialog({
  open,
  onOpenChange,
  meal,
  foods,
  defaultDate,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  meal: any | null;
  foods: any[];
  defaultDate: string;
}) {
  const [date, setDate] = useState(defaultDate);
  const [type, setType] = useState('breakfast');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<ItemRow[]>([newItem()]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (meal) {
      setDate(meal.date);
      setType(meal.type);
      setNotes(meal.notes ?? '');
      setItems(
        (meal.items ?? []).map((it: any) => {
          const food = it.foodId ? foods.find((f) => f.id === it.foodId) : null;
          const q = it.quantity || 1;
          const per = food ? { kcal: food.kcal, protein: food.protein, carbs: food.carbs, fat: food.fat } : { kcal: it.kcal / q, protein: it.protein / q, carbs: it.carbs / q, fat: it.fat / q };
          return {
            key: it.id ?? Math.random().toString(36).slice(2, 10),
            foodId: it.foodId ?? '',
            foodName: it.foodName ?? '',
            quantity: String(it.quantity ?? 1),
            kcal: String(round1(per.kcal)),
            protein: String(round1(per.protein)),
            carbs: String(round1(per.carbs)),
            fat: String(round1(per.fat)),
          };
        }),
      );
    } else {
      setDate(defaultDate);
      setType('breakfast');
      setNotes('');
      setItems([newItem()]);
    }
  }, [open, meal, defaultDate, foods]);

  const save = useApiMutation(
    (payload: any) => (meal ? api.patch(`/api/meals/${meal.id}`, payload) : api.post('/api/meals', payload)),
    { invalidate: INVALIDATE.health, successMessage: meal ? 'Comida actualizada' : 'Comida registrada', onSuccess: () => onOpenChange(false) },
  );

  const patchItem = (key: string, patch: Partial<ItemRow>) => setItems((prev) => prev.map((it) => (it.key === key ? { ...it, ...patch } : it)));

  const chooseFood = (row: ItemRow, foodId: string) => {
    if (!foodId) {
      patchItem(row.key, { foodId: '', foodName: '', kcal: '', protein: '', carbs: '', fat: '' });
      return;
    }
    const f = foods.find((x) => x.id === foodId);
    if (!f) return;
    patchItem(row.key, { foodId: f.id, foodName: f.name, kcal: String(f.kcal), protein: String(f.protein), carbs: String(f.carbs), fat: String(f.fat) });
  };

  const rowTotals = (it: ItemRow) => {
    const q = Math.max(0, numOrNull(it.quantity) ?? 0);
    return {
      kcal: (numOrNull(it.kcal) ?? 0) * q,
      protein: (numOrNull(it.protein) ?? 0) * q,
      carbs: (numOrNull(it.carbs) ?? 0) * q,
      fat: (numOrNull(it.fat) ?? 0) * q,
    };
  };

  const totals = items.reduce(
    (acc, it) => {
      const t = rowTotals(it);
      return { kcal: acc.kcal + t.kcal, protein: acc.protein + t.protein, carbs: acc.carbs + t.carbs, fat: acc.fat + t.fat };
    },
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return setError('Añade al menos un alimento a la comida.');
    for (let i = 0; i < items.length; i += 1) {
      const it = items[i];
      if (!it.foodId && !it.foodName.trim()) return setError(`Alimento ${i + 1}: indica un alimento de la biblioteca o escribe su nombre.`);
      const q = numOrNull(it.quantity);
      if (q === null || q <= 0) return setError(`Alimento ${i + 1}: la cantidad debe ser mayor que 0.`);
      if (!it.foodId) {
        if (numOrNull(it.kcal) === null || numOrNull(it.protein) === null || numOrNull(it.carbs) === null || numOrNull(it.fat) === null) {
          return setError(`Alimento ${i + 1}: completa calorías, proteínas, carbohidratos y grasas por unidad (pueden ser 0).`);
        }
      }
    }
    const payload = {
      date,
      type,
      notes: notes.trim() || null,
      items: items.map((it) => ({
        foodId: it.foodId || null,
        foodName: it.foodName.trim() || null,
        quantity: numOrNull(it.quantity) as number,
        kcal: Math.max(0, numOrNull(it.kcal) ?? 0),
        protein: Math.max(0, numOrNull(it.protein) ?? 0),
        carbs: Math.max(0, numOrNull(it.carbs) ?? 0),
        fat: Math.max(0, numOrNull(it.fat) ?? 0),
      })),
    };
    const parsed = mealSchema.safeParse(payload);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return setError(`${issue.path.join(' → ') || 'Formulario'}: ${issue.message}`);
    }
    setError('');
    save.mutate(payload);
  };

  return (
    <DialogContent
      open={open}
      onOpenChange={onOpenChange}
      title={meal ? 'Editar comida' : 'Nueva comida'}
      description="Añade alimentos de tu biblioteca o introduce valores personalizados. Las calorías y macros se calculan automáticamente."
      size="xl"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button type="submit" form="meal-form" loading={save.isPending}>
            {meal ? 'Guardar cambios' : 'Registrar comida'}
          </Button>
        </>
      }
    >
      <form id="meal-form" onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Fecha" required>
            <Input type="date" value={date} max={defaultDate} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Tipo de comida">
            <Select value={type} onChange={(e) => setType(e.target.value)}>
              {MEAL_TYPES.map((t) => (
                <option key={t} value={t}>
                  {MEAL_TYPE_LABELS[t]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Notas" hint="Opcional">
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Lugar, antojos, hambre…" maxLength={1000} />
          </Field>
        </div>

        <div className="space-y-3">
          {items.map((it, idx) => {
            const isCustom = !it.foodId;
            const t = rowTotals(it);
            return (
              <div key={it.key} className="rounded-xl border border-line/70 bg-elevated/30 p-3.5">
                <div className="flex flex-wrap items-end gap-3">
                  <Field label={`Alimento ${idx + 1}`} className="min-w-[200px] flex-1">
                    <Select value={it.foodId} onChange={(e) => chooseFood(it, e.target.value)}>
                      <option value="">Otro / personalizado…</option>
                      {foods.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name} ({f.servingLabel})
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Cantidad (raciones)" className="w-[150px]">
                    <Input type="number" step="any" min={0.01} value={it.quantity} onChange={(e) => patchItem(it.key, { quantity: e.target.value })} />
                  </Field>
                  <div className="flex h-9 items-center gap-2 rounded-lg border border-line/60 bg-card px-3 text-xs text-muted">
                    <span className="font-semibold tabular-nums text-fg">{Math.round(t.kcal)} kcal</span>
                    <span className="hidden sm:inline">·</span>
                    <span className="hidden sm:inline">P {round1(t.protein)} g · C {round1(t.carbs)} g · G {round1(t.fat)} g</span>
                  </div>
                  <Button type="button" variant="ghost" size="icon-sm" title="Quitar alimento" className="hover:text-danger" onClick={() => setItems((prev) => prev.filter((x) => x.key !== it.key))}>
                    <Trash2 />
                  </Button>
                </div>
                {isCustom && (
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
                    <Field label="Nombre" className="col-span-2 sm:col-span-1">
                      <Input value={it.foodName} onChange={(e) => patchItem(it.key, { foodName: e.target.value })} placeholder="Ej.: Tostada con tomate" maxLength={100} />
                    </Field>
                    <Field label="kcal / ración">
                      <Input type="number" step="any" min={0} value={it.kcal} onChange={(e) => patchItem(it.key, { kcal: e.target.value })} placeholder="0" />
                    </Field>
                    <Field label="Proteínas (g)">
                      <Input type="number" step="any" min={0} value={it.protein} onChange={(e) => patchItem(it.key, { protein: e.target.value })} placeholder="0" />
                    </Field>
                    <Field label="Carbos (g)">
                      <Input type="number" step="any" min={0} value={it.carbs} onChange={(e) => patchItem(it.key, { carbs: e.target.value })} placeholder="0" />
                    </Field>
                    <Field label="Grasas (g)">
                      <Input type="number" step="any" min={0} value={it.fat} onChange={(e) => patchItem(it.key, { fat: e.target.value })} placeholder="0" />
                    </Field>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={() => setItems((prev) => [...prev, newItem()])}>
            <Plus /> Añadir alimento
          </Button>
          <span className="ml-auto text-xs text-muted">
            Total comida: <span className="font-semibold text-fg">{Math.round(totals.kcal)} kcal</span> · P {round1(totals.protein)} g · C {round1(totals.carbs)} g · G {round1(totals.fat)} g
          </span>
        </div>
        {error && <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">{error}</p>}
      </form>
    </DialogContent>
  );
}

/* ───────────── Página ───────────── */

export default function NutritionPage() {
  const { today } = useApp();
  const [newParam, clearNew] = useNewParam();
  const [tab, setTab] = useState<'meals' | 'foods'>('meals');
  const [from, setFrom] = useState(addDaysISO(today, -13));
  const [to, setTo] = useState(today);
  const [foodSearch, setFoodSearch] = useState('');
  const [mealOpen, setMealOpen] = useState(false);
  const [mealEditing, setMealEditing] = useState<any | null>(null);
  const [mealDelete, setMealDelete] = useState<any | null>(null);
  const [foodOpen, setFoodOpen] = useState(false);
  const [foodEditing, setFoodEditing] = useState<any | null>(null);
  const [foodDelete, setFoodDelete] = useState<any | null>(null);

  const mealsQ = useApi<any>(`/api/meals?from=${from}&to=${to}&limit=200`);
  const foodsQ = useApi<any>('/api/foods?limit=500');
  const foods: any[] = useMemo(() => foodsQ.data?.items ?? [], [foodsQ.data]);
  const meals: any[] = useMemo(() => mealsQ.data?.items ?? [], [mealsQ.data]);

  useEffect(() => {
    if (newParam) {
      setMealEditing(null);
      setMealOpen(true);
      clearNew();
    }
  }, [newParam, clearNew]);

  const removeMeal = useApiMutation((id: string) => api.delete(`/api/meals/${id}`), { invalidate: INVALIDATE.health, successMessage: 'Comida eliminada', onSuccess: () => setMealDelete(null) });
  const removeFood = useApiMutation((id: string) => api.delete(`/api/foods/${id}`), { invalidate: INVALIDATE.health, successMessage: 'Alimento eliminado', onSuccess: () => setFoodDelete(null) });

  const summary = useMemo(() => {
    const byDay = new Map<string, number>();
    let protein = 0;
    let carbs = 0;
    let fat = 0;
    for (const m of meals) {
      let mealKcal = 0;
      for (const it of m.items) {
        mealKcal += it.kcal;
        protein += it.protein;
        carbs += it.carbs;
        fat += it.fat;
      }
      byDay.set(m.date, (byDay.get(m.date) ?? 0) + mealKcal);
    }
    const daily = [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, kcal]) => ({ label: formatISODate(date).slice(0, 5), kcal: Math.round(kcal) }));
    const totalKcal = [...byDay.values()].reduce((a, b) => a + b, 0);
    return { daily, avgKcal: byDay.size > 0 ? totalKcal / byDay.size : null, protein, carbs, fat, days: byDay.size, totalKcal };
  }, [meals]);

  const macroDonut = [
    { name: 'Proteínas', value: Math.round(summary.protein * 4), color: '#16B8A6' },
    { name: 'Carbohidratos', value: Math.round(summary.carbs * 4), color: '#F2A65A' },
    { name: 'Grasas', value: Math.round(summary.fat * 9), color: '#38BDF8' },
  ].filter((d) => d.value > 0);

  const mealsByDate = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const m of meals) {
      const arr = map.get(m.date) ?? [];
      arr.push(m);
      map.set(m.date, arr);
    }
    return [...map.entries()].sort(([a], [b]) => b.localeCompare(a));
  }, [meals]);

  const filteredFoods = useMemo(() => {
    const term = foodSearch.trim().toLowerCase();
    return foods.filter((f) => !term || f.name.toLowerCase().includes(term));
  }, [foods, foodSearch]);

  const quickRange = (days: number) => {
    setFrom(addDaysISO(today, -(days - 1)));
    setTo(today);
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Alimentación"
        description="Registra comidas y alimentos con sus valores nutricionales. Calorías y macronutrientes se calculan a partir de lo que tú registras, sin estimaciones inventadas."
        icon={<Apple />}
        actions={
          <>
            <Button variant={tab === 'foods' ? 'default' : 'secondary'} onClick={() => setTab('foods')}>
              <UtensilsCrossed /> Alimentos
            </Button>
            <Button
              onClick={() => {
                setMealEditing(null);
                setMealOpen(true);
              }}
            >
              <Plus /> Nueva comida
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-end gap-2 rounded-2xl border border-line/70 bg-card px-4 py-3 shadow-soft">
        <Button variant={tab === 'meals' ? 'default' : 'ghost'} size="sm" onClick={() => setTab('meals')}>
          Comidas
        </Button>
        <Button variant={tab === 'foods' ? 'default' : 'ghost'} size="sm" onClick={() => setTab('foods')}>
          Biblioteca de alimentos ({foods.length})
        </Button>
        {tab === 'meals' && (
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => quickRange(7)}>7 días</Button>
            <Button variant="ghost" size="sm" onClick={() => quickRange(14)}>14 días</Button>
            <Button variant="ghost" size="sm" onClick={() => quickRange(30)}>30 días</Button>
            <label className="text-xs text-muted" htmlFor="nutri-from">Desde</label>
            <Input id="nutri-from" type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} className="h-8 w-[140px] text-xs" />
            <label className="text-xs text-muted" htmlFor="nutri-to">Hasta</label>
            <Input id="nutri-to" type="date" value={to} min={from} max={today} onChange={(e) => e.target.value && setTo(e.target.value)} className="h-8 w-[140px] text-xs" />
          </div>
        )}
      </div>

      {tab === 'foods' ? (
        <div className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:w-80">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <Input value={foodSearch} onChange={(e) => setFoodSearch(e.target.value)} placeholder="Buscar alimento…" className="h-9 pl-9" aria-label="Buscar alimento" />
            </div>
            <Button
              onClick={() => {
                setFoodEditing(null);
                setFoodOpen(true);
              }}
            >
              <Plus /> Nuevo alimento
            </Button>
          </div>
          {foodsQ.isLoading ? (
            <Skeleton className="h-64 rounded-2xl" />
          ) : foodsQ.isError ? (
            <ErrorState message={(foodsQ.error as any)?.message || 'Error al cargar los alimentos'} onRetry={() => foodsQ.refetch()} />
          ) : filteredFoods.length === 0 ? (
            <EmptyState
              icon={<UtensilsCrossed />}
              title={foods.length === 0 ? 'Tu biblioteca de alimentos está vacía' : 'Sin resultados'}
              description={foods.length === 0 ? 'Crea alimentos habituales con sus valores por ración para registrar comidas en segundos.' : 'Prueba con otro término de búsqueda.'}
              action={
                foods.length === 0 ? (
                  <Button onClick={() => { setFoodEditing(null); setFoodOpen(true); }}>
                    <Plus /> Nuevo alimento
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <TableWrap>
              <THead>
                <TR className="hover:bg-transparent">
                  <TH>Alimento</TH>
                  <TH>Ración</TH>
                  <TH>Calorías</TH>
                  <TH>Proteínas</TH>
                  <TH>Carbohidratos</TH>
                  <TH>Grasas</TH>
                  <TH className="text-right">Acciones</TH>
                </TR>
              </THead>
              <TBody>
                {filteredFoods.map((f) => (
                  <TR key={f.id}>
                    <TD className="font-medium">{f.name}</TD>
                    <TD className="text-muted">{f.servingLabel}</TD>
                    <TD className="tabular-nums">{f.kcal} kcal</TD>
                    <TD className="tabular-nums">{f.protein} g</TD>
                    <TD className="tabular-nums">{f.carbs} g</TD>
                    <TD className="tabular-nums">{f.fat} g</TD>
                    <TD>
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon-sm" title="Editar" onClick={() => { setFoodEditing(f); setFoodOpen(true); }}>
                          <Pencil />
                        </Button>
                        <Button variant="ghost" size="icon-sm" title="Eliminar" className="hover:text-danger" onClick={() => setFoodDelete(f)}>
                          <Trash2 />
                        </Button>
                      </div>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </TableWrap>
          )}
          <p className="text-[11px] text-muted">Editar o eliminar un alimento de la biblioteca no modifica las comidas ya registradas: cada comida guarda su propia copia de los valores.</p>
        </div>
      ) : mealsQ.isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      ) : mealsQ.isError ? (
        <ErrorState message={(mealsQ.error as any)?.message || 'Error al cargar las comidas'} onRetry={() => mealsQ.refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Calorías medias / día" value={summary.avgKcal !== null ? `${Math.round(summary.avgKcal).toLocaleString('es-ES')} kcal` : '—'} hint={`${summary.days} ${summary.days === 1 ? 'día con registros' : 'días con registros'}`} icon={<Apple />} color="#F5B942" />
            <Stat label="Total calorías" value={`${Math.round(summary.totalKcal).toLocaleString('es-ES')} kcal`} hint="en el período seleccionado" icon={<UtensilsCrossed />} color="#16B8A6" />
            <Stat label="Media de macronutrientes" value={summary.days > 0 ? `P ${Math.round(summary.protein / summary.days)} g` : '—'} hint={summary.days > 0 ? `C ${Math.round(summary.carbs / summary.days)} g · G ${Math.round(summary.fat / summary.days)} g al día` : 'sin datos'} icon={<Apple />} color="#38BDF8" />
            <Stat label="Comidas registradas" value={meals.length} hint={`${formatISODate(from)} – ${formatISODate(to)}`} icon={<UtensilsCrossed />} color="#F2A65A" />
          </div>

          <div className="grid grid-cols-12 gap-4">
            <div className="col-span-12 lg:col-span-8">
              <ChartCard title="Calorías diarias" description="Solo días con comidas registradas · kcal" icon={Apple} iconColor="#F5B942" empty={summary.daily.length === 0} emptyText="Sin comidas en este período" emptyDescription="Registra comidas o amplía el rango de fechas.">
                <BarSeries data={summary.daily} xKey="label" height={230} series={[{ key: 'kcal', label: 'Calorías (kcal)', color: '#F5B942' }]} valueFormatter={(v) => `${Number(v).toLocaleString('es-ES')} kcal`} showLegend={false} />
              </ChartCard>
            </div>
            <div className="col-span-12 lg:col-span-4">
              <ChartCard title="Reparto calórico" description="Proteínas · carbohidratos · grasas" icon={Apple} iconColor="#34C98A" empty={macroDonut.length === 0} emptyText="Sin macronutrientes registrados">
                <DonutChart data={macroDonut} height={180} centerLabel="kcal" centerValue={Math.round(macroDonut.reduce((a, d) => a + d.value, 0)).toLocaleString('es-ES')} valueFormatter={(v) => `${v.toLocaleString('es-ES')} kcal`} />
                <p className="mt-2 px-2 text-[11px] leading-relaxed text-muted">Proteínas y carbohidratos a 4 kcal/g; grasas a 9 kcal/g.</p>
              </ChartCard>
            </div>
          </div>

          {mealsByDate.length === 0 ? (
            <EmptyState
              icon={<UtensilsCrossed />}
              title="Sin comidas registradas en este período"
              description="Registra lo que comes para ver calorías, macronutrientes y su evolución diaria y semanal."
              action={
                <Button onClick={() => { setMealEditing(null); setMealOpen(true); }}>
                  <Plus /> Nueva comida
                </Button>
              }
            />
          ) : (
            <div className="space-y-4">
              {mealsByDate.map(([date, dayMeals]) => {
                const dayKcal = dayMeals.reduce((a, m) => a + m.items.reduce((b: number, it: any) => b + it.kcal, 0), 0);
                return (
                  <div key={date} className="rounded-2xl border border-line/70 bg-card shadow-soft">
                    <div className="flex items-center justify-between gap-2 border-b border-line/60 px-5 py-3">
                      <h3 className="text-sm font-semibold capitalize text-fg">{formatDateMedium(date)}</h3>
                      <span className="rounded-lg bg-elevated px-2.5 py-1 text-xs font-medium tabular-nums text-fg">{Math.round(dayKcal).toLocaleString('es-ES')} kcal</span>
                    </div>
                    <ul className="divide-y divide-line/50">
                      {dayMeals.map((m) => {
                        const sum = m.items.reduce((a: any, it: any) => ({ kcal: a.kcal + it.kcal, protein: a.protein + it.protein, carbs: a.carbs + it.carbs, fat: a.fat + it.fat }), { kcal: 0, protein: 0, carbs: 0, fat: 0 });
                        return (
                          <li key={m.id} className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-start">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded-md bg-primary/12 px-2 py-0.5 text-[11px] font-medium text-primary" style={{ backgroundColor: 'rgb(var(--c-primary) / 0.12)' }}>
                                  {labelOf(MEAL_TYPE_LABELS, m.type)}
                                </span>
                                <span className="text-xs tabular-nums text-muted">
                                  {Math.round(sum.kcal)} kcal · P {Math.round(sum.protein)} g · C {Math.round(sum.carbs)} g · G {Math.round(sum.fat)} g
                                </span>
                              </div>
                              <ul className="mt-2 space-y-1">
                                {m.items.map((it: any) => (
                                  <li key={it.id} className="flex flex-wrap items-baseline gap-x-2 text-[13px]">
                                    <span className="font-medium text-fg">{it.foodName}</span>
                                    <span className="text-xs text-muted">× {it.quantity}</span>
                                    <span className="text-xs tabular-nums text-muted">
                                      {Math.round(it.kcal)} kcal · P {round1(it.protein)} · C {round1(it.carbs)} · G {round1(it.fat)} g
                                    </span>
                                  </li>
                                ))}
                              </ul>
                              {m.notes && <p className="mt-1.5 text-xs italic text-muted">{m.notes}</p>}
                            </div>
                            <div className="flex shrink-0 items-center gap-1 self-end sm:self-start">
                              <Button variant="ghost" size="icon-sm" title="Editar comida" onClick={() => { setMealEditing(m); setMealOpen(true); }}>
                                <Pencil />
                              </Button>
                              <Button variant="ghost" size="icon-sm" title="Eliminar comida" className="hover:text-danger" onClick={() => setMealDelete(m)}>
                                <Trash2 />
                              </Button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      <MealFormDialog open={mealOpen} onOpenChange={setMealOpen} meal={mealEditing} foods={foods} defaultDate={today} />
      <FoodFormDialog open={foodOpen} onOpenChange={setFoodOpen} food={foodEditing} />
      <ConfirmDialog
        open={!!mealDelete}
        onOpenChange={(o) => !o && setMealDelete(null)}
        title="¿Eliminar esta comida?"
        description={mealDelete ? `Se eliminará la comida del ${formatISODate(mealDelete.date)} y todos sus alimentos. Esta acción no se puede deshacer.` : ''}
        onConfirm={() => mealDelete && removeMeal.mutate(mealDelete.id)}
        loading={removeMeal.isPending}
      />
      <ConfirmDialog
        open={!!foodDelete}
        onOpenChange={(o) => !o && setFoodDelete(null)}
        title="¿Eliminar este alimento?"
        description={foodDelete ? `Se eliminará «${foodDelete.name}» de tu biblioteca. Las comidas ya registradas no cambian.` : ''}
        onConfirm={() => foodDelete && removeFood.mutate(foodDelete.id)}
        loading={removeFood.isPending}
      />
    </div>
  );
}
