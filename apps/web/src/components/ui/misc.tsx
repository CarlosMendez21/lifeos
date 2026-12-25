import * as React from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { cva, type VariantProps } from 'class-variance-authority';
import { Inbox, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

const badgeVariants = cva('inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium leading-4 whitespace-nowrap', {
  variants: {
    variant: {
      default: 'border-line bg-elevated text-fg',
      primary: 'border-primary/30 bg-primary/15 text-primary',
      secondary: 'border-secondary/30 bg-secondary/15 text-secondary',
      success: 'border-success/30 bg-success/15 text-success',
      warning: 'border-warning/30 bg-warning/15 text-warning',
      danger: 'border-danger/30 bg-danger/15 text-danger',
      info: 'border-info/30 bg-info/15 text-info',
      muted: 'border-line/70 bg-transparent text-muted',
    },
  },
  defaultVariants: { variant: 'default' },
});

export function Badge({ className, variant, ...props }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export const PRIORITY_VARIANT: Record<string, 'muted' | 'warning' | 'danger'> = { low: 'muted', medium: 'warning', high: 'danger' };

export function Progress({ value, color, className, trackClassName }: { value: number | null | undefined; color?: string; className?: string; trackClassName?: string }) {
  const pct = value === null || value === undefined || !Number.isFinite(value) ? 0 : Math.max(0, Math.min(100, value));
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-full bg-elevated', trackClassName)} role="progressbar" aria-valuenow={value ?? undefined} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn('progress-fill h-full rounded-full bg-primary transition-[width] duration-700 ease-smooth', className)} style={{ width: `${pct}%`, ...(color ? { backgroundColor: color } : {}) }} />
    </div>
  );
}

/** Indicador circular SVG. value = null se muestra como "—" (no aplicable). */
export function ProgressRing({
  value,
  size = 72,
  stroke = 7,
  color = 'rgb(var(--c-primary))',
  trackColor = 'rgb(var(--c-elevated))',
  children,
  className,
}: {
  value: number | null | undefined;
  size?: number;
  stroke?: number;
  color?: string;
  trackColor?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = value === null || value === undefined || !Number.isFinite(value) ? 0 : Math.max(0, Math.min(100, value));
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <div className={cn('relative inline-flex shrink-0 items-center justify-center', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={trackColor} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - ((mounted ? pct : 0) / 100) * c}
          style={{ transition: 'stroke-dashoffset 0.9s cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">{children}</div>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={cn('relative overflow-hidden rounded-lg bg-elevated/80', className)}>
      <span className="pointer-events-none absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/[0.06] to-transparent" />
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
  compact = false,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line/70 text-center', compact ? 'px-4 py-6' : 'px-6 py-10', className)}>
      <span className="flex size-11 items-center justify-center rounded-2xl bg-elevated/80 text-muted shadow-soft ring-1 ring-line/60 [&_svg]:size-5">{icon ?? <Inbox />}</span>
      <p className="text-sm font-medium text-fg">{title}</p>
      {description && <p className="max-w-sm text-xs leading-relaxed text-muted">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Tooltip({ content, children, side = 'top' }: { content: React.ReactNode; children: React.ReactNode; side?: 'top' | 'bottom' | 'left' | 'right' }) {
  if (!content) return <>{children}</>;
  return (
    <TooltipPrimitive.Provider delayDuration={180}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            side={side}
            sideOffset={6}
            className="z-[70] max-w-xs rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-xs leading-relaxed text-fg shadow-pop data-[state=delayed-open]:animate-pop-in data-[state=instant-open]:animate-pop-in"
          >
            {content}
            <TooltipPrimitive.Arrow className="fill-elevated" />
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}

export function InfoHint({ children }: { children: React.ReactNode }) {
  return (
    <Tooltip content={children}>
      <span className="inline-flex cursor-help items-center text-muted/70 transition-colors hover:text-muted" tabIndex={0} aria-label="Más información">
        <Info className="size-3.5" />
      </span>
    </Tooltip>
  );
}

export const Tabs = TabsPrimitive.Root;

export function TabsList({ className, ...props }: React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>) {
  return <TabsPrimitive.List className={cn('scrollbar-thin inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-line/70 bg-card/70 p-1 shadow-soft backdrop-blur', className)} {...props} />;
}

export function TabsTrigger({ className, ...props }: React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium text-muted transition-all duration-200 ease-smooth hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 data-[state=active]:bg-elevated data-[state=active]:text-fg data-[state=active]:shadow-soft data-[state=active]:ring-1 data-[state=active]:ring-white/[0.04] [&_svg]:size-3.5 [&_svg]:transition-colors data-[state=active]:[&_svg]:text-primary',
        className,
      )}
      {...props}
    />
  );
}

export function TabsContent({ className, ...props }: React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content className={cn('mt-4 animate-fade-in focus-visible:outline-none', className)} {...props} />;
}

export function PageHeader({ title, description, actions, icon, className }: { title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; icon?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="flex items-start gap-3">
        {icon && (
          <span className="mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/12 text-primary shadow-[0_10px_28px_-12px_rgb(var(--c-primary)/0.75)] ring-1 ring-inset ring-primary/25 [&_svg]:size-5" style={{ backgroundColor: 'rgb(var(--c-primary) / 0.12)' }}>
            {icon}
          </span>
        )}
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-fg sm:text-[27px]">{title}</h1>
          {description && <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Stat({ label, value, hint, icon, color, className }: { label: string; value: React.ReactNode; hint?: React.ReactNode; icon?: React.ReactNode; color?: string; className?: string }) {
  return (
    <div className={cn('rounded-xl border border-line/60 bg-elevated/40 px-3.5 py-3 transition-all duration-200 ease-smooth hover:border-primary/25 hover:bg-elevated/70', className)}>
      <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted">
        {icon && <span className="[&_svg]:size-3.5" style={color ? { color } : undefined}>{icon}</span>}
        {label}
      </div>
      <div className="mt-1 text-lg font-semibold tabular-nums text-fg">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-muted">{hint}</div>}
    </div>
  );
}

export function Separator({ className }: { className?: string }) {
  return <div className={cn('h-px w-full bg-line/60', className)} />;
}

export function LoadingBlock({ className }: { className?: string }) {
  return (
    <div className={cn('space-y-3', className)}>
      <Skeleton className="h-5 w-1/3" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
      <p className="font-medium">No se pudieron cargar los datos</p>
      <p className="mt-0.5 text-xs opacity-90">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="mt-2 rounded-md border border-danger/40 px-2.5 py-1 text-xs font-medium hover:bg-danger/15">
          Reintentar
        </button>
      )}
    </div>
  );
}
