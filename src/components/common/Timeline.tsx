import { cn } from '@/lib/utils';

type Status = 'done' | 'active' | 'pending';

export interface TimelineItem {
  title: string;
  time: string;
  description?: string;
  status: Status;
  color?: string;
}

interface TimelineProps {
  items: TimelineItem[];
  className?: string;
}

const statusStyles: Record<Status, {
  dot: string;
  line: string;
  title: string;
  time: string;
  ring: string;
}> = {
  done: {
    dot: 'bg-success-500',
    line: 'bg-success-200',
    title: 'text-surface-800',
    time: 'text-surface-500',
    ring: 'ring-success-200',
  },
  active: {
    dot: 'bg-primary-500',
    line: 'bg-primary-200',
    title: 'text-primary-700',
    time: 'text-primary-600',
    ring: 'ring-primary-200 animate-pulse',
  },
  pending: {
    dot: 'bg-surface-300',
    line: 'bg-surface-200',
    title: 'text-surface-500',
    time: 'text-surface-400',
    ring: 'ring-surface-100',
  },
};

export default function Timeline({ items, className }: TimelineProps) {
  return (
    <div className={cn('relative', className)}>
      {items.map((item, index) => {
        const styles = statusStyles[item.status];
        const isLast = index === items.length - 1;

        return (
          <div key={index} className="relative flex gap-4 pb-6 last:pb-0">
            <div className="relative flex flex-col items-center">
              <div
                className={cn(
                  'relative z-10 flex items-center justify-center',
                  'w-4 h-4 rounded-full ring-4',
                  styles.dot,
                  styles.ring,
                  item.color && '!bg-[var(--dot-color)]'
                )}
                style={item.color ? ({ '--dot-color': item.color } as React.CSSProperties) : undefined}
              >
                {item.status === 'active' && (
                  <div className="w-2 h-2 rounded-full bg-white" />
                )}
              </div>

              {!isLast && (
                <div
                  className={cn(
                    'absolute top-4 left-1/2 -translate-x-1/2',
                    'w-0.5 flex-1 min-h-[40px]',
                    styles.line
                  )}
                  style={{ height: 'calc(100% - 16px)' }}
                />
              )}
            </div>

            <div className="flex-1 pb-1">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-1">
                <h4 className={cn('text-sm font-semibold', styles.title)}>
                  {item.title}
                </h4>
                <span className={cn('text-xs font-medium', styles.time)}>
                  {item.time}
                </span>
              </div>

              {item.description && (
                <p className={cn(
                  'text-sm leading-relaxed',
                  item.status === 'pending' ? 'text-surface-400' : 'text-surface-600'
                )}>
                  {item.description}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
