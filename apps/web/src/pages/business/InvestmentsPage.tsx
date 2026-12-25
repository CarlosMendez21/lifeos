import { useEffect, useMemo, useState } from 'react';
import { Coins, Info, LineChart as LineChartIcon, Pencil, Plus, Trash2, TrendingUp, Wallet } from 'lucide-react';
import {
  CHART_COLORS,
  CURRENCIES,
  centsToNumber,
  formatCents,
  formatCentsCompact,
  INVESTMENT_CATEGORIES,
  INVESTMENT_CATEGORY_LABELS,
  INVESTMENT_TXN_TYPE_LABELS,
  INVESTMENT_TXN_TYPES,
  labelOf,
  parseAmountToCents,
} from '@lifeos/shared';
import { api } from '@/lib/api';
import { INVALIDATE, useApi, useApiMutation, buildQuery, useNewParam } from '@/lib/hooks';
import { useApp } from '@/lib/app-context';
import { cn, formatISODate, numOrNull } from '@/lib/utils';
import { EmptyState, ErrorState, PageHeader, Skeleton, Stat } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { ConfirmDialog, DialogContent } from '@/components/ui/dialog';
import { TableWrap, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { ChartCard, DonutChart } from '@/components/charts';

const TYPE_TONE: Record<string, string> = {
  buy: 'bg-info/15 text-info',
  sell: 'bg-warning/15 text-warning',
  dividend: 'bg-success/15 text-success',
};

const centsInput = (cents: number | null | undefined) => (cents !== null && cents !== undefined ? String(centsToNumber(cents)).replace('.', ',') : '');

function signedMoney(cents: number, fmt: (c: number) => string): string {
  return `${cents > 0 ? '+' : cents < 0 ? '−' : ''}${fmt(Math.abs(cents))}`;
}

function AssetDialog({ open, onOpenChange, asset, defaultCurrency }: { open: boolean; onOpenChange: (o: boolean) => void; asset: any | null; defaultCurrency: string }) {
  const [name, setName] = useState('');
  const [symbol, setSymbol] = useState('');
  const [category, setCategory] = useState('etf');
  const [currency, setCurrency] = useState(defaultCurrency);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setName(asset?.name ?? '');
    setSymbol(asset?.symbol ?? '');
    setCategory(asset?.category ?? 'etf');
    setCurrency(asset?.currency ?? defaultCurrency);
    setNotes(asset?.notes ?? '');
  }, [open, asset, defaultCurrency]);

  const save = useApiMutation(
    (payload: any) => (asset ? api.patch(`/api/investment-assets/${asset.id}`, payload) : api.post('/api/investment-assets', payload)),
    { invalidate: INVALIDATE.business, successMessage: asset ? 'Activo actualizado' : 'Activo creado', onSuccess: () => onOpenChange(false) },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('El nombre es obligatorio.');
    setError('');
    save.mutate({ name: name.trim(), symbol: symbol.trim() || null, category, currency, notes: notes.trim() || null });
  };

  return (
    <DialogContent
      open={open}
      onOpenChange={onOpenChange}
      title={asset ? 'Editar activo' : 'Nuevo activo'}
      description="Un activo es cualquier inversión que sigues manualmente (fondo, acción, ETF, cripto, inmueble…). LifeOS no descarga cotizaciones."
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button type="submit" form="asset-form" loading={save.isPending}>
            {asset ? 'Guardar cambios' : 'Crear activo'}
          </Button>
        </>
      }
    >
      <form id="asset-form" onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Nombre" required error={error}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej.: MSCI World UCITS ETF" maxLength={100} autoFocus />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Símbolo / ISIN" hint="Opcional">
            <Input value={symbol} onChange={(e) => setSymbol(e.target.value)} placeholder="Ej.: IWDA" maxLength={20} />
          </Field>
          <Field label="Categoría">
            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
              {INVESTMENT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {INVESTMENT_CATEGORY_LABELS[c]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Moneda del activo">
            <Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Notas" hint="Opcional">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={1000} placeholder="Broker, estrategia, horizonte…" />
        </Field>
      </form>
    </DialogContent>
  );
}

