import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  type ChartOptions,
  type ChartData,
} from 'chart.js';
import { Doughnut } from 'react-chartjs-2';
import { cn } from '@/lib/utils';

ChartJS.register(ArcElement, Tooltip, Legend);

interface PieChartDataset {
  label: string;
  value: number;
}

interface PieChartProps {
  data: PieChartDataset[];
  title?: string;
  height?: number;
  className?: string;
}

export default function PieChart({
  data,
  title,
  height = 320,
  className,
}: PieChartProps) {
  const colors = [
    { bg: 'rgba(10, 37, 64, 0.85)', border: 'rgba(10, 37, 64, 1)' },
    { bg: 'rgba(16, 185, 129, 0.85)', border: 'rgba(16, 185, 129, 1)' },
    { bg: 'rgba(245, 158, 11, 0.85)', border: 'rgba(245, 158, 11, 1)' },
    { bg: 'rgba(239, 68, 68, 0.85)', border: 'rgba(239, 68, 68, 1)' },
    { bg: 'rgba(139, 92, 246, 0.85)', border: 'rgba(139, 92, 246, 1)' },
    { bg: 'rgba(0, 212, 255, 0.85)', border: 'rgba(0, 212, 255, 1)' },
    { bg: 'rgba(236, 72, 153, 0.85)', border: 'rgba(236, 72, 153, 1)' },
    { bg: 'rgba(249, 115, 22, 0.85)', border: 'rgba(249, 115, 22, 1)' },
  ];

  const total = data.reduce((sum, d) => sum + d.value, 0);

  const chartData: ChartData<'doughnut'> = {
    labels: data.map((d) => d.label),
    datasets: [
      {
        data: data.map((d) => d.value),
        backgroundColor: data.map((_, i) => colors[i % colors.length].bg),
        borderColor: data.map((_, i) => colors[i % colors.length].border),
        borderWidth: 2,
        hoverOffset: 8,
        hoverBorderWidth: 3,
      },
    ],
  };

  const options: ChartOptions<'doughnut'> = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '62%',
    plugins: {
      legend: {
        position: 'right',
        labels: {
          usePointStyle: true,
          pointStyle: 'circle',
          padding: 16,
          font: {
            family: "'DM Sans', 'Noto Sans SC', sans-serif",
            size: 12,
          },
          color: '#475569',
          boxWidth: 8,
          boxHeight: 8,
          generateLabels: (chart) => {
            const datasets = chart.data.datasets;
            return chart.data.labels?.map((label, i) => {
              const value = datasets[0].data[i] as number;
              const percent = ((value / total) * 100).toFixed(1);
              return {
                text: `${label}  ${percent}%`,
                fillStyle: (datasets[0].backgroundColor as string[])[i],
                strokeStyle: (datasets[0].borderColor as string[])[i],
                lineWidth: 2,
                hidden: false,
                index: i,
                pointStyle: 'circle',
              };
            }) || [];
          },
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
            const value = context.parsed;
            const percent = ((value / total) * 100).toFixed(1);
            return ` ¥${value.toLocaleString('zh-CN')} (${percent}%)`;
          },
        },
      },
    },
  };

  return (
    <div className={cn('relative w-full', className)} style={{ height }}>
      <Doughnut data={chartData} options={options} />
    </div>
  );
}
