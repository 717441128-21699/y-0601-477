import { cn } from '@/lib/utils';

type Variant = 'success' | 'warning' | 'danger' | 'primary' | 'info' | 'gray';

interface BadgeProps {
  text: string;
  variant?: Variant;
  className?: string;
}

const variants: Record<Variant, string> = {
  success: 'bg-success-100 text-success-700 border-success-200',
  warning: 'bg-warning-100 text-warning-700 border-warning-200',
  danger: 'bg-danger-100 text-danger-700 border-danger-200',
  primary: 'bg-primary-100 text-primary-700 border-primary-200',
  info: 'bg-accent-100 text-accent-700 border-accent-200',
  gray: 'bg-surface-100 text-surface-700 border-surface-200',
};

export default function Badge({ text, variant = 'primary', className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center',
        'px-3 py-1',
        'text-xs font-medium',
        'rounded-full border',
        'whitespace-nowrap',
        variants[variant],
        className
      )}
      style={{ fontSize: '12px', padding: '4px 12px' }}
    >
      {text}
    </span>
  );
}
