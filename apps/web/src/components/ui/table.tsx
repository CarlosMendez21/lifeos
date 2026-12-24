import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './button';

export function TableWrap({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={cn('scrollbar-thin overflow-x-auto rounded-xl border border-line/70 bg-card shadow-soft', className)}>
      <table className="w-full min-w-[560px] border-collapse text-sm">{children}</table>
    </div>
  );
}

export function THead({ children }: { children: React.ReactNode }) {
  return <thead className="border-b border-line/70 bg-elevated/30 text-left text-[11px] uppercase tracking-wide text-muted">{children}</thead>;
}

export function TH({ className, ...props }: React.ThHTMLAttributes<HTMLTableCellElement>) {
  return <th className={cn('whitespace-nowrap px-3.5 py-2.5 font-medium', className)} {...props} />;
}

export function TBody({ children }: { children: React.ReactNode }) {
  return <tbody className="divide-y divide-line/50">{children}</tbody>;
}

export function TR({ className, ...props }: React.HTMLAttributes<HTMLTableRowElement>) {
  return <tr className={cn('transition-colors duration-200 hover:bg-primary/[0.045]', className)} {...props} />;
}

export function TD({ className, ...props }: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn('px-3.5 py-2.5 align-middle text-fg', className)} {...props} />;
}

export function Pagination({
  page,
  totalPages,
  total,
  limit,
  onPage,
}: {
  page: number;
  totalPages: number;
  total: number;
  limit: number;
  onPage: (page: number) => void;
}) {
  if (total === 0) return null;
  const from = (page - 1) * limit + 1;
  const to = Math.min(total, page * limit);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 text-xs text-muted">
      <span>
        Mostrando <span className="font-medium text-fg">{from}</span>–<span className="font-medium text-fg">{to}</span> de <span className="font-medium text-fg">{total}</span>
      </span>
      <div className="flex items-center gap-1.5">
        <Button variant="ghost" size="icon-sm" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Página anterior">
          <ChevronLeft />
        </Button>
        <span className="px-1.5 tabular-nums">
          Página {page} de {Math.max(1, totalPages)}
        </span>
        <Button variant="ghost" size="icon-sm" disabled={page >= totalPages} onClick={() => onPage(page + 1)} aria-label="Página siguiente">
          <ChevronRight />
        </Button>
      </div>
    </div>
  );
}