function OperationDialog({
  open,
  onOpenChange,
  txn,
  assets,
  today,
  defaultCurrency,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  txn: any | null;
  assets: any[];
  today: string;
  defaultCurrency: string;
}) {
  const [assetId, setAssetId] = useState('');
  const [date, setDate] = useState(today);
  const [type, setType] = useState('buy');
  const [quantity, setQuantity] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const [commissions, setCommissions] = useState('');
  const [currency, setCurrency] = useState(defaultCurrency);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setAssetId(txn?.assetId ?? assets[0]?.id ?? '');
    setDate(txn?.date ?? today);
    setType(txn?.type ?? 'buy');
    setQuantity(txn ? String(txn.quantity) : '');
    setUnitPrice(txn ? centsInput(txn.unitPriceCents) : '');
    setCommissions(txn ? centsInput(txn.commissionsCents ?? 0) : '');
    setCurrency(txn?.currency ?? assets.find((a) => a.id === (txn?.assetId ?? assets[0]?.id))?.currency ?? defaultCurrency);
    setNotes(txn?.notes ?? '');
  }, [open, txn, assets, today, defaultCurrency]);

  const save = useApiMutation(
    (payload: any) => (txn ? api.patch(`/api/investment-transactions/${txn.id}`, payload) : api.post('/api/investment-transactions', payload)),
    { invalidate: INVALIDATE.business, successMessage: txn ? 'Operación actualizada' : 'Operación registrada', onSuccess: () => onOpenChange(false) },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetId) return setError('Selecciona un activo. Si no tienes, crea uno primero.');
    const q = numOrNull(quantity) ?? 0;
    if ((type === 'buy' || type === 'sell') && !(q > 0)) return setError('La cantidad debe ser mayor que 0 en compras y ventas.');
    if (q < 0) return setError('La cantidad no puede ser negativa.');
    const price = parseAmountToCents(unitPrice);
    if (price === null || price < 0) return setError('El precio unitario no es un importe válido.');
    const fees = commissions.trim() === '' ? 0 : parseAmountToCents(commissions);
    if (fees === null || fees < 0) return setError('Las comisiones no son un importe válido.');
    setError('');
    save.mutate({ assetId, date, type, quantity: q, unitPriceCents: price, commissionsCents: fees, currency, notes: notes.trim() || null });
  };

  return (
    <DialogContent
      open={open}
      onOpenChange={onOpenChange}
      title={txn ? 'Editar operación' : 'Nueva operación'}
      description="Compra, venta o dividendo. El precio unitario es por unidad; en dividendos puedes usar cantidad 0 y poner el importe total como precio."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button type="submit" form="operation-form" loading={save.isPending}>
            {txn ? 'Guardar cambios' : 'Registrar operación'}
          </Button>
        </>
      }
    >
      <form id="operation-form" onSubmit={submit} className="space-y-4" noValidate>
        {assets.length === 0 && (
          <p className="rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">Primero crea un activo en la pestaña «Cartera» (botón «Nuevo activo»).</p>
        )}
        <div className="grid grid-cols-3 gap-2">
          {INVESTMENT_TXN_TYPES.map((t) => (
            <button key={t} type="button" onClick={() => setType(t)} className={cn('rounded-xl border px-3 py-2 text-sm font-medium transition-colors', type === t ? 'border-primary/50 bg-primary/12 text-primary' : 'border-line/70 bg-elevated/30 text-muted hover:text-fg')} style={type === t ? { backgroundColor: 'rgb(var(--c-primary) / 0.12)' } : undefined}>
              {INVESTMENT_TXN_TYPE_LABELS[t]}
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Activo" required>
            <Select
              value={assetId}
              onChange={(e) => {
                setAssetId(e.target.value);
                const a = assets.find((x) => x.id === e.target.value);
                if (a && !txn) setCurrency(a.currency ?? defaultCurrency);
              }}
            >
              <option value="">Selecciona…</option>
              {assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                  {a.symbol ? ` (${a.symbol})` : ''}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Fecha" required>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </Field>
          <Field label="Cantidad" hint={type === 'dividend' ? 'Opcional en dividendos: 0 = importe total' : 'Unidades compradas o vendidas • puede ser decimal'}>
            <Input type="number" step="any" min={0} value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="0" />
          </Field>
          <Field label={`Precio unitario (${currency})`} required>
            <Input inputMode="decimal" value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} placeholder="0,00" />
          </Field>
          <Field label={`Comisiones (${currency})`} hint="Opcional">
            <Input inputMode="decimal" value={commissions} onChange={(e) => setCommissions(e.target.value)} placeholder="0,00" />
          </Field>
          <Field label="Moneda de la operación">
            <Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Notas" hint="Opcional">
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Broker, motivo, referencia…" maxLength={1000} />
        </Field>
      </form>
    </DialogContent>
  );
}

function ValuationDialog({ open, onOpenChange, valuation, assets, today, defaultCurrency }: { open: boolean; onOpenChange: (o: boolean) => void; valuation: any | null; assets: any[]; today: string; defaultCurrency: string }) {
  const [assetId, setAssetId] = useState('');
  const [date, setDate] = useState(today);
  const [unitPrice, setUnitPrice] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setAssetId(valuation?.assetId ?? assets[0]?.id ?? '');
    setDate(valuation?.date ?? today);
    setUnitPrice(valuation ? centsInput(valuation.unitPriceCents) : '');
    setNotes(valuation?.notes ?? '');
  }, [open, valuation, assets, today]);

  const save = useApiMutation(
    (payload: any) => (valuation ? api.patch(`/api/investment-valuations/${valuation.id}`, payload) : api.post('/api/investment-valuations', payload)),
    { invalidate: INVALIDATE.business, successMessage: valuation ? 'Valoración actualizada' : 'Valoración registrada', onSuccess: () => onOpenChange(false) },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetId) return setError('Selecciona un activo.');
    const price = parseAmountToCents(unitPrice);
    if (price === null || price <= 0) return setError('Introduce un precio por unidad válido mayor que 0.');
    setError('');
    save.mutate({ assetId, date, unitPriceCents: price, notes: notes.trim() || null });
  };

  const asset = assets.find((a) => a.id === assetId);
  const cur = asset?.currency ?? defaultCurrency;

  return (
    <DialogContent
      open={open}
      onOpenChange={onOpenChange}
      title={valuation ? 'Editar valoración' : 'Nueva valoración manual'}
      description="Indica el precio por unidad que tú conoces (desde tu broker o fuente). LifeOS lo usa para calcular el valor de mercado y la plusvalía latente."
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button type="submit" form="valuation-form" loading={save.isPending}>
            {valuation ? 'Guardar cambios' : 'Guardar valoración'}
          </Button>
        </>
      }
    >
      <form id="valuation-form" onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Activo" required>
            <Select value={assetId} onChange={(e) => setAssetId(e.target.value)}>
              <option value="">Selecciona…</option>
              {assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Fecha" required>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </Field>
          <Field label={`Precio por unidad (${cur})`} required error={error}>
            <Input inputMode="decimal" value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} placeholder="0,00" />
          </Field>
          <Field label="Notas" hint="Opcional">
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} placeholder="Fuente, fecha del dato…" />
          </Field>
        </div>
        <p className="text-[11px] leading-relaxed text-muted">La valoración más reciente (por fecha) es la que se usa como último precio. No se inventan cotizaciones ni se convierten divisas.</p>
      </form>
    </DialogContent>
  );
}

