import {
  ArcElement,
  Chart as ChartJS,
  Legend,
  Tooltip,
  type ChartOptions,
} from "chart.js";
import { Doughnut } from "react-chartjs-2";

ChartJS.register(ArcElement, Tooltip, Legend);

export default function IssueChart({
  counts,
}: {
  counts: { matched: number; missing: number; late: number; duplicates: number; mismatchedAmounts: number; invalidRefunds: number };
}) {
  const values = [
    counts.matched,
    counts.missing,
    counts.late,
    counts.duplicates,
    counts.mismatchedAmounts,
    counts.invalidRefunds,
  ];
  const total = values.reduce((a, b) => a + b, 0);

  const data = {
    labels: ["Matched", "Missing", "Late", "Duplicates", "Amount Δ", "Invalid refunds"],
    datasets: [
      {
        data: values,
        backgroundColor: [
          "#10b981", // matched
          "#ef4444", // missing
          "#f59e0b", // late
          "#f97316", // duplicates
          "#8b5cf6", // amount delta
          "#e11d48", // invalid refunds
        ],
        borderColor: ["#059669", "#dc2626", "#d97706", "#ea580c", "#7c3aed", "#be123c"],
        borderWidth: 1,
      },
    ],
  };

  const options: ChartOptions<"doughnut"> = {
    responsive: true,
    cutout: "62%",
    plugins: {
      legend: {
        position: "bottom",
        labels: {
          usePointStyle: true,
          generateLabels: (chart) => {
            const ds0 = chart.data.datasets?.[0];
            const raw = (ds0?.data ?? []) as number[];
            const labels = chart.data.labels ?? [];
            const defaults = ChartJS.defaults.plugins.legend.labels.generateLabels(chart);

            return labels.map((label, i) => {
              const v = Number(raw[i] ?? 0);
              const pct = total > 0 ? (v / total) * 100 : 0;
              const base = defaults[i];
              return {
                ...base,
                text: `${String(label)} (${v}) • ${pct.toFixed(1)}%`,
              };
            });
          },
        },
      },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const v = Number(ctx.parsed ?? 0);
            const pct = total > 0 ? (v / total) * 100 : 0;
            return `${ctx.label}: ${v} (${pct.toFixed(1)}%)`;
          },
        },
      },
    },
  };

  return (
    <div className="relative h-full">
      <Doughnut data={data} options={options} />
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total</div>
        <div className="text-2xl font-semibold text-slate-900">{total}</div>
      </div>
    </div>
  );
}

