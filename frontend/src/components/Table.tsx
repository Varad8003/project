import type { ReactNode } from "react";

export default function Table({
  columns,
  rows,
  empty,
  rowClassName,
}: {
  columns: { key: string; header: string; className?: string; render: (row: any) => ReactNode }[];
  rows: any[];
  empty?: string;
  rowClassName?: (row: any) => string;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              {columns.map((c) => (
                <th
                  key={c.key}
                  className={`px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600 ${
                    c.className || ""
                  }`}
                >
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 ? (
              <tr>
                <td className="px-4 py-6 text-sm text-slate-500" colSpan={columns.length}>
                  {empty || "No rows."}
                </td>
              </tr>
            ) : (
              rows.map((r, idx) => (
                <tr
                  key={r.id ?? r.transactionId ?? idx}
                  className={`${rowClassName ? rowClassName(r) : ""} hover:bg-slate-50/60`}
                >
                  {columns.map((c) => (
                    <td key={c.key} className={`px-4 py-3 text-sm text-slate-800 ${c.className || ""}`}>
                      {c.render(r)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

