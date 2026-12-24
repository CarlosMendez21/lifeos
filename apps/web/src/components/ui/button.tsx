import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-[transform,background-color,border-color,color,box-shadow,filter] duration-200 ease-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-bg disabled:pointer-events-none disabled:opacity-50 active:scale-[0.97] [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-fg shadow-soft hover:-translate-y-px hover:bg-primary/90 hover:shadow-glow active:translate-y-0',
        secondary: 'border border-line bg-elevated text-fg hover:-translate-y-px hover:border-muted/30 hover:bg-line/60 active:translate-y-0',
        outline: 'border border-line bg-transparent text-fg hover:-translate-y-px hover:bg-elevated active:translate-y-0',
        ghost: 'text-muted hover:bg-elevated hover:text-fg',
        danger: 'border border-danger/30 bg-danger/15 text-danger hover:-translate-y-px hover:bg-danger/25 active:translate-y-0',
        success: 'border border-success/30 bg-success/15 text-success hover:-translate-y-px hover:bg-success/25 active:translate-y-0',
        link: 'text-primary underline-offset-4 hover:underline h-auto px-0',
      },
      size: {
        sm: 'h-8 px-3 text-xs rounded-lg',
        default: 'h-9 px-4',
        lg: 'h-11 px-5 text-[15px] rounded-xl',
        icon: 'h-9 w-9',
        'icon-sm': 'h-8 w-8',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild, loading, children, disabled, type, ...props }, ref) => {
    if (asChild) {
      return (
        <Slot ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props}>
          {children}
        </Slot>
      );
    }
    return (
      <button
        ref={ref}
        type={type ?? 'button'}
        className={cn(buttonVariants({ variant, size }), className)}
        disabled={disabled || loading}
        {...props}
      >
        {loading && <Loader2 className="animate-spin" />}
        {children}
      </button>
    );
  },
);
Button.displayName = 'Button';

export { buttonVariants };