export default function InvestmentsPage() {
  const { today, currency, locale } = useApp();
  const [newParam, clearNew] = useNewParam();
  const [tab, setTab] = useState<'portfolio' | 'operations' | 'valuations'>('portfolio');
  const [assetFilter, setAssetFilter] = useState('');
  const [assetOpen, setAssetOpen] = useState(false);
  const [assetEditing, setAssetEditing] = useState<any | null>(null);
  const [assetDelete, setAssetDelete] = useState<any | null>(null);
  const [opOpen, setOpOpen] = useState(false);
  const [opEditing, setOpEditing] = useState<any | null>(null);
  const [opDelete, setOpDelete] = useState<any | null>(null);
  const [valOpen, setValOpen] = useState(false);
  const [valEditing, setValEditing] = useState<any | null>(null);
  const [valDelete, setValDelete] = useState<any | null>(null);

  useEffect(() => {
    if (newParam) {
      setOpEditing(null);
      setOpOpen(true);
      clearNew();
    }
  }, [newParam, clearNew]);

  const portfolioQ = useApi<any>('/api/investments/portfolio');
  const opsQ = useApi<any>(`/api/investment-transactions${buildQuery({ limit: 300, assetId: assetFilter || undefined })}`);
  const valsQ = useApi<any>(`/api/investment-valuations${buildQuery({ limit: 300, assetId: assetFilter || undefined })}`);

  const assets: any[] = useMemo(() => portfolioQ.data?.assets ?? [], [portfolioQ.data]);
  const summary = portfolioQ.data?.summary ?? { costBasisCents: 0, marketValueCents: 0, valuedMarketValueCents: 0, unvaluedAssets: 0, unrealizedPnlCents: 0, realizedPnlCents: 0, dividendIncomeCents: 0, totalReturnCents: 0 };
  const ops: any[] = useMemo(() => opsQ.data?.items ?? [], [opsQ.data]);
  const vals: any[] = useMemo(() => valsQ.data?.items ?? [], [valsQ.data]);

  const fmt = (cents: number | null | undefined, cur?: string | null) => (cents === null || cents === undefined ? '—' : formatCents(cents, cur || currency, locale));
  const fmtCompact = (cents: number) => formatCentsCompact(cents, currency, locale);

  const removeAsset = useApiMutation((id: string) => api.delete(`/api/investment-assets/${id}`), { invalidate: INVALIDATE.business, successMessage: 'Activo eliminado', onSuccess: () => setAssetDelete(null) });
  const removeOp = useApiMutation((id: string) => api.delete(`/api/investment-transactions/${id}`), { invalidate: INVALIDATE.business, successMessage: 'Operación eliminada', onSuccess: () => setOpDelete(null) });
  const removeVal = useApiMutation((id: string) => api.delete(`/api/investment-valuations/${id}`), { invalidate: INVALIDATE.business, successMessage: 'Valoración eliminada', onSuccess: () => setValDelete(null) });

  const allocation = useMemo(
    () =>
      assets
        .filter((a) => a.position && a.position.quantity > 0)
        .map((a, i) => ({
          name: a.name,
          value: (a.position.marketValueCents ?? a.position.costBasisCents) / 100,
          color: CHART_COLORS[i % CHART_COLORS.length],
        }))
        .sort((a, b) => b.value - a.value),
    [assets],
  );

  const openOps = assets.filter((a) => a.position?.quantity > 0);

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Inversiones"
        description="Cartera personal con registro manual: operaciones, posiciones, valoraciones y rentabilidad calculada solo con tus datos."
        icon={<TrendingUp />}
        actions={
          <>
            <Button variant="secondary" onClick={() => { setAssetEditing(null); setAssetOpen(true); }}>
              <Plus /> Nuevo activo
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setValEditing(null);
                setValOpen(true);
              }}
            >
              <LineChartIcon /> Nueva valoración
            </Button>
            <Button
              onClick={() => {
                setOpEditing(null);
                setOpOpen(true);
              }}
            >
              <Plus /> Nueva operación
            </Button>
          </>
        }
      />

      {portfolioQ.isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-24 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      ) : portfolioQ.isError ? (
        <ErrorState message={(portfolioQ.error as any)?.message || 'Error al cargar la cartera'} onRetry={() => portfolioQ.refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <Stat
              label="Valor de mercado"
              value={fmt(summary.marketValueCents)}
              hint={summary.unvaluedAssets > 0 ? `${summary.unvaluedAssets} ${summary.unvaluedAssets === 1 ? 'activo' : 'activos'} sin valoración, a coste` : 'con valoraciones manuales'}
              icon={<Wallet />}
              color="#16B8A6"
            />
            <Stat label="Capital invertido" value={fmt(summary.costBasisCents)} hint="coste de las posiciones abiertas" icon={<Coins />} color="#38BDF8" />
            <Stat
              label="Plusvalía latente"
              value={<span className={summary.unrealizedPnlCents >= 0 ? 'text-success' : 'text-danger'}>{signedMoney(summary.unrealizedPnlCents, (c) => fmt(c))}</span>}
              hint="valor de mercado − coste (solo activos valorados)"
              icon={<TrendingUp />}
              color="#F2A65A"
            />
            <Stat
              label="Resultado realizado"
              value={<span className={summary.realizedPnlCents >= 0 ? 'text-success' : 'text-danger'}>{signedMoney(summary.realizedPnlCents, (c) => fmt(c))}</span>}
              hint="ventas: precio − coste medio − comisiones"
              icon={<TrendingUp />}
              color="#A78BFA"
            />
            <Stat label="Dividendos netos" value={fmt(summary.dividendIncomeCents)} hint="bruto − comisiones" icon={<Coins />} color="#34C98A" />
            <Stat
              label="Resultado total"
              value={<span className={summary.totalReturnCents >= 0 ? 'text-success' : 'text-danger'}>{signedMoney(summary.totalReturnCents, (c) => fmt(c))}</span>}
              hint="realizado + dividendos + latente"
              icon={<TrendingUp />}
              color="#F5B942"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['portfolio', 'Cartera y posiciones'],
                ['operations', `Operaciones (${opsQ.data?.total ?? 0})`],
                ['valuations', `Valoraciones (${valsQ.data?.total ?? 0})`],
              ] as const
            ).map(([key, label]) => (
              <button key={key} type="button" onClick={() => setTab(key)} className={cn('rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors', tab === key ? 'border-primary/40 bg-primary/10 text-primary' : 'border-line/70 bg-card text-muted hover:text-fg')}>
                {label}
              </button>
            ))}
            {tab !== 'portfolio' && (
              <Select value={assetFilter} onChange={(e) => setAssetFilter(e.target.value)} className="ml-auto h-9 w-full text-xs sm:w-[220px]" aria-label="Filtrar por activo">
                <option value="">Todos los activos</option>
                {assets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            )}
          </div>

          {assets.length === 0 ? (
            <EmptyState
              icon={<TrendingUp />}
              title="Tu cartera está vacía"
              description="Crea un activo, registra tus compras, ventas y dividendos, y añade valoraciones manuales cuando quieras. LifeOS calcula posición, precio medio y rentabilidad con tus datos, sin inventar cotizaciones."
              action={<Button onClick={() => { setAssetEditing(null); setAssetOpen(true); }}><Plus /> Crear mi primer activo</Button>}
            />
          ) : tab === 'portfolio' ? (
            <>
              <div className="grid grid-cols-12 gap-4">
                <div className="col-span-12 lg:col-span-5">
                  <ChartCard title="Distribución de la cartera" description="Valor de mercado (o coste si el activo aún no tiene valoración)" icon={Wallet} iconColor="#16B8A6" empty={allocation.length === 0} emptyText="Sin posiciones abiertas" emptyDescription="Registra operaciones de compra para abrir posiciones.">
                    <DonutChart data={allocation} height={190} centerLabel="valor total" centerValue={fmtCompact(summary.marketValueCents)} valueFormatter={(v) => fmtCompact(Math.round(v * 100))} />
                  </ChartCard>
                </div>
                <div className="col-span-12 lg:col-span-7">
                  <div className="h-full rounded-2xl border border-line/70 bg-card p-5 shadow-soft">
                    <h3 className="flex items-center gap-2 text-[15px] font-semibold text-fg">
                      <Info className="size-4 text-primary" /> Cómo se calculan los resultados
                    </h3>
                    <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-muted">
                      <li><span className="font-medium text-fg">Precio medio:</span> método del precio medio ponderado. Las compras suman cantidad y coste (precio × unidades + comisiones).</li>
                      <li><span className="font-medium text-fg">Ventas:</span> resultado realizado = unidades × (precio − coste medio) − comisiones. El coste medio no cambia al vender.</li>
                      <li><span className="font-medium text-fg">Valoración:</span> se usa el último precio manual por fecha. Sin valoración, el valor de mercado es «—» y la plusvalía latente no se calcula.</li>
                      <li><span className="font-medium text-fg">Rentabilidad total %:</span> resultado total (realizado + dividendos + latente) ÷ coste histórico de todas las unidades compradas × 100.</li>
                      <li>Las divisas distintas a la del activo no se convierten: se muestra un aviso en el activo. No hay cotizaciones automáticas ni recomendaciones.</li>
                    </ul>
                  </div>
                </div>
              </div>

              <TableWrap>
                <THead>
                  <TR className="hover:bg-transparent">
                    <TH>Activo</TH>
                    <TH>Cantidad</TH>
                    <TH>Precio medio</TH>
                    <TH>Coste</TH>
                    <TH>Última valoración</TH>
                    <TH>Valor mercado</TH>
                    <TH>Latente</TH>
                    <TH>Resultado total</TH>
                    <TH>Rentabilidad</TH>
                    <TH className="text-right">Acciones</TH>
                  </TR>
                </THead>
                <TBody>
                  {assets.map((a) => {
                    const p = a.position ?? {};
                    const cur = a.currency ?? currency;
                    const money = (c: number | null | undefined) => (c === null || c === undefined ? '—' : fmt(c, cur));
                    const pct = p.totalReturnPct;
                    return (
                      <TR key={a.id}>
                        <TD>
                          <p className="font-medium text-fg">{a.name}</p>
                          <p className="text-[11px] text-muted">
                            {labelOf(INVESTMENT_CATEGORY_LABELS, a.category)}
                            {a.symbol ? ` · ${a.symbol}` : ''} · {cur}
                          </p>
                          {Array.isArray(p.warnings) && p.warnings.length > 0 && (
                            <ul className="mt-1 space-y-0.5">
                              {p.warnings.map((w: string, i: number) => (
                                <li key={i} className="text-[10px] font-medium text-warning">Aviso: {w}</li>
                              ))}
                            </ul>
                          )}
                        </TD>
                        <TD className="tabular-nums">{p.quantity ?? 0}</TD>
                        <TD className="whitespace-nowrap tabular-nums">{p.quantity > 0 ? money(p.avgCostCents) : '—'}</TD>
                        <TD className="whitespace-nowrap tabular-nums">{money(p.costBasisCents ?? 0)}</TD>
                        <TD className="whitespace-nowrap">
                          {p.lastPriceCents !== null && p.lastPriceCents !== undefined ? (
                            <>
                              <span className="tabular-nums text-fg">{money(p.lastPriceCents)}</span>
                              <span className="block text-[10px] text-muted">{p.lastValuationDate ? formatISODate(p.lastValuationDate) : ''}</span>
                            </>
                          ) : (
                            <span className="text-xs text-muted">Sin valoración</span>
                          )}
                        </TD>
                        <TD className="whitespace-nowrap tabular-nums font-medium">{p.marketValueCents === null || p.marketValueCents === undefined ? <span className="text-xs font-normal text-muted">—</span> : money(p.marketValueCents)}</TD>
                        <TD className={cn('whitespace-nowrap tabular-nums', p.unrealizedPnlCents === null || p.unrealizedPnlCents === undefined ? 'text-muted' : p.unrealizedPnlCents >= 0 ? 'text-success' : 'text-danger')}>
                          {p.unrealizedPnlCents === null || p.unrealizedPnlCents === undefined ? '—' : signedMoney(p.unrealizedPnlCents, money)}
                        </TD>
                        <TD className={cn('whitespace-nowrap font-medium tabular-nums', (p.totalReturnCents ?? 0) >= 0 ? 'text-success' : 'text-danger')}>{signedMoney(p.totalReturnCents ?? 0, money)}</TD>
                        <TD className={cn('whitespace-nowrap tabular-nums', pct === null || pct === undefined ? 'text-muted' : pct >= 0 ? 'text-success' : 'text-danger')}>{pct === null || pct === undefined ? '—' : `${pct > 0 ? '+' : ''}${pct.toFixed(1)} %`}</TD>
                        <TD>
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="icon-sm" title="Editar activo" onClick={() => { setAssetEditing(a); setAssetOpen(true); }}>
                              <Pencil />
                            </Button>
                            <Button variant="ghost" size="icon-sm" title="Eliminar activo" className="hover:text-danger" onClick={() => setAssetDelete(a)}>
                              <Trash2 />
                            </Button>
                          </div>
                        </TD>
                      </TR>
                    );
                  })}
                </TBody>
              </TableWrap>
              {openOps.length === 0 && (
                <p className="text-[11px] text-muted">Aún no hay posiciones abiertas. Usa «Nueva operación» para registrar tu primera compra.</p>
              )}
            </>
          ) : tab === 'operations' ? (
            ops.length === 0 ? (
              <EmptyState icon={<Coins />} title="Sin operaciones registradas" description="Registra compras, ventas y dividendos para construir el historial y calcular tus posiciones." action={<Button onClick={() => { setOpEditing(null); setOpOpen(true); }}><Plus /> Nueva operación</Button>} />
            ) : (
              <TableWrap>
                <THead>
                  <TR className="hover:bg-transparent">
                    <TH>Fecha</TH>
                    <TH>Activo</TH>
                    <TH>Tipo</TH>
                    <TH>Cantidad</TH>
                    <TH>Precio unitario</TH>
                    <TH>Comisiones</TH>
                    <TH>Importe</TH>
                    <TH>Notas</TH>
                    <TH className="text-right">Acciones</TH>
                  </TR>
                </THead>
                <TBody>
                  {ops.map((t) => {
                    const cur = t.currency || t.asset?.currency || currency;
                    const money = (c: number) => fmt(c, cur);
                    const gross = t.quantity > 0 ? t.quantity * t.unitPriceCents : t.unitPriceCents;
                    const cash = t.type === 'buy' ? gross + (t.commissionsCents ?? 0) : t.type === 'sell' ? gross - (t.commissionsCents ?? 0) : gross - (t.commissionsCents ?? 0);
                    return (
                      <TR key={t.id}>
                        <TD className="whitespace-nowrap tabular-nums">{formatISODate(t.date)}</TD>
                        <TD>
                          <p className="font-medium text-fg">{t.asset?.name ?? '—'}</p>
                          {t.asset?.symbol && <p className="text-[11px] text-muted">{t.asset.symbol}</p>}
                        </TD>
                        <TD>
                          <span className={cn('rounded-md px-2 py-0.5 text-[11px] font-medium', TYPE_TONE[t.type] ?? 'bg-elevated text-muted')}>{labelOf(INVESTMENT_TXN_TYPE_LABELS, t.type)}</span>
                        </TD>
                        <TD className="tabular-nums">{t.quantity}</TD>
                        <TD className="whitespace-nowrap tabular-nums">{money(t.unitPriceCents)}</TD>
                        <TD className="whitespace-nowrap tabular-nums">{money(t.commissionsCents ?? 0)}</TD>
                        <TD className={cn('whitespace-nowrap font-medium tabular-nums', t.type === 'buy' ? 'text-danger' : 'text-success')}>
                          {t.type === 'buy' ? '−' : '+'}
                          {money(Math.abs(cash))}
                        </TD>
                        <TD className="max-w-[200px] truncate text-xs text-muted" title={t.notes ?? ''}>{t.notes || '—'}</TD>
                        <TD>
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="icon-sm" title="Editar operación" onClick={() => { setOpEditing(t); setOpOpen(true); }}>
                              <Pencil />
                            </Button>
                            <Button variant="ghost" size="icon-sm" title="Eliminar operación" className="hover:text-danger" onClick={() => setOpDelete(t)}>
                              <Trash2 />
                            </Button>
                          </div>
                        </TD>
                      </TR>
                    );
                  })}
                </TBody>
              </TableWrap>
            )
          ) : vals.length === 0 ? (
            <EmptyState icon={<LineChartIcon />} title="Sin valoraciones manuales" description="Añade el precio por unidad que conoces para calcular el valor de mercado y la plusvalía latente de tus posiciones." action={<Button onClick={() => { setValEditing(null); setValOpen(true); }}><Plus /> Nueva valoración</Button>} />
          ) : (
            <TableWrap>
              <THead>
                <TR className="hover:bg-transparent">
                  <TH>Fecha</TH>
                  <TH>Activo</TH>
                  <TH>Precio por unidad</TH>
                  <TH>Notas</TH>
                  <TH className="text-right">Acciones</TH>
                </TR>
              </THead>
              <TBody>
                {vals.map((v) => {
                  const asset = assets.find((a) => a.id === v.assetId);
                  const cur = asset?.currency ?? currency;
                  return (
                    <TR key={v.id}>
                      <TD className="whitespace-nowrap tabular-nums">{formatISODate(v.date)}</TD>
                      <TD className="font-medium">{v.asset?.name ?? asset?.name ?? '—'}</TD>
                      <TD className="whitespace-nowrap tabular-nums">{fmt(v.unitPriceCents, cur)}</TD>
                      <TD className="max-w-[280px] truncate text-xs text-muted" title={v.notes ?? ''}>{v.notes || '—'}</TD>
                      <TD>
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="icon-sm" title="Editar valoración" onClick={() => { setValEditing(v); setValOpen(true); }}>
                            <Pencil />
                          </Button>
                          <Button variant="ghost" size="icon-sm" title="Eliminar valoración" className="hover:text-danger" onClick={() => setValDelete(v)}>
                            <Trash2 />
                          </Button>
                        </div>
                      </TD>
                    </TR>
                  );
                })}
              </TBody>
            </TableWrap>
          )}
        </>
      )}

      <AssetDialog open={assetOpen} onOpenChange={setAssetOpen} asset={assetEditing} defaultCurrency={currency} />
      <OperationDialog open={opOpen} onOpenChange={setOpOpen} txn={opEditing} assets={assets} today={today} defaultCurrency={currency} />
      <ValuationDialog open={valOpen} onOpenChange={setValOpen} valuation={valEditing} assets={assets} today={today} defaultCurrency={currency} />
      <ConfirmDialog
        open={!!assetDelete}
        onOpenChange={(o) => !o && setAssetDelete(null)}
        title="¿Eliminar este activo?"
        description={assetDelete ? `Se eliminará «${assetDelete.name}» junto con todas sus operaciones y valoraciones. Esta acción no se puede deshacer.` : ''}
        onConfirm={() => assetDelete && removeAsset.mutate(assetDelete.id)}
        loading={removeAsset.isPending}
      />
      <ConfirmDialog
        open={!!opDelete}
        onOpenChange={(o) => !o && setOpDelete(null)}
        title="¿Eliminar esta operación?"
        description={opDelete ? `Se eliminará la operación de ${labelOf(INVESTMENT_TXN_TYPE_LABELS, opDelete.type).toLowerCase()} del ${formatISODate(opDelete.date)} sobre ${opDelete.asset?.name ?? 'el activo'}. Las posiciones se recalcularán.` : ''}
        onConfirm={() => opDelete && removeOp.mutate(opDelete.id)}
        loading={removeOp.isPending}
      />
      <ConfirmDialog
        open={!!valDelete}
        onOpenChange={(o) => !o && setValDelete(null)}
        title="¿Eliminar esta valoración?"
        description={valDelete ? `Se eliminará la valoración del ${formatISODate(valDelete.date)}. Si era la última, el activo volverá a mostrarse sin valoración.` : ''}
        onConfirm={() => valDelete && removeVal.mutate(valDelete.id)}
        loading={removeVal.isPending}
      />
    </div>
  );
}
