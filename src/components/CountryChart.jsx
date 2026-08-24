import { useEffect, useRef } from 'react';
import {
  BarController, BarElement, CategoryScale, Chart, LinearScale, Tooltip,
} from 'chart.js';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);

export default function CountryChart({ data }) {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);

  useEffect(() => {
    if (!data.length) return undefined;

    chartRef.current = new Chart(canvasRef.current, {
      type: 'bar',
      data: {
        labels: data.map(([country]) => country),
        datasets: [{
          data: data.map(([, count]) => count),
          backgroundColor: '#0f766e',
          hoverBackgroundColor: '#115e59',
          borderRadius: 4,
          maxBarThickness: 48,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false }, ticks: { color: '#475569' } },
          y: {
            beginAtZero: true,
            ticks: { precision: 0, color: '#475569' },
            grid: { color: '#f1f5f9' },
          },
        },
      },
    });

    return () => chartRef.current?.destroy();
  }, [data]);

  if (!data.length) {
    return (
      <div className="flex h-48 sm:h-64 items-center justify-center text-xs sm:text-sm text-slate-400">
        No clicks yet — share your link to start collecting data.
      </div>
    );
  }

  return (
    <div className="h-48 sm:h-64 w-full min-w-0 relative">
      <canvas ref={canvasRef} />
    </div>
  );
}