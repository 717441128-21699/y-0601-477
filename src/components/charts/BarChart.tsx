import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  type ChartOptions,
  type ChartData,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { cn } from '@/lib/utils';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

interface BarChartProps {
  labels: string[];
  datasets: {
    label: string;
    data: number[];
  }[];
  title?: string;
  height?: number;
  className?: string;
}

export default function BarChart({
  labels,
  datasets,
  title,
  height = 320,
  className,
}: BarChartProps) {
  const gradientColors = [
    { start: 'rgba(10, 37, 64, 0.9)', end: 'rgba(0, 212, 255, 0.7)' },
    { start: 'rgba(16, 185, 129, 0.9)', end: 'rgba(52, 211, 153, 0.7)' },
    { start: 'rgba(245, 158, 11, 0.9)', end: 'rgba(251, 191, 36, 0.7)' },
    { start: 'rgba(239, 68, 68, 0.9)', end: 'rgba(248, 113, 113, 0.7)' },
    { start: 'rgba(139, 92, 246, 0.9)', end: 'rgba(167, 139, 250, 0.7)' },
  ];

  const createGradient = (
    ctx: CanvasRenderingContext2D,
    chartArea: { top: number; bottom: number } | undefined,
    colors: { start: string; end: string }
  ) => {
    if (!chartArea) return colors.start;
    const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
    gradient.addColorStop(0, colors.start);
    gradient.addColorStop(1, colors.end);
    return gradient;
  };

  const chartData: ChartData<'bar'> = {
    labels,
    datasets: datasets.map((ds, i) => {
      const colors = gradientColors[i % gradientColors.length];
      return {
        label: ds.label,
        data: ds.data,
        backgroundColor: (context) => {
          const { chart } = context;
          const ctx = chart.ctx;
          const { chartArea } = chart;
          return createGradient(ctx, chartArea, colors);
        },
        borderRadius: 6,
        borderSkipped: false,
        borderWidth: 0,
        hoverBackgroundColor: colors.start,
        hoverBorderRadius: 6,
      };
    }),
  };

  const options: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        align: 'end',
        labels: {
          usePointStyle: true,
          pointStyle: 'circle',
          padding: 20,
          font: {
            family: "'DM Sans', 'Noto Sans SC', sans-serif",
            size: 12,
          },
          color: '#64748B',
          boxWidth: 8,
          boxHeight: 8,
        },
      },
      title: title
        ? {
            display: true,
            text: title,
            font: {
              family: "'DM Sans', 'Noto Sans SC', sans-serif",
              size: 16,
              weight: 600,
            },
            color: '#1E293B',
            padding: {
              bottom: 24,
              top: 0,
            },
            align: 'start',
          }
        : undefined,
      tooltip: {
        backgroundColor: 'rgba(17, 24, 39, 0.95)',
        titleFont: {
          family: "'DM Sans', 'Noto Sans SC', sans-serif",
          size: 13,
        },
        bodyFont: {
          family: "'JetBrains Mono', monospace",
          size: 12,
        },
        padding: 12,
        cornerRadius: 8,
        borderColor: 'rgba(148, 163, 184, 0.2)',
        borderWidth: 1,
        boxPadding: 4,
        usePointStyle: true,
      },
    },
    scales: {
      x: {
        grid: {
          display: false,
        },
        ticks: {
          font: {
            family: "'DM Sans', 'Noto Sans SC', sans-serif",
            size: 12,
          },
          color: '#64748B',
          padding: 8,
        },
        border: {
          display: false,
        },
      },
      y: {
        beginAtZero: true,
        grid: {
          color: 'rgba(148, 163, 184, 0.12)',
        },
        ticks: {
          font: {
            family: "'JetBrains Mono', monospace",
            size: 11,
          },
          color: '#94A3B8',
          padding: 8,
          callback: (tickValue) => {
            const value = Number(tickValue);
            if (value >= 10000) return `${(value / 10000).toFixed(1)}万`;
            if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
            return tickValue;
          },
        },
        border: {
          display: false,
        },
      },
    },
    interaction: {
      mode: 'index',
      intersect: false,
    },
  };

  return (
    <div className={cn('relative w-full', className)} style={{ height }}>
      <Bar data={chartData} options={options} />
    </div>
  );
}
