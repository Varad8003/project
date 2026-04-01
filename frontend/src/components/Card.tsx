import type { ReactNode } from "react";

export default function Card({
  title,
  subtitle,
  right,
  children,
  tone = "slate",
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  children: ReactNode;
  tone?: "green" | "yellow" | "red" | "slate";
}) {
  const border =
    tone === "green"
      ? "border-emerald-200"
      : tone === "yellow"
      ? "border-amber-200"
      : tone === "red"
      ? "border-rose-200"
      : "border-slate-200";

  return (
    <div className={`rounded-xl border ${border} bg-white p-4 shadow-sm`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-slate-900">{title}</div>
          {subtitle ? <div className="mt-0.5 text-xs text-slate-500">{subtitle}</div> : null}
        </div>
        {right ? <div className="shrink-0">{right}</div> : null}
      </div>
      <div className="mt-3">{children}</div>
    </div>
  );
}

