import * as React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, MoreHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from './popover';

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('card-surface rounded-2xl border border-line/70 bg-card shadow-soft transition-[border-color,box-shadow] duration-300 ease-smooth', className)} {...props} />;
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex items-start justify-between gap-3 px-5 pt-5', className)} {...props} />;
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn('type-card-title', className)} {...props} />;
}

export interface CardMenuItem {
  label: string;
  icon?: React.ReactNode;
  to?: string;
  onClick?: () => void;
  danger?: boolean;
}

/** Menú de opciones estándar para la cabecera de una tarjeta (botón «⋯»). */
export function CardMenu({ items, label = 'Opciones de la tarjeta' }: { items: CardMenuItem[]; label?: string }) {
  if (items.length === 0) return null;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={label}
          title={label}
          className="flex size-7 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-elevated hover:text-fg"
        >
          <MoreHorizontal className="size-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-1.5">
        {items.map((item) => {
          const cls = cn(
            'flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors hover:bg-elevated [&_svg]:size-3.5',
            item.danger ? 'text-danger' : 'text-fg',
          );
          const content = (
            <>
              {item.icon && <span className="shrink-0 text-muted [&_svg]:size-3.5">{item.icon}</span>}
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
            </>
          );
          if (item.to) {
            return (
              <PopoverClose asChild key={item.label}>
                <Link to={item.to} className={cls}>
                  {content}
                </Link>
              </PopoverClose>
            );
          }
          return (
            <PopoverClose asChild key={item.label}>
              <button type="button" onClick={item.onClick} className={cls}>
                {content}
              </button>
            </PopoverClose>
          );
        })}
      </PopoverContent>
    </Popover>
  );
}

export function CardDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('mt-0.5 text-xs text-muted', className)} {...props} />;
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('px-5 pb-5 pt-3', className)} {...props} />;
}

export function CardFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex items-center gap-3 border-t border-line/60 px-5 py-3', className)} {...props} />;
}

export interface SectionCardProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  iconColor?: string;
  action?: React.ReactNode;
  to?: string;
  toLabel?: string;
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
  headerClassName?: string;
}

/** Tarjeta de sección con cabecera consistente: icono con color, título, descripción y acción. */
export function SectionCard({ title, description, icon, iconColor = 'rgb(var(--c-primary))', action, to, toLabel = 'Ver todo', children, className, contentClassName, headerClassName }: SectionCardProps) {
  return (
    <Card className={cn('group/sec flex flex-col overflow-hidden hover:border-line hover:shadow-lift', className)}>
      <div className={cn('flex items-start justify-between gap-3 px-5 pb-2 pt-4', headerClassName)}>
        <div className="flex min-w-0 items-center gap-2.5">
          {icon && (
            <span
              className="flex size-8 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset ring-white/[0.06] transition-transform duration-300 ease-spring group-hover/sec:scale-105 [&_svg]:size-[18px]"
              style={{ backgroundColor: `color-mix(in srgb, ${iconColor} 16%, transparent)`, color: iconColor }}
            >
              {icon}
            </span>
          )}
          <div className="min-w-0">
            <h3 className="type-card-title truncate">{title}</h3>
            {description && <p className="mt-0.5 truncate text-xs text-muted">{description}</p>}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {action}
          {to && (
            <Link to={to} className="group/link inline-flex items-center gap-0.5 rounded-md px-1.5 py-1 text-xs font-medium text-muted transition-colors hover:bg-elevated hover:text-fg">
              {toLabel}
              <ChevronRight className="size-3.5 transition-transform duration-200 group-hover/link:translate-x-0.5" />
            </Link>
          )}
        </div>
      </div>
      <div className={cn('flex-1 px-5 pb-5 pt-2', contentClassName)}>{children}</div>
    </Card>
  );
}
