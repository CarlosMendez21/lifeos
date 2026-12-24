import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, RotateCcw } from 'lucide-react';
import { DASHBOARD_WIDGETS } from '@lifeos/shared';
import type { WidgetConfig } from '@/lib/types';
import { DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, Switch } from '@/components/ui/form';
import { cn } from '@/lib/utils';

const SIZE_LABEL: Record<string, string> = { sm: 'Pequeña (1/3)', md: 'Mediana (1/2)', lg: 'Grande (2/3)', full: 'Completa' };

function defaultWidgets(): WidgetConfig[] {
  return DASHBOARD_WIDGETS.map((d, i) => ({ widgetKey: d.key, visible: true, order: i, size: d.key === 'kpis' ? 'full' : d.defaultSize }));
}

export function CustomizeDialog({
  open,
  onOpenChange,
  widgets,
  onSave,
  saving,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  widgets: WidgetConfig[];
  onSave: (widgets: WidgetConfig[]) => void;
  saving: boolean;
}) {
  const [list, setList] = useState<WidgetConfig[]>([]);

  useEffect(() => {
    if (!open) return;
    const defs = new Map(DASHBOARD_WIDGETS.map((d) => [d.key, d]));
    const merged: WidgetConfig[] = [];
    for (const d of DASHBOARD_WIDGETS) {
      const existing = widgets.find((w) => w.widgetKey === d.key);
      if (existing) merged.push({ widgetKey: d.key, visible: existing.visible, order: existing.order ?? merged.length, size: existing.size || (d.key === 'kpis' ? 'full' : d.defaultSize) });
      else merged.push({ widgetKey: d.key, visible: true, order: widgets.length + merged.length, size: d.key === 'kpis' ? 'full' : d.defaultSize });
    }
    merged.sort((a, b) => a.order - b.order);
    // Eliminar widgets obsoletos que ya no existan en las definiciones.
    setList(merged.filter((w) => defs.has(w.widgetKey)).map((w, i) => ({ ...w, order: i })));
  }, [open, widgets]);

  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= list.length) return;
    const next = [...list];
    [next[index], next[target]] = [next[target], next[index]];
    setList(next.map((w, i) => ({ ...w, order: i })));
  };

  const patch = (key: string, changes: Partial<WidgetConfig>) => {
    setList((prev) => prev.map((w) => (w.widgetKey === key ? { ...w, ...changes } : w)));
  };

  const main = list.filter((w) => DASHBOARD_WIDGETS.find((d) => d.key === w.widgetKey)?.area === 'main');
  const rail = list.filter((w) => DASHBOARD_WIDGETS.find((d) => d.key === w.widgetKey)?.area === 'rail');

  return (
    <DialogContent
      open={open}
      onOpenChange={onOpenChange}
      title="Personalizar dashboard"
      description="Elige qué widgets se muestran, su orden y su tamaño. Las preferencias se guardan en la base de datos."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={() => setList(defaultWidgets())}>
            <RotateCcw /> Restablecer
          </Button>
          <div className="flex-1" />
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancelar
          </Button>
          <Button onClick={() => onSave(list.map((w, i) => ({ ...w, order: i })))} loading={saving}>
            Guardar preferencias
          </Button>
        </>
      }
    >
      {[
        { title: 'Zona principal', items: main },
        { title: 'Columna lateral', items: rail },
      ].map((group) => (
        <div key={group.title} className="mb-4 last:mb-0">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">{group.title}</p>
          <ul className="space-y-1.5">
            {group.items.map((w) => {
              const def = DASHBOARD_WIDGETS.find((d) => d.key === w.widgetKey);
              if (!def) return null;
              const realIndex = list.findIndex((x) => x.widgetKey === w.widgetKey);
              const groupIndex = group.items.findIndex((x) => x.widgetKey === w.widgetKey);
              return (
                <li key={w.widgetKey} className={cn('flex flex-wrap items-center gap-2 rounded-xl border border-line/60 bg-elevated/30 px-3 py-2.5', !w.visible && 'opacity-60')}>
                  <div className="flex shrink-0 flex-col">
                    <button type="button" onClick={() => move(realIndex, -1)} disabled={groupIndex === 0 && false} className="rounded p-0.5 text-muted hover:bg-elevated hover:text-fg disabled:opacity-30" aria-label={`Subir ${def.label}`}>
                      <ArrowUp className="size-3.5" />
                    </button>
                    <button type="button" onClick={() => move(realIndex, 1)} className="rounded p-0.5 text-muted hover:bg-elevated hover:text-fg" aria-label={`Bajar ${def.label}`}>
                      <ArrowDown className="size-3.5" />
                    </button>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-fg">{def.label}</p>
                    <p className="truncate text-[11px] text-muted">{def.description}</p>
                  </div>
                  {def.resizable ? (
                    <Select value={w.size} onChange={(e) => patch(w.widgetKey, { size: e.target.value })} className="h-8 w-[150px] text-xs" aria-label={`Tamaño de ${def.label}`}>
                      {['sm', 'md', 'lg', 'full'].map((s) => (
                        <option key={s} value={s}>
                          {SIZE_LABEL[s]}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <span className="rounded-md bg-bg/50 px-2 py-1 text-[10px] text-muted">Tamaño fijo</span>
                  )}
                  <Switch checked={w.visible} onCheckedChange={(v) => patch(w.widgetKey, { visible: v })} aria-label={`Mostrar ${def.label}`} />
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </DialogContent>
  );
}
