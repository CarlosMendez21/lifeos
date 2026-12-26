import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Accessibility, Keyboard } from 'lucide-react';
import { useUiStore } from '@/stores/ui';
import { SHORTCUT_GROUPS } from '@/lib/shortcuts';
import { DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded-md border border-line bg-elevated px-1.5 py-0.5 text-[11px] font-medium text-fg whitespace-nowrap">{children}</kbd>;
}

/** «Atajos de teclado»: se abre con ? o F1 y desde la barra lateral y Configuración. */
export function ShortcutsDialog() {
  const open = useUiStore((s) => s.shortcutsOpen);
  const setOpen = useUiStore((s) => s.setShortcutsOpen);
  const navigate = useNavigate();

  return (
    <DialogContent
      open={open}
      onOpenChange={setOpen}
      title={
        <span className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <Keyboard className="size-4" />
          </span>
          Atajos de teclado
        </span>
      }
      description="Pulsa estas teclas en cualquier pantalla. No se activan mientras escribes en un campo."
      size="lg"
      footer={
        <>
          <Button
            variant="secondary"
            className="sm:mr-auto"
            onClick={() => {
              setOpen(false);
              navigate('/configuracion?tab=accesibilidad');
            }}
          >
            <Accessibility /> Ajustes de accesibilidad
          </Button>
          <Button onClick={() => setOpen(false)}>Cerrar</Button>
        </>
      }
    >
      <div className="grid gap-5 sm:grid-cols-2">
        {SHORTCUT_GROUPS.map((group) => (
          <section key={group.title} aria-label={group.title} className={group.title === 'Búsqueda y navegación' ? 'sm:row-span-2' : undefined}>
            <h3 className="type-label mb-2">{group.title}</h3>
            <ul className="space-y-1.5">
              {group.items.map((item) => (
                <li key={item.label} className="flex items-center justify-between gap-3 rounded-lg border border-line/50 bg-elevated/30 px-3 py-1.5">
                  <span className="text-[13px] text-fg">{item.label}</span>
                  <span className="flex shrink-0 items-center gap-1">
                    {item.keys.map((k) => (
                      <Kbd key={k}>{k}</Kbd>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <p className="mt-4 rounded-xl border border-line/60 bg-elevated/30 p-3 text-[11px] leading-relaxed text-muted">
        En <span className="font-medium text-fg">G → S</span> pulsa primero G y, en menos de un segundo, la letra. <span className="font-medium text-fg">Esc</span> cierra los diálogos. Con
        teclado puedes recorrer toda la interfaz con <span className="font-medium text-fg">Tab</span> y activar botones con <span className="font-medium text-fg">Enter</span> o la barra espaciadora.
      </p>
    </DialogContent>
  );
}
