import * as React from 'react';
import { useEffect, useMemo, useRef } from 'react';
import * as echarts from 'echarts';
import type { EChartsOption } from 'echarts';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartNoAxesColumn, type LucideIcon } from 'lucide-react';
import { startOfWeekISO, rangeDays, addDaysISO } from '@lifeos/shared';
import { cn, formatDateShort, formatISODate, weekdayShort } from '@/lib/utils';
import { Card } from '@/components/ui/card';
import { EmptyState, Skeleton } from '@/components/ui/misc';

export const AXIS_COLOR = '#94A6B2';
export const GRID_COLOR = 'rgba(148,166,178,0.14)';
export const TOOLTIP_BG = '#1D2B36';
export const TOOLTIP_BORDER = '#2B3A45';

function tooltipContent(labelFormatter?: (label: any) => React.ReactNode, valueFormatter?: (value: any, name?: string) => React.ReactNode) {
  return function ChartTooltip({ active, payload, label }: any) {
    if (!active || !payload || payload.length === 0) return null;
    return (
      <div className="rounded-xl border border-line bg-elevated/95 px-3 py-2 text-xs shadow-pop backdrop-blur">
        <p className="mb-1 font-medium text-fg">{labelFormatter ? labelFormatter(label) : label}</p>
        {payload.map((p: any, i: number) => (
          <div key={i} className="flex items-center gap-2 py-0.5">
            <span className="size-2 shrink-0 rounded-full" style={{ background: p.color || p.fill || p.stroke || '#16B8A6' }} />
            <span className="text-muted">{p.name}</span>
            <span className="ml-auto pl-4 font-semibold tabular-nums text-fg">{valueFormatter ? valueFormatter(p.value, p.name) : p.value}</span>
          </div>
        ))}
      </div>
    );
  };
}

function legendFormatter(value: string) {
  return <span style={{ color: 'rgb(var(--c-muted))', fontSize: 12 }}>{value}</span>;
}

export interface SeriesDef {
  key: string;
  label: string;
  color: string;
}

/** Minigráfico de línea (sparkline) para tarjetas KPI. SVG puro, sin ejes ni interacción. */
export function Sparkline({
  values,
  color = 'rgb(var(--c-primary))',
  height = 28,
  width = 92,
  className,
  ariaLabel,
}: {
  values: number[];
  color?: string;
  height?: number;
  width?: number;
  className?: string;
  ariaLabel?: string;
}) {
  const id = React.useId().replace(/:/g, '');
  const clean = values.filter((v) => typeof v === 'number' && Number.isFinite(v));
  if (clean.length < 2) return null;
  const pad = 3;
  const min = Math.min(...clean);
  const max = Math.max(...clean);
  const span = max - min || 1;
  const pts = clean.map((v, i) => [pad + (i / (clean.length - 1)) * (width - pad * 2), pad + (1 - (v - min) / span) * (height - pad * 2)] as const);
  const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  const area = `${line} L${pts[pts.length - 1][0].toFixed(1)} ${height} L${pts[0][0].toFixed(1)} ${height} Z`;
  const last = pts[pts.length - 1];
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      style={{ width, height }}
      className={cn('shrink-0 overflow-visible', className)}
      role={ariaLabel ? 'img' : undefined}
      aria-label={ariaLabel}
      aria-hidden={ariaLabel ? undefined : true}
    >
      <defs>
        <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.32} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#spark-${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r={2.2} fill={color} />
    </svg>
  );
}

interface SeriesChartProps {
  data: any[];
  xKey: string;
  series: SeriesDef[];
  height?: number;
  stackId?: string;
  xTickFormatter?: (value: any) => string;
  valueFormatter?: (value: any, name?: string) => React.ReactNode;
  tooltipLabelFormatter?: (label: any) => React.ReactNode;
  yDomain?: [number | 'auto' | string, number | 'auto' | string];
  showLegend?: boolean;
  horizontal?: boolean;
}

const commonAxis = {
  tickLine: false,
  axisLine: false,
  tick: { fill: 'rgb(var(--c-muted))', fontSize: 11 },
};

