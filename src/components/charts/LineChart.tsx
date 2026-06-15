import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  type ChartOptions,
  type ChartData,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { cn } from '@/lib/utils';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

interface LineDataset {
  label: string;
  data: number[];
}

interface LineChartProps {
  labels: string[];
  datasets: LineDataset[];
  title?: string;
  height?: number;
  className?: string;
}

export default function LineChart({
  labels,
  datasets,
  title,
  height = 320,
  className,
}: LineChartProps) {
  const lineColors = [
    { line: '#0A2540', fill: 'rgba(10, 37, 64, 0.12)', point: '#00D4FF' },
    { line: '#10B981', fill: 'rgba(16, 185, 129, 0.12)', point: '#34D399' },
    { line: '#F59E0B', fill: 'rgba(245, 158, 11, 0.12)', point: '#FBBF24' },
    { line: '#EF4444', fill: 'rgba(239, 68, 68, 0.12)', point: '#F87171' },
    { line: '#8B5CF6', fill: 'rgba(139, 92, 246, 0.12)', point: '#A78BFA' },
  ];

  const chartData: ChartData<'line'> = {
    labels,
    datasets: datasets.map((ds, i) => {
      const colors = lineColors[i % lineColors.length];
      return {
        label: ds.label,
        data: ds.data,
        borderColor: colors.line,
        backgroundColor: (context) => {
          const { chart } = context;
          const ctx = chart.ctx;
          const { chartArea } = chart;
          if (!chartArea) return colors.fill;
          const gradient = ctx.createLinearGradient(
            0,
            chartArea.top,
            0,
            chartArea.bottom
          );
          gradient.addColorStop(0, colors.fill.replace('0.12', '0.25'));
          gradient.addColorStop(1, colors.fill.replace('0.12', '0'));
          return gradient;
        },
        fill: true,
        borderWidth: 2.5,
        tension: 0.4,
        pointBackgroundColor: colors.point,
        pointBorderColor: '#fff',
        pointBorderWidth: 2,
        pointRadius: 4,
        pointHoverRadius: 6,
        pointHoverBackgroundColor: colors.line,
        pointHoverBorderColor: '#fff',
        pointHoverBorderWidth: 3,
      };
    }),
  };

  const options: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      mode: 'index',
      intersect: false,
    },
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
        callbacks: {
          label: (context) => {
            const value = context.parsed.y;
            return ` ${context.dataset.label}: ¥${value.toLocaleString('zh-CN')}`;
          },
        },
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
  };

  return (
    <div className={cn('relative w-full', className)} style={{ height }}>
      <Line data={chartData} options={options} />
    </div>
  );
}
