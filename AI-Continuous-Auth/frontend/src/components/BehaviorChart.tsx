import React from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Line, Bar } from 'react-chartjs-2';
import { chartPalette, useTheme } from '../context/ThemeContext';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

interface BehaviorChartProps {
  data: number[];
  label: string;
  color: string;
  type: 'line' | 'bar';
  labels?: string[];
  fill?: boolean;
}

function BehaviorChart({ data, label, color, type, labels, fill = false }: BehaviorChartProps) {
  const chartLabels = labels || data.map((_, i) => `${i + 1}`);
  const palette = chartPalette(useTheme().theme);

  const lineData = {
    labels: chartLabels,
    datasets: [
      {
        label,
        data,
        borderColor: color,
        backgroundColor: fill ? `${color}33` : 'transparent',
        borderWidth: 2,
        pointBackgroundColor: color,
        pointBorderColor: color,
        pointBorderWidth: 0,
        pointRadius: 3,
        pointHoverRadius: 6,
        tension: 0.4,
        fill,
      },
    ],
  };

  const barData = {
    labels: chartLabels,
    datasets: [
      {
        label,
        data,
        backgroundColor: `${color}88`,
        borderColor: color,
        borderWidth: 1,
        borderRadius: 4,
        hoverBackgroundColor: color,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        backgroundColor: palette.tooltipBg,
        titleColor: palette.tooltipTitle,
        bodyColor: palette.tooltipBody,
        borderColor: palette.tooltipBorder,
        borderWidth: 1,
        cornerRadius: 8,
        padding: 12,
        titleFont: {
          size: 13,
          weight: 'bold' as const,
        },
        bodyFont: {
          size: 12,
        },
        callbacks: {
          label: function (context: any) {
            return `${label}: ${context.parsed.y}`;
          },
        },
      },
    },
    scales: {
      x: {
        grid: {
          color: palette.grid,
        },
        ticks: {
          color: palette.tick,
          font: { size: 11 },
          maxTicksLimit: 10,
        },
        border: {
          color: palette.grid,
        },
      },
      y: {
        grid: {
          color: palette.grid,
        },
        ticks: {
          color: palette.tick,
          font: { size: 11 },
        },
        border: {
          color: palette.grid,
        },
        beginAtZero: true,
      },
    },
    animation: {
      duration: 500,
    },
  };

  return (
    <div className="w-full h-full" style={{ minHeight: '200px' }}>
      {type === 'line' ? (
        <Line data={lineData} options={options as any} />
      ) : (
        <Bar data={barData} options={options as any} />
      )}
    </div>
  );
}

export default BehaviorChart;
