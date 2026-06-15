import { cn } from '@/lib/utils';

type ColorScheme = 'green' | 'yellow' | 'red';

interface ProgressBarProps {
  percent: number;
  colorScheme?: ColorScheme;
  showLabel?: boolean;
  height?: number;
  className?: string;
}

const gradients: Record<ColorScheme, string> = {
  green: 'bg-gradient-to-r from-success-400 to-success-600',
  yellow: 'bg-gradient-to-r from-warning-400 to-warning-600',
  red: 'bg-gradient-to-r from-danger-400 to-danger-600',
};

export default function ProgressBar({
  percent,
  colorScheme = 'green',
  showLabel = true,
  height = 8,
  className,
}: ProgressBarProps) {
  const clampedPercent = Math.max(0, Math.min(100, percent));

  return (
    <div className={cn('flex items-center gap-3 w-full', className)}>
      <div
        className="relative flex-1 overflow-hidden rounded-full bg-surface-100"
        style={{ height }}
      >
        <div
          className={cn(
            'h-full rounded-full transition-all duration-500 ease-out',
            gradients[colorScheme]
          )}
          style={{ width: `${clampedPercent}%` }}
        />
      </div>

      {showLabel && (
        <span className="shrink-0 text-sm font-medium font-number text-surface-700 min-w-[42px] text-right">
          {clampedPercent.toFixed(0)}%
        </span>
      )}
    </div>
  );
}
