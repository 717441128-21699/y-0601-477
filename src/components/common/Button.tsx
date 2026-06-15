import { cn } from '@/lib/utils';

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  children: React.ReactNode;
  icon?: React.ReactNode;
}

const variants: Record<Variant, string> = {
  primary: cn(
    'bg-gradient-primary text-white border-transparent',
    'hover:shadow-glow-accent hover:-translate-y-0.5',
    'active:translate-y-0 active:shadow-none'
  ),
  secondary: cn(
    'bg-surface-100 text-surface-700 border-surface-200',
    'hover:bg-surface-200 hover:border-surface-300',
    'active:bg-surface-300'
  ),
  outline: cn(
    'bg-transparent text-primary-600 border-primary-200',
    'hover:bg-primary-50 hover:border-primary-300',
    'active:bg-primary-100'
  ),
  ghost: cn(
    'bg-transparent text-surface-600 border-transparent',
    'hover:bg-surface-100 hover:text-surface-800',
    'active:bg-surface-200'
  ),
  danger: cn(
    'bg-danger-500 text-white border-transparent',
    'hover:bg-danger-600 hover:shadow-glow-danger hover:-translate-y-0.5',
    'active:translate-y-0 active:shadow-none active:bg-danger-700'
  ),
};

const sizes: Record<Size, string> = {
  sm: 'h-8 px-3 text-sm gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-12 px-6 text-base gap-2.5',
};

export default function Button({
  variant = 'primary',
  size = 'md',
  children,
  icon,
  className,
  disabled,
  onClick,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center',
        'font-medium rounded-xl border',
        'transition-all duration-200 ease-out',
        'focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-400',
        'disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-none',
        variants[variant],
        sizes[size],
        className
      )}
      disabled={disabled}
      onClick={onClick}
      {...props}
    >
      {icon && <span className="shrink-0">{icon}</span>}
      <span>{children}</span>
    </button>
  );
}
