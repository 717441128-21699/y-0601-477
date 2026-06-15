import { Inbox, FileSearch, ShoppingCart, Calendar } from 'lucide-react';
import { cn } from '@/lib/utils';
import Button from './Button';

type Variant = 'default' | 'search' | 'orders' | 'calendar';

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  variant?: Variant;
  action?: {
    label: string;
    onClick: () => void;
  };
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
  className?: string;
}

const variantIcons: Record<Variant, React.ReactNode> = {
  default: <Inbox className="w-12 h-12" />,
  search: <FileSearch className="w-12 h-12" />,
  orders: <ShoppingCart className="w-12 h-12" />,
  calendar: <Calendar className="w-12 h-12" />,
};

export default function EmptyState({
  title,
  description,
  icon,
  variant = 'default',
  action,
  secondaryAction,
  className,
}: EmptyStateProps) {
  const displayIcon = icon ?? variantIcons[variant];

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center',
        'py-16 px-6',
        className
      )}
    >
      <div className="mb-6 p-5 rounded-3xl bg-surface-50 text-surface-400 animate-fade-in">
        {displayIcon}
      </div>

      <h3 className="text-lg font-semibold text-surface-800 mb-2">
        {title}
      </h3>

      {description && (
        <p className="text-sm text-surface-500 max-w-md mb-6 leading-relaxed">
          {description}
        </p>
      )}

      {(action || secondaryAction) && (
        <div className="flex items-center gap-3 animate-slide-up">
          {secondaryAction && (
            <Button variant="outline" size="md" onClick={secondaryAction.onClick}>
              {secondaryAction.label}
            </Button>
          )}
          {action && (
            <Button variant="primary" size="md" onClick={action.onClick}>
              {action.label}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