export function LineTrend({ data, xKey, series, height = 230, xTickFormatter, valueFormatter, tooltipLabelFormatter, yDomain, showLegend = true }: SeriesChartProps) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 6, right: 10, left: -14, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--c-border) / 0.45)" vertical={false} />
        <XAxis dataKey={xKey} {...commonAxis} tickFormatter={xTickFormatter} minTickGap={16} />
        <YAxis {...commonAxis} domain={yDomain as any} width={44} />
        <RTooltip content={tooltipContent(tooltipLabelFormatter, valueFormatter) as any} cursor={{ stroke: 'rgb(var(--c-border))' }} />
        {showLegend && <Legend formatter={legendFormatter} iconType="circle" iconSize={8} wrapperStyle={{ paddingTop: 8 }} />}
        {series.map((s) => (
          <Line key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2.4} dot={{ r: 2.5, strokeWidth: 0, fill: s.color }} activeDot={{ r: 4.5, strokeWidth: 0 }} connectNulls={false} animationDuration={800} animationEasing="ease-out" />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function AreaTrend({ data, xKey, series, height = 230, xTickFormatter, valueFormatter, tooltipLabelFormatter, yDomain, showLegend = true }: SeriesChartProps) {
  const id = React.useId().replace(/:/g, '');
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 6, right: 10, left: -14, bottom: 0 }}>
        <defs>
          {series.map((s, i) => (
            <linearGradient key={s.key} id={`${id}-${i}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity={0.38} />
              <stop offset="100%" stopColor={s.color} stopOpacity={0.02} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--c-border) / 0.45)" vertical={false} />
        <XAxis dataKey={xKey} {...commonAxis} tickFormatter={xTickFormatter} minTickGap={16} />
        <YAxis {...commonAxis} domain={yDomain as any} width={44} />
        <RTooltip content={tooltipContent(tooltipLabelFormatter, valueFormatter) as any} cursor={{ stroke: 'rgb(var(--c-border))' }} />
        {showLegend && <Legend formatter={legendFormatter} iconType="circle" iconSize={8} wrapperStyle={{ paddingTop: 8 }} />}
        {series.map((s, i) => (
          <Area key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2.2} fill={`url(#${id}-${i})`} dot={false} activeDot={{ r: 4, strokeWidth: 0 }} connectNulls={false} animationDuration={800} animationEasing="ease-out" />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function BarSeries({ data, xKey, series, height = 230, stackId, xTickFormatter, valueFormatter, tooltipLabelFormatter, showLegend = true, horizontal = false }: SeriesChartProps) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ top: 6, right: 10, left: horizontal ? 10 : -14, bottom: 0 }} barCategoryGap="28%">
        <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--c-border) / 0.45)" vertical={horizontal} horizontal={!horizontal} />
        {horizontal ? (
          <>
            <XAxis type="number" {...commonAxis} />
            <YAxis type="category" dataKey={xKey} {...commonAxis} width={110} tickFormatter={xTickFormatter} />
          </>
        ) : (
          <>
            <XAxis dataKey={xKey} {...commonAxis} tickFormatter={xTickFormatter} minTickGap={8} />
            <YAxis {...commonAxis} width={44} />
          </>
        )}
        <RTooltip content={tooltipContent(tooltipLabelFormatter, valueFormatter) as any} cursor={{ fill: 'rgb(var(--c-elevated) / 0.4)' }} />
        {showLegend && series.length > 1 && <Legend formatter={legendFormatter} iconType="circle" iconSize={8} wrapperStyle={{ paddingTop: 8 }} />}
        {series.map((s) => (
          <Bar key={s.key} dataKey={s.key} name={s.label} stackId={stackId} fill={s.color} radius={horizontal ? [0, 5, 5, 0] : [5, 5, 0, 0]} maxBarSize={horizontal ? 18 : 34} animationDuration={750} animationEasing="ease-out" />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export interface DonutDatum {
  name: string;
  value: number;
  color?: string;
}

export function DonutChart({
  data,
  height = 210,
  valueFormatter,
  centerLabel,
  centerValue,
  colors,
  showLegend = true,
}: {
  data: DonutDatum[];
  height?: number;
  valueFormatter?: (value: number, name: string) => React.ReactNode;
  centerLabel?: string;
  centerValue?: React.ReactNode;
  colors?: string[];
  showLegend?: boolean;
}) {
  const palette = colors ?? ['#16B8A6', '#F2A65A', '#38BDF8', '#34C98A', '#F5B942', '#EF6B73', '#A78BFA', '#F472B6', '#2DD4BF', '#FB923C'];
  const total = data.reduce((a, d) => a + (d.value || 0), 0);
  return (
    <div className="flex flex-col items-center gap-3 sm:flex-row">
      <div className="relative" style={{ width: height, height, flexShrink: 0, maxWidth: '100%' }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="66%" outerRadius="92%" paddingAngle={2} stroke="none" isAnimationActive animationDuration={800} animationEasing="ease-out">
              {data.map((d, i) => (
                <Cell key={d.name} fill={d.color || palette[i % palette.length]} />
              ))}
            </Pie>
            <RTooltip content={tooltipContent(undefined, (v: any, n: any) => (valueFormatter ? valueFormatter(Number(v), String(n)) : v)) as any} />
          </PieChart>
        </ResponsiveContainer>
        {(centerValue !== undefined || centerLabel) && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            {centerValue !== undefined && <div className="text-xl font-semibold tabular-nums text-fg">{centerValue}</div>}
            {centerLabel && <div className="mt-0.5 max-w-[90px] text-[11px] leading-tight text-muted">{centerLabel}</div>}
          </div>
        )}
      </div>
      {showLegend && (
        <ul className="scrollbar-thin max-h-[210px] w-full min-w-0 flex-1 space-y-1.5 overflow-y-auto pr-1 text-xs">
          {data.map((d, i) => (
            <li key={d.name} className="flex items-center gap-2">
              <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: d.color || palette[i % palette.length] }} />
              <span className="truncate text-muted" title={d.name}>
                {d.name}
              </span>
              <span className="ml-auto shrink-0 pl-2 font-medium tabular-nums text-fg">{valueFormatter ? valueFormatter(d.value, d.name) : d.value}</span>
              {total > 0 && <span className="w-10 shrink-0 text-right tabular-nums text-muted">{Math.round((d.value / total) * 100)} %</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ScatterPlot({
  points,
  xLabel,
  yLabel,
  height = 230,
  color = '#16B8A6',
  xTickFormatter,
  yTickFormatter,
}: {
  points: { x: number; y: number; label?: string }[];
  xLabel: string;
  yLabel: string;
  height?: number;
  color?: string;
  xTickFormatter?: (v: any) => string;
  yTickFormatter?: (v: any) => string;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ScatterChart margin={{ top: 10, right: 14, left: -8, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--c-border) / 0.45)" />
        <XAxis type="number" dataKey="x" name={xLabel} {...commonAxis} tickFormatter={xTickFormatter} domain={['auto', 'auto']} label={{ value: xLabel, position: 'insideBottom', offset: -2, fill: AXIS_COLOR, fontSize: 11 }} />
        <YAxis type="number" dataKey="y" name={yLabel} {...commonAxis} tickFormatter={yTickFormatter} width={42} domain={['auto', 'auto']} />
        <RTooltip
          cursor={{ strokeDasharray: '3 3', stroke: 'rgb(var(--c-border))' }}
          content={({ active, payload }: any) => {
            if (!active || !payload?.length) return null;
            const p = payload[0].payload;
            return (
              <div className="rounded-xl border border-line bg-elevated/95 px-3 py-2 text-xs shadow-pop">
                <p className="font-medium text-fg">{p.label ?? 'Registro'}</p>
                <p className="text-muted">
                  {xLabel}: <span className="font-semibold text-fg">{p.x}</span>
                </p>
                <p className="text-muted">
                  {yLabel}: <span className="font-semibold text-fg">{p.y}</span>
                </p>
              </div>
            );
          }}
        />
        <Scatter data={points} fill={color} fillOpacity={0.75} stroke={color} animationDuration={700} />
      </ScatterChart>
    </ResponsiveContainer>
  );
}

/** Envoltorio de Apache ECharts para visualizaciones avanzadas. */
export function EChart({ option, height = 280, className }: { option: EChartsOption; height?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    const chart = echarts.init(ref.current);
    chartRef.current = chart;
    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(ref.current);
    return () => {
      ro.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, []);
  useEffect(() => {
    chartRef.current?.setOption(
      {
        backgroundColor: 'transparent',
        textStyle: { fontFamily: 'Inter Variable, Inter, sans-serif' },
        animation: true,
        animationDuration: 800,
        animationDurationUpdate: 500,
        animationEasing: 'cubicOut',
        animationEasingUpdate: 'cubicOut',
        ...option,
      },
      true,
    );
  }, [option]);
  return <div ref={ref} className={className} style={{ width: '100%', height }} />;
}

export function ChartCard({
  title,
  description,
  icon: Icon,
  iconColor = 'rgb(var(--c-primary))',
  action,
  menu,
  loading,
  empty,
  emptyText = 'Sin datos en este período',
  emptyDescription = 'Registra información para ver la evolución aquí.',
  heightClass,
  children,
  className,
  footer,
  info,
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  iconColor?: string;
  action?: React.ReactNode;
  menu?: React.ReactNode;
  loading?: boolean;
  empty?: boolean;
  emptyText?: string;
  emptyDescription?: string;
  heightClass?: string;
  children: React.ReactNode;
  className?: string;
  footer?: React.ReactNode;
  info?: string;
}) {
  return (
    <Card className={cn('group/sec flex flex-col overflow-hidden hover:border-line hover:shadow-lift', className)}>
      <div className="flex flex-wrap items-start justify-between gap-2 px-5 pb-1 pt-4">
        <div className="flex min-w-[180px] flex-1 items-center gap-2.5">
          {Icon && (
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset ring-white/[0.06] transition-transform duration-300 ease-spring group-hover/sec:scale-105" style={{ backgroundColor: `color-mix(in srgb, ${iconColor} 16%, transparent)`, color: iconColor }}>
              <Icon className="size-[18px]" />
            </span>
          )}
          <div className="min-w-0">
            <h3 className="flex items-center gap-1.5 text-[15px] font-semibold leading-tight text-fg" title={info}>
              {title}
            </h3>
            {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
          </div>
        </div>
        {(action || menu) && (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
            {action}
            {menu}
          </div>
        )}
      </div>
      <div className={cn('flex-1 px-3 pb-4 pt-2 sm:px-4', heightClass)}>
        {loading ? (
          <div className="space-y-3 px-2 py-3">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-44 w-full" />
          </div>
        ) : empty ? (
          <div className="px-2 py-2">
            <EmptyState compact icon={<ChartNoAxesColumn />} title={emptyText} description={emptyDescription} />
          </div>
        ) : (
          <div className="animate-fade-in">{children}</div>
        )}
      </div>
      {footer && <div className="border-t border-line/50 px-5 py-2.5 text-xs text-muted">{footer}</div>}
    </Card>
  );
}

export interface HeatCell {
  date: string;
  ratio: number | null;
  completed?: number;
  scheduled?: number;
}

/** Calendario de actividad estilo GitHub. Cada columna es una semana (lunes a domingo). */
export function HeatCalendar({ cells, valueNoun = 'completados', maxWeeks }: { cells: HeatCell[]; valueNoun?: string; maxWeeks?: number }) {
  const { weeks, monthLabels } = useMemo(() => {
    if (cells.length === 0) return { weeks: [] as (HeatCell | null)[][], monthLabels: [] as { index: number; label: string }[] };
    const byDate = new Map(cells.map((c) => [c.date, c]));
    const first = cells[0].date;
    const last = cells[cells.length - 1].date;
    let start = startOfWeekISO(first, 1);
    const out: (HeatCell | null)[][] = [];
    const labels: { index: number; label: string }[] = [];
    let guard = 0;
    let lastMonth = '';
    while (start <= last && guard < 200) {
      const col: (HeatCell | null)[] = [];
      for (const d of rangeDays(start, addDaysISO(start, 6))) {
        col.push(d < first || d > last ? null : byDate.get(d) ?? { date: d, ratio: null });
      }
      const monthAtStart = start.slice(0, 7);
      const monthAtEnd = addDaysISO(start, 6).slice(0, 7);
      const labelMonth = monthAtStart !== monthAtEnd ? monthAtEnd : monthAtStart;
      if (labelMonth !== lastMonth) {
        labels.push({ index: out.length, label: formatDateShort(`${labelMonth}-01`).replace(/\s?\d+.*/, '') || formatDateShort(`${labelMonth}-01`) });
        lastMonth = labelMonth;
      }
      out.push(col);
      start = addDaysISO(start, 7);
      guard += 1;
    }
    const trimmed = maxWeeks && out.length > maxWeeks ? out.slice(out.length - maxWeeks) : out;
    return { weeks: trimmed, monthLabels: labels };
  }, [cells, maxWeeks]);

  const monthName = (date: string) => {
    try {
      return new Intl.DateTimeFormat('es-ES', { month: 'short', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`)).replace('.', '');
    } catch {
      return date.slice(5, 7);
    }
  };

  if (weeks.length === 0) return null;

  return (
    <div className="scrollbar-thin overflow-x-auto pb-1">
      <div className="inline-flex gap-1">
        <div className="mr-1 flex flex-col gap-1 pt-[18px] text-[10px] leading-[13px] text-muted">
          <span className="h-[13px]" />
          <span className="h-[13px]">Lun</span>
          <span className="h-[13px]" />
          <span className="h-[13px]">Mié</span>
          <span className="h-[13px]" />
          <span className="h-[13px]">Vie</span>
          <span className="h-[13px]" />
        </div>
        <div>
          <div className="flex h-[16px] gap-1">
            {weeks.map((col, i) => {
              const first = col.find((c) => c);
              const show = first && first.date.slice(8, 10) <= '07' && (i === 0 || weeks[i - 1]?.find((c) => c)?.date.slice(0, 7) !== first.date.slice(0, 7));
              return (
                <div key={i} className="w-[13px] text-[10px] leading-none text-muted">
                  {show && first ? monthName(first.date) : ''}
                </div>
              );
            })}
          </div>
          <div className="flex gap-1">
            {weeks.map((col, i) => (
              <div key={i} className="flex flex-col gap-1">
                {col.map((cell, j) => {
                  if (!cell) return <span key={j} className="size-[13px] rounded-[3px] bg-transparent" />;
                  const ratio = cell.ratio;
                  const bg = ratio === null ? 'rgb(var(--c-elevated) / 0.35)' : ratio <= 0 ? 'rgb(var(--c-elevated))' : `rgb(var(--c-primary) / ${(0.25 + 0.75 * Math.min(1, ratio)).toFixed(2)})`;
                  const tip =
                    ratio === null
                      ? `${formatISODate(cell.date)}: sin hábitos programados`
                      : `${formatISODate(cell.date)}: ${cell.completed ?? 0} de ${cell.scheduled ?? 0} ${valueNoun} (${Math.round(ratio * 100)} %)`;
                  return <span key={j} title={tip} className="size-[13px] rounded-[3px] transition-transform duration-200 hover:scale-125 hover:ring-1 hover:ring-white/25" style={{ backgroundColor: bg }} />;
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-2 flex items-center justify-end gap-1.5 text-[10px] text-muted">
        <span>Menos</span>
        {[0, 0.25, 0.5, 0.75, 1].map((r) => (
          <span key={r} className="size-[11px] rounded-[3px]" style={{ backgroundColor: r === 0 || r === 0.25 ? 'rgb(var(--c-elevated))' : `rgb(var(--c-primary) / ${r})` }} />
        ))}
        <span>Más</span>
      </div>
    </div>
  );
}

export function weekdayFormatter(iso: string): string {
  return weekdayShort(iso);
}
