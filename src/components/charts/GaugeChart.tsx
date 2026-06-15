import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

interface GaugeChartProps {
  percent: number;
  size?: number;
  label?: string;
  thresholds?: {
    warnAt: number;
    dangerAt: number;
  };
  className?: string;
}

export default function GaugeChart({
  percent,
  size = 200,
  label,
  thresholds = { warnAt: 60, dangerAt: 85 },
  className,
}: GaugeChartProps) {
  const [animatedPercent, setAnimatedPercent] = useState(0);
  const clampedPercent = Math.max(0, Math.min(100, percent));

  useEffect(() => {
    const timer = setTimeout(() => setAnimatedPercent(clampedPercent), 50);
    return () => clearTimeout(timer);
  }, [clampedPercent]);

  const getColor = (p: number): string => {
    if (p >= thresholds.dangerAt) return '#EF4444';
    if (p >= thresholds.warnAt) return '#F59E0B';
    return '#10B981';
  };

  const getGradientColors = (p: number): [string, string] => {
    if (p >= thresholds.dangerAt) return ['#F87171', '#DC2626'];
    if (p >= thresholds.warnAt) return ['#FBBF24', '#D97706'];
    return ['#34D399', '#059669'];
  };

  const strokeWidth = size * 0.09;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (animatedPercent / 100) * circumference;
  const currentColor = getColor(clampedPercent);
  const [gradStart, gradEnd] = getGradientColors(clampedPercent);
  const gradientId = `gauge-gradient-${Math.random().toString(36).slice(2, 9)}`;

  return (
    <div className={cn('relative inline-flex flex-col items-center', className)}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={gradStart} />
            <stop offset="100%" stopColor={gradEnd} />
          </linearGradient>
        </defs>

        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#F1F5F9"
          strokeWidth={strokeWidth}
        />

        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{
            transition: 'stroke-dashoffset 1.2s cubic-bezier(0.4, 0, 0.2, 1), stroke 0.5s ease',
          }}
        />

        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius - strokeWidth * 0.5}
          fill="none"
          stroke={currentColor}
          strokeWidth={2}
          strokeDasharray="2 6"
          opacity={0.15}
        />
      </svg>

      <div
        className="absolute inset-0 flex flex-col items-center justify-center"
        style={{ padding: strokeWidth * 1.5 }}
      >
        <span
          className="font-number font-bold tracking-tight transition-all duration-500"
          style={{
            color: currentColor,
            fontSize: size * 0.2,
          }}
        >
          {animatedPercent.toFixed(0)}%
        </span>
        {label && (
          <span className="text-xs text-surface-500 mt-1 text-center leading-snug max-w-[80%]">
            {label}
          </span>
        )}
      </div>
    </div>
  );
}
