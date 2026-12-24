import { useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Ruler, Scale, Trash2, TrendingDown, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';
import { BODY_METRIC_LABELS, bodyMeasurementSchema, labelOf } from '@lifeos/shared';
import { api } from '@/lib/api';
import { numberOrNull } from '@/lib/forms';
import { INVALIDATE, useApi, useApiMutation, useNewParam } from '@/lib/hooks';
import { useApp } from '@/lib/app-context';
import { cn, formatDateShort, formatISODate, kgFromUnit, numOrNull, pctLabel, unitFromKg, weightLabel } from '@/lib/utils';
import { PageHeader, Stat, EmptyState, ErrorState, Skeleton } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { ConfirmDialog, DialogContent } from '@/components/ui/dialog';
import { TableWrap, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { ChartCard, LineTrend } from '@/components/charts';

const METRIC_KEYS = ['weightKg', 'waistCm', 'chestCm', 'armCm', 'legCm', 'hipCm'] as const;
type MetricKey = (typeof METRIC_KEYS)[number];

interface CustomMeasure {
  label: string;
  valueCm: string;
}

function BodyFormDialog({
  open,
  onOpenChange,
  record,
  defaultDate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  record: any | null;
  defaultDate: string;
}) {
  const { weightUnit } = useApp();
  const [date, setDate] = useState(defaultDate);
  const [weight, setWeight] = useState('');
  const [waist, setWaist] = useState('');
  const [chest, setChest] = useState('');
  const [arm, setArm] = useState('');
  const [leg, setLeg] = useState('');
  const [hip, setHip] = useState('');
  const [custom, setCustom] = useState<CustomMeasure[]>([]);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (record) {
      setDate(record.date);
      setWeight(record.weightKg !== null && record.weightKg !== undefined ? String(Math.round(unitFromKg(record.weightKg, weightUnit) * 100) / 100) : '');
      setWaist(record.waistCm !== null && record.waistCm !== undefined ? String(record.waistCm) : '');
      setChest(record.chestCm !== null && record.chestCm !== undefined ? String(record.chestCm) : '');
      setArm(record.armCm !== null && record.armCm !== undefined ? String(record.armCm) : '');
      setLeg(record.legCm !== null && record.legCm !== undefined ? String(record.legCm) : '');
      setHip(record.hipCm !== null && record.hipCm !== undefined ? String(record.hipCm) : '');
      setCustom((record.custom ?? []).map((c: any) => ({ label: c.label, valueCm: String(c.valueCm) })));
      setNotes(record.notes ?? '');
    } else {
      setDate(defaultDate);
      setWeight('');
      setWaist('');
      setChest('');
      setArm('');
      setLeg('');
      setHip('');
      setCustom([]);
      setNotes('');
    }
  }, [open, record, defaultDate, weightUnit]);

  const save = useApiMutation(
    (payload: any) => (record ? api.patch(`/api/body-measurements/${record.id}`, payload) : api.post('/api/body-measurements', payload)),
    { invalidate: INVALIDATE.health, successMessage: record ? 'Medidas actualizadas' : 'Medidas registradas', onSuccess: () => onOpenChange(false) },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const wDisplay = numOrNull(weight);
    const payload: any = {
      date,
      weightKg: wDisplay !== null ? Math.round(kgFromUnit(wDisplay, weightUnit) * 100) / 100 : null,
      waistCm: numOrNull(waist),
      chestCm: numOrNull(chest),
      armCm: numOrNull(arm),
      legCm: numOrNull(leg),
      hipCm: numOrNull(hip),
      notes: notes.trim() || null,
      custom: custom
        .filter((c) => c.label.trim() && numOrNull(c.valueCm) !== null)
        .map((c) => ({ label: c.label.trim(), valueCm: numOrNull(c.valueCm) as number })),
    };
    const parsed = bodyMeasurementSchema.safeParse(payload);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Revisa los valores.');
      return;
    }
    if (payload.weightKg === null && payload.waistCm === null && payload.chestCm === null && payload.armCm === null && payload.legCm === null && payload.hipCm === null && payload.custom.length === 0) {
      setError('Introduce al menos una medida.');
      return;
    }
    setError('');
    save.mutate(payload);
  };

  return (
    <DialogContent
      open={open}
      onOpenChange={onOpenChange}
      title={record ? 'Editar medidas corporales' : 'Nuevo registro corporal'}
      description={record ? 'Solo se guarda un registro por fecha.' : 'Rellena las medidas que quieras. Las que dejes vacías no se guardan.'}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button type="submit" form="body-form" loading={save.isPending}>
            {record ? 'Guardar cambios' : 'Guardar registro'}
          </Button>
        </>
      }
    >
      <form id="body-form" onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Fecha" required>
            <Input type="date" value={date} max={defaultDate} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label={`Peso (${weightUnit})`} hint="Opcional">
            <Input type="number" step="0.1" min={weightUnit === 'lb' ? 44 : 20} max={weightUnit === 'lb' ? 880 : 400} value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="72,5" />
          </Field>
          <Field label="Cintura (cm)">
            <Input type="number" step="0.1" min={0} value={waist} onChange={(e) => setWaist(e.target.value)} placeholder="80" />
          </Field>
          <Field label="Pecho (cm)">
            <Input type="number" step="0.1" min={0} value={chest} onChange={(e) => setChest(e.target.value)} placeholder="98" />
          </Field>
          <Field label="Brazo (cm)">
            <Input type="number" step="0.1" min={0} value={arm} onChange={(e) => setArm(e.target.value)} placeholder="36" />
          </Field>
          <Field label="Pierna (cm)">
            <Input type="number" step="0.1" min={0} value={leg} onChange={(e) => setLeg(e.target.value)} placeholder="56" />
          </Field>
          <Field label="Cadera (cm)">
            <Input type="number" step="0.1" min={0} value={hip} onChange={(e) => setHip(e.target.value)} placeholder="95" />
          </Field>
        </div>

        <div className="rounded-xl border border-line/70 bg-elevated/30 p-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Otras medidas personalizadas</p>
            <Button type="button" variant="secondary" size="sm" onClick={() => setCustom((prev) => [...prev, { label: '', valueCm: '' }])}>
              <Plus /> Añadir
            </Button>
          </div>
          {custom.length === 0 ? (
            <p className="text-[11px] text-muted">Ej.: cuello, antebrazo, gemelo, porcentaje de grasa (usa la unidad que quieras y anótala en el nombre).</p>
          ) : (
            <div className="space-y-2">
              {custom.map((c, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Input value={c.label} onChange={(e) => setCustom((prev) => prev.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} placeholder="Nombre (ej.: Cuello)" maxLength={40} />
                  <Input type="number" step="0.1" min={0} value={c.valueCm} onChange={(e) => setCustom((prev) => prev.map((x, j) => (j === i ? { ...x, valueCm: e.target.value } : x)))} placeholder="cm" className="w-28" />
                  <Button type="button" variant="ghost" size="icon-sm" onClick={() => setCustom((prev) => prev.filter((_, j) => j !== i))} aria-label="Quitar medida">
                    <Trash2 />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        <Field label="Notas" hint="Opcional">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={1000} placeholder="Condiciones de la medición: en ayunas, después de entrenar…" />
        </Field>
        {error && <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">{error}</p>}
      </form>
    </DialogContent>
  );
}

export default function BodyPage() {
  const { today, weightUnit } = useApp();
  const [newParam, clearNew] = useNewParam();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [toDelete, setToDelete] = useState<any | null>(null);
  const [metric, setMetric] = useState<MetricKey>('weightKg');

  const { data, isLoading, isError, error, refetch } = useApi<any>('/api/body-measurements?limit=500');
  const records: any[] = useMemo(() => data?.items ?? [], [data]);

  useEffect(() => {
    if (newParam) {
      setEditing(null);
      setFormOpen(true);
      clearNew();
    }
  }, [newParam, clearNew]);

  const remove = useApiMutation((id: string) => api.delete(`/api/body-measurements/${id}`), {
    invalidate: INVALIDATE.health,
    successMessage: 'Registro eliminado',
    onSuccess: () => setToDelete(null),
  });

  const weights = records.filter((r) => r.weightKg !== null && r.weightKg !== undefined);
  const latest = weights[0] ?? null;
  const prev = weights[1] ?? null;
  const delta = latest && prev ? latest.weightKg - prev.weightKg : null;

  const series = useMemo(() => {
    const isWeight = metric === 'weightKg';
    return records
      .filter((r) => r[metric] !== null && r[metric] !== undefined)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((r) => ({ label: formatDateShort(r.date), date: r.date, value: Math.round((isWeight ? unitFromKg(r[metric], weightUnit) : r[metric]) * 10) / 10 }));
  }, [records, metric, weightUnit]);
  const unit = metric === 'weightKg' ? weightUnit : 'cm';
  const first = series[0];
  const last = series[series.length - 1];
  const changeAbs = first && last ? Math.round((last.value - first.value) * 10) / 10 : null;
  const changePct = first && last && first.value !== 0 ? (changeAbs! / first.value) * 100 : null;

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Seguimiento corporal"
        description="Peso y medidas corporales. Un registro por fecha; los cambios se comparan con el registro anterior o el primero del período."
        icon={<Ruler />}
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus /> Nuevo registro
          </Button>
        }
      />

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-80 rounded-2xl" />
        </div>
      ) : isError ? (
        <ErrorState message={(error as any)?.message || 'Error al cargar las medidas'} onRetry={() => refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Peso actual" value={latest ? weightLabel(latest.weightKg, weightUnit, 1) : '—'} hint={latest ? formatISODate(latest.date) : 'Sin registros'} icon={<Scale />} color="#16B8A6" />
            <Stat
              label="Último cambio de peso"
              value={
                delta === null ? (
                  '—'
                ) : (
                  <span className={cn('inline-flex items-center gap-1', delta <= 0 ? 'text-success' : 'text-warning')}>
                    {delta <= 0 ? <TrendingDown className="size-4" /> : <TrendingUp className="size-4" />}
                    {delta > 0 ? '+' : ''}
                    {weightLabel(delta, weightUnit, 1)}
                  </span>
                )
              }
              hint="vs registro anterior"
              icon={<TrendingUp />}
            />
            <Stat label="Registros" value={records.length} hint={records.length > 0 ? `Último: ${formatISODate(records[0].date)}` : 'Aún sin datos'} icon={<Ruler />} color="#38BDF8" />
            <Stat label="Peso: primer registro" value={weights.length > 0 ? weightLabel(weights[weights.length - 1].weightKg, weightUnit, 1) : '—'} hint={weights.length > 0 ? formatISODate(weights[weights.length - 1].date) : ''} icon={<Scale />} color="#F2A65A" />
          </div>

          <ChartCard
            title="Evolución de medidas"
            description="Cambio absoluto y porcentual entre el primer y el último registro con datos"
            icon={Ruler}
            iconColor="#F2A65A"
            empty={series.length === 0}
            emptyText="Sin datos para esta medida"
            emptyDescription="Registra tus medidas para ver la evolución."
            action={
              <Select value={metric} onChange={(e) => setMetric(e.target.value as MetricKey)} className="h-8 w-[150px] text-xs" aria-label="Medida">
                {METRIC_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {BODY_METRIC_LABELS[k]}
                  </option>
                ))}
              </Select>
            }
            footer={
              first && last ? (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span>Primero: <span className="font-medium text-fg">{first.value} {unit}</span> ({formatISODate(first.date)})</span>
                  <span>Último: <span className="font-medium text-fg">{last.value} {unit}</span> ({formatISODate(last.date)})</span>
                  <span>
                    Cambio:{' '}
                    <span className="font-medium text-fg">
                      {changeAbs! > 0 ? '+' : ''}
                      {changeAbs} {unit}
                    </span>
                    {changePct !== null ? ` (${changePct > 0 ? '+' : ''}${pctLabel(changePct)})` : ''}
                  </span>
                </div>
              ) : undefined
            }
          >
            <LineTrend data={series} xKey="label" height={260} series={[{ key: 'value', label: `${labelOf(BODY_METRIC_LABELS, metric)} (${unit})`, color: '#F2A65A' }]} valueFormatter={(v) => `${v} ${unit}`} showLegend={false} />
          </ChartCard>

          {records.length === 0 ? (
            <EmptyState
              icon={<Ruler />}
              title="Sin registros corporales"
              description="Registra tu peso y tus medidas para seguir la evolución y ver cambios absolutos y porcentuales."
              action={
                <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
                  <Plus /> Nuevo registro
                </Button>
              }
            />
          ) : (
            <div>
              <h3 className="mb-2 text-sm font-semibold text-fg">Historial de registros</h3>
              <TableWrap>
                <THead>
                  <TR className="hover:bg-transparent">
                    <TH>Fecha</TH>
                    <TH>Peso ({weightUnit})</TH>
                    <TH>Cintura</TH>
                    <TH>Pecho</TH>
                    <TH>Brazo</TH>
                    <TH>Pierna</TH>
                    <TH>Cadera</TH>
                    <TH>Otras</TH>
                    <TH>Notas</TH>
                    <TH className="text-right">Acciones</TH>
                  </TR>
                </THead>
                <TBody>
                  {records.map((r) => (
                    <TR key={r.id}>
                      <TD className="whitespace-nowrap font-medium tabular-nums">{formatISODate(r.date)}</TD>
                      <TD className="tabular-nums">{r.weightKg !== null && r.weightKg !== undefined ? `${Math.round(unitFromKg(r.weightKg, weightUnit) * 10) / 10}` : '—'}</TD>
                      <TD className="tabular-nums">{r.waistCm ?? '—'}</TD>
                      <TD className="tabular-nums">{r.chestCm ?? '—'}</TD>
                      <TD className="tabular-nums">{r.armCm ?? '—'}</TD>
                      <TD className="tabular-nums">{r.legCm ?? '—'}</TD>
                      <TD className="tabular-nums">{r.hipCm ?? '—'}</TD>
                      <TD>
                        {Array.isArray(r.custom) && r.custom.length > 0 ? (
                          <span className="flex flex-wrap gap-1">
                            {r.custom.map((c: any, i: number) => (
                              <span key={i} className="rounded-md bg-elevated px-1.5 py-0.5 text-[10px] text-muted">
                                {c.label}: {c.valueCm}
                              </span>
                            ))}
                          </span>
                        ) : (
                          '—'
                        )}
                      </TD>
                      <TD className="max-w-[180px] truncate text-muted" title={r.notes ?? ''}>{r.notes || '—'}</TD>
                      <TD>
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="icon-sm" title="Editar" onClick={() => { setEditing(r); setFormOpen(true); }}>
                            <Pencil />
                          </Button>
                          <Button variant="ghost" size="icon-sm" title="Eliminar" className="hover:text-danger" onClick={() => setToDelete(r)}>
                            <Trash2 />
                          </Button>
                        </div>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </TableWrap>
            </div>
          )}
        </>
      )}

      <BodyFormDialog open={formOpen} onOpenChange={setFormOpen} record={editing} defaultDate={today} />
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="¿Eliminar este registro corporal?"
        description={toDelete ? `Se eliminarán las medidas del ${formatISODate(toDelete.date)}. Esta acción no se puede deshacer.` : ''}
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
        loading={remove.isPending}
      />
      <span className="sr-only">{numberOrNull('')}</span>
    </div>
  );
}
