import * as React from 'react';
import * as CheckboxPrimitive from '@radix-ui/react-checkbox';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import { Check, ChevronDown } from 'lucide-react';
import { CHART_COLORS } from '@lifeos/shared';
import { cn } from '@/lib/utils';

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn('text-xs font-medium text-muted', className)} {...props} />;
}

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'flex h-9 w-full rounded-lg border border-line bg-bg/50 px-3 text-sm text-fg shadow-[inset_0_1px_2px_rgb(0_0_0/0.18)] transition-[border-color,box-shadow,background-color] duration-200 ease-smooth placeholder:text-muted/60 hover:border-muted/40 focus-visible:border-primary/70 focus-visible:bg-bg/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-danger/70',
      className,
    )}
    {...props}
  />
));
Input.displayName = 'Input';

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, rows = 3, ...props }, ref) => (
  <textarea
    ref={ref}
    rows={rows}
    className={cn(
      'flex w-full resize-y rounded-lg border border-line bg-bg/50 px-3 py-2 text-sm text-fg shadow-[inset_0_1px_2px_rgb(0_0_0/0.18)] transition-[border-color,box-shadow,background-color] duration-200 ease-smooth placeholder:text-muted/60 hover:border-muted/40 focus-visible:border-primary/70 focus-visible:bg-bg/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-danger/70',
      className,
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, children, ...props }, ref) => (
  <div className="relative">
    <select
      ref={ref}
      className={cn(
        'h-9 w-full appearance-none rounded-lg border border-line bg-bg/50 pl-3 pr-8 text-sm text-fg shadow-[inset_0_1px_2px_rgb(0_0_0/0.18)] transition-[border-color,box-shadow,background-color] duration-200 ease-smooth hover:border-muted/40 focus-visible:border-primary/70 focus-visible:bg-bg/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-danger/70',
        className,
      )}
      {...props}
    >
      {children}
    </select>
    <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
  </div>
));
Select.displayName = 'Select';

export function Field({
  label,
  htmlFor,
  error,
  hint,
  required,
  className,
  children,
}: {
  label?: string;
  htmlFor?: string;
  error?: string | null;
  hint?: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const autoId = React.useId();
  let child = children;
  let childId: string | undefined;
  if (React.isValidElement(children) && (children.type === Input || children.type === Textarea || children.type === Select)) {
    const existingId = (children.props as { id?: string }).id;
    childId = existingId ?? autoId;
    if (!existingId) child = React.cloneElement(children as React.ReactElement<{ id?: string }>, { id: autoId });
  }
  const labelFor = htmlFor ?? childId;
  return (
    <div className={cn('space-y-1.5', className)}>
      {(label || hint) && (
        <div className="flex items-center justify-between gap-2">
          {label ? (
            <Label htmlFor={labelFor}>
              {label}
              {required && <span className="text-danger"> *</span>}
            </Label>
          ) : (
            <span />
          )}
          {hint && <span className="text-[11px] text-muted/80">{hint}</span>}
        </div>
      )}
      {child}
      {error && (
        <p className="text-xs font-medium text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export const Checkbox = React.forwardRef<
  React.ElementRef<typeof CheckboxPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>
>(({ className, ...props }, ref) => (
  <CheckboxPrimitive.Root
    ref={ref}
    className={cn(
      'peer size-[18px] shrink-0 rounded-md border border-line bg-bg/50 transition-all duration-200 ease-smooth hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-fg data-[state=checked]:shadow-[0_0_0_3px_rgb(var(--c-primary)/0.18)]',
      className,
    )}
    {...props}
  >
    <CheckboxPrimitive.Indicator className="flex animate-check-pop items-center justify-center">
      <Check className="size-3.5" strokeWidth={3} />
    </CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>
));
Checkbox.displayName = 'Checkbox';

export const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>
>(({ className, ...props }, ref) => (
  <SwitchPrimitive.Root
    ref={ref}
    className={cn(
      'peer inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-transparent bg-line transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=checked]:shadow-[0_0_0_3px_rgb(var(--c-primary)/0.18)]',
      className,
    )}
    {...props}
  >
    <SwitchPrimitive.Thumb className="pointer-events-none block size-4 rounded-full bg-fg shadow-sm transition-transform duration-200 ease-spring data-[state=checked]:translate-x-4 data-[state=unchecked]:translate-x-0.5 data-[state=checked]:bg-primary-fg" />
  </SwitchPrimitive.Root>
));
Switch.displayName = 'Switch';

export function ColorPicker({ value, onChange, colors = CHART_COLORS.slice(0, 8) }: { value: string; onChange: (color: string) => void; colors?: string[] }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {colors.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={`Color ${c}`}
          onClick={() => onChange(c)}
          className={cn('size-7 rounded-lg border-2 transition-[transform,border-color,box-shadow] duration-200 ease-spring hover:scale-110', value.toLowerCase() === c.toLowerCase() ? 'scale-110 border-fg shadow-[0_0_0_3px_rgb(var(--c-fg)/0.12)]' : 'border-transparent')}
          style={{ backgroundColor: c }}
        />
      ))}
      <label className="relative inline-flex size-7 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-dashed border-line text-[10px] text-muted" title="Color personalizado">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 size-full opacity-0" />
        <span className="pointer-events-none">+</span>
      </label>
    </div>
  );
}
