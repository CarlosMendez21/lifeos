import * as React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('card-surface rounded-2xl border border-line/70 bg-card shadow-soft transition-[border-color,box-shadow] duration-300 ease-smooth', className)} {...props} />;
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex items-start justify-between gap-3 px-5 pt-5', className)} {...props} />;
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn('text-[15px] font-semibold leading-tight text-fg', className)} {...props} />;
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
            <h3 className="truncate text-[15px] font-semibold leading-tight text-fg">{title}</h3>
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
