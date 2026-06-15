import { useEffect, useState } from 'react';
import { ArrowUp, ArrowDown } from 'lucide-react';
import { cn } from '@/lib/utils';

type ColorScheme = 'primary' | 'success' | 'warning' | 'danger';

interface StatCardProps {
  title: string;
  value: number | string;
  trend?: string;
  trendUp?: boolean;
  icon: React.ReactNode;
  colorScheme: ColorScheme;
  suffix?: string;
}

const colorSchemes: Record<ColorScheme, {
  iconBg: string;
  iconColor: string;
  gradient: string;
  trendColor: string;
  glow: string;
}> = {
  primary: {
    iconBg: 'bg-primary-100',
    iconColor: 'text-primary-600',
    gradient: 'from-primary-50/50 to-white',
    trendColor: 'text-primary-600',
    glow: 'shadow-[0_0_30px_rgba(10,37,64,0.08)]',
  },
  success: {
    iconBg: 'bg-success-100',
    iconColor: 'text-success-600',
    gradient: 'from-success-50/50 to-white',
    trendColor: 'text-success-600',
    glow: 'shadow-[0_0_30px_rgba(16,185,129,0.08)]',
  },
  warning: {
    iconBg: 'bg-warning-100',
    iconColor: 'text-warning-600',
    gradient: 'from-warning-50/50 to-white',
    trendColor: 'text-warning-600',
    glow: 'shadow-[0_0_30px_rgba(245,158,11,0.08)]',
  },
  danger: {
    iconBg: 'bg-danger-100',
    iconColor: 'text-danger-600',
    gradient: 'from-danger-50/50 to-white',
    trendColor: 'text-danger-600',
    glow: 'shadow-[0_0_30px_rgba(239,68,68,0.08)]',
  },
};

export default function StatCard({
  title,
  value,
  trend,
  trendUp,
  icon,
  colorScheme,
  suffix,
}: StatCardProps) {
  const [displayValue, setDisplayValue] = useState(value);
  const [animateKey, setAnimateKey] = useState(0);
  const scheme = colorSchemes[colorScheme];

  useEffect(() => {
    setDisplayValue(value);
    setAnimateKey((k) => k + 1);
  }, [value]);

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl p-6 bg-gradient-to-br',
        scheme.gradient,
        scheme.glow,
        'shadow-card transition-all duration-300 ease-out',
        'hover:-translate-y-1 hover:shadow-card-hover cursor-pointer'
      )}
    >
      <div className="absolute -top-10 -right-10 w-32 h-32 rounded-full opacity-10 blur-2xl bg-current"
        style={{ color: colorScheme === 'primary' ? '#0A2540' : colorScheme === 'success' ? '#10B981' : colorScheme === 'warning' ? '#F59E0B' : '#EF4444' }}
      />

      <div className="relative flex items-start justify-between mb-4">
        <div className={cn(
          'flex items-center justify-center w-12 h-12 rounded-xl',
          scheme.iconBg,
          scheme.iconColor
        )}>
          {icon}
        </div>
        <span className="text-sm font-medium text-surface-500">{title}</span>
      </div>

      <div
        key={animateKey}
        className="relative mb-4 animate-number-roll font-number"
      >
        <span className={cn(
          'text-3xl font-bold tracking-tight',
          colorScheme === 'primary' ? 'text-primary-700' :
          colorScheme === 'success' ? 'text-success-700' :
          colorScheme === 'warning' ? 'text-warning-700' :
          'text-danger-700'
        )}>
          {typeof displayValue === 'number'
            ? displayValue.toLocaleString('zh-CN')
            : displayValue}
        </span>
        {suffix && (
          <span className={cn(
            'ml-1 text-xl font-semibold',
            colorScheme === 'primary' ? 'text-primary-600' :
            colorScheme === 'success' ? 'text-success-600' :
            colorScheme === 'warning' ? 'text-warning-600' :
            'text-danger-600'
          )}>
            {suffix}
          </span>
        )}
      </div>

      {trend && (
        <div className="relative flex items-center gap-1.5">
          {trendUp !== undefined && (
            <>
              {trendUp ? (
                <ArrowUp className={cn('w-4 h-4', scheme.trendColor)} />
              ) : (
                <ArrowDown className={cn('w-4 h-4', scheme.trendColor)} />
              )}
            </>
          )}
          <span className={cn(
            'text-sm font-medium',
            trendUp !== undefined ? scheme.trendColor : 'text-surface-500'
          )}>
            {trend}
          </span>
        </div>
      )}
    </div>
  );
}
