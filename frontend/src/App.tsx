import { useEffect, useMemo, useState } from "react";
import { fetchData, fetchReconcile } from "./api";
import type { ReconcileReport, Settlement, Transaction } from "./types";
import Badge from "./components/Badge";
import Card from "./components/Card";
import Table from "./components/Table";
import IssueChart from "./components/IssueChart";

type IssueType = "all" | "matched" | "missing" | "late" | "duplicates" | "mismatchedAmounts" | "invalidRefunds";

function formatMoney(n: number) {
  const v = Number(n);
  const fmt = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  });
  return fmt.format(v);
}

function formatIso(iso: string | null | undefined) {
  if (!iso) return "—";
  const d = new Date(iso);
  return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 19)}Z`;
}

export default function App() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [report, setReport] = useState<ReconcileReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [issueFilter, setIssueFilter] = useState<IssueType>("all");
  const [searchId, setSearchId] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        setLoading(true);
        setError(null);
        const [d, r] = await Promise.all([fetchData(), fetchReconcile()]);
        if (cancelled) return;
        setTransactions(d.transactions);
        setSettlements(d.settlements);
        setReport(r);
      } catch (e: any) {
        if (cancelled) return;
        setError(e?.message ?? "Failed to load");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const counts = useMemo(() => {
    if (!report) {
      return { matched: 0, missing: 0, late: 0, duplicates: 0, mismatchedAmounts: 0, invalidRefunds: 0 };
    }
    return {
      matched: report.matched.length,
      missing: report.missing.length,
      late: report.late.length,
      duplicates: report.duplicates.length,
      mismatchedAmounts: report.mismatchedAmounts.length,
      invalidRefunds: report.invalidRefunds.length,
    };
  }, [report]);

  const totalMismatches = useMemo(() => {
    if (!report) return 0;
    return report.missing.length + report.late.length + report.duplicates.length + report.mismatchedAmounts.length + report.invalidRefunds.length;
  }, [report]);

  const issueRows = useMemo(() => {
    if (!report) return [];
    const rows: { type: IssueType; transactionId: string; detail: any; tone: "green" | "yellow" | "red" }[] = [];

    report.matched.forEach((x) => rows.push({ type: "matched", transactionId: x.transactionId, detail: x, tone: "green" }));
    report.missing.forEach((x) => rows.push({ type: "missing", transactionId: x.transactionId, detail: x, tone: "red" }));
    report.late.forEach((x) => rows.push({ type: "late", transactionId: x.transactionId, detail: x, tone: "yellow" }));
    report.duplicates.forEach((x) => rows.push({ type: "duplicates", transactionId: x.transactionId, detail: x, tone: "red" }));
    report.mismatchedAmounts.forEach((x) =>
      rows.push({ type: "mismatchedAmounts", transactionId: x.transactionId, detail: x, tone: x.severity === "warning" ? "yellow" : "red" })
    );
    report.invalidRefunds.forEach((x) => rows.push({ type: "invalidRefunds", transactionId: x.transactionId, detail: x, tone: "red" }));

    return rows;
  }, [report]);

  const filteredIssueRows = useMemo(() => {
    const q = searchId.trim().toUpperCase();
    return issueRows.filter((r) => {
      if (issueFilter !== "all" && r.type !== issueFilter) return false;
      if (q && !r.transactionId.toUpperCase().includes(q)) return false;
      return true;
    });
  }, [issueRows, issueFilter, searchId]);

  const filteredTransactions = useMemo(() => {
    const q = searchId.trim().toUpperCase();
    if (!q) return transactions;
    return transactions.filter((t) => t.id.toUpperCase().includes(q));
  }, [transactions, searchId]);

  const filteredSettlements = useMemo(() => {
    const q = searchId.trim().toUpperCase();
    if (!q) return settlements;
    return settlements.filter((s) => s.transactionId.toUpperCase().includes(q) || s.id.toUpperCase().includes(q));
  }, [settlements, searchId]);

  const txIssueToneById = useMemo(() => {
    const m = new Map<string, "green" | "yellow" | "red" | "slate">();
    if (!report) return m;
    report.matched.forEach((x) => m.set(x.transactionId, "green"));
    report.late.forEach((x) => m.set(x.transactionId, "yellow"));
    report.missing.forEach((x) => m.set(x.transactionId, "red"));
    report.mismatchedAmounts.forEach((x) => {
      if (x.transactionId === "__TOTAL__") return;
      m.set(x.transactionId, x.severity === "warning" ? "yellow" : "red");
    });
    report.duplicates.forEach((x) => m.set(x.transactionId, "red"));
    report.invalidRefunds.forEach((x) => m.set(x.transactionId, "red"));
    return m;
  }, [report]);

  const settlementIssueToneByTxnId = useMemo(() => {
    const m = new Map<string, "green" | "yellow" | "red" | "slate">();
    if (!report) return m;
    report.matched.forEach((x) => m.set(x.transactionId, "green"));
    report.late.forEach((x) => m.set(x.transactionId, "yellow"));
    report.missing.forEach((x) => m.set(x.transactionId, "red"));
    report.mismatchedAmounts.forEach((x) => {
      if (x.transactionId === "__TOTAL__") return;
      m.set(x.transactionId, x.severity === "warning" ? "yellow" : "red");
    });
    report.duplicates.forEach((x) => m.set(x.transactionId, "red"));
    report.invalidRefunds.forEach((x) => m.set(x.transactionId, "red"));
    return m;
  }, [report]);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div>
            <div className="text-lg font-semibold text-slate-900">Payments Reconciliation</div>
            <div className="text-sm text-slate-500">Platform transactions vs bank settlements (month-end cutoff: Mar 31)</div>
          </div>
          <div className="flex items-center gap-2">
            <input
              value={searchId}
              onChange={(e) => setSearchId(e.target.value)}
              placeholder="Search by transaction ID…"
              className="w-56 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-0 placeholder:text-slate-400 focus:border-slate-400"
            />
            <select
              value={issueFilter}
              onChange={(e) => setIssueFilter(e.target.value as IssueType)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-slate-400"
            >
              <option value="all">All issue types</option>
              <option value="matched">Matched</option>
              <option value="missing">Missing settlements</option>
              <option value="late">Late settlements</option>
              <option value="duplicates">Duplicates</option>
              <option value="mismatchedAmounts">Amount mismatches</option>
              <option value="invalidRefunds">Invalid refunds</option>
            </select>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-sm">Loading datasets…</div>
        ) : error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">{error}</div>
        ) : (
          <>
            <section className="grid gap-4 lg:grid-cols-3">
              <Card title="Summary" subtitle="High-level totals" right={<Badge tone={totalMismatches === 0 ? "green" : "red"}>{totalMismatches} issues</Badge>}>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-lg bg-slate-50 p-3">
                    <div className="text-xs text-slate-500">Total transactions</div>
                    <div className="mt-1 text-lg font-semibold text-slate-900">{report?.summary?.totalTransactions ?? transactions.length}</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <div className="text-xs text-slate-500">Total settlements</div>
                    <div className="mt-1 text-lg font-semibold text-slate-900">{report?.summary?.totalSettlements ?? settlements.length}</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <div className="text-xs text-slate-500">Txn total</div>
                    <div className="mt-1 font-semibold text-slate-900">{formatMoney(report?.summary?.totals.transactions ?? 0)}</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <div className="text-xs text-slate-500">Settlement total</div>
                    <div className="mt-1 font-semibold text-slate-900">{formatMoney(report?.summary?.totals.settlements ?? 0)}</div>
                  </div>
                </div>
                <div className="mt-3 text-xs text-slate-500">
                  Cutoff: <span className="font-mono">{report?.summary?.cutoffDate}</span>
                </div>
              </Card>

              <Card title="Mismatch categories" subtitle="Counts by category (bonus chart)" tone={totalMismatches ? "yellow" : "green"}>
                <div className="h-56">
                  <IssueChart counts={counts} />
                </div>
              </Card>

              <Card title="Issues (filtered)" subtitle="Applies issue-type filter + transaction ID search">
                <div className="max-h-56 overflow-auto rounded-lg border border-slate-200 bg-slate-50">
                  {filteredIssueRows.length === 0 ? (
                    <div className="p-3 text-sm text-slate-500">No rows match your filter/search.</div>
                  ) : (
                    <ul className="divide-y divide-slate-200">
                      {filteredIssueRows.map((r, idx) => (
                        <li key={`${r.type}-${r.transactionId}-${idx}`} className="flex items-start justify-between gap-3 p-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <Badge tone={r.tone}>{r.type}</Badge>
                              <span className="font-mono text-sm text-slate-900">{r.transactionId}</span>
                            </div>
                            <div className="mt-1 text-xs text-slate-600">
                              {"reason" in (r.detail as any) && (r.detail as any).reason ? (r.detail as any).reason : ""}
                            </div>
                          </div>
                          <div className="text-right text-xs text-slate-600">
                            {"amount" in (r.detail as any) && (r.detail as any).amount != null ? (
                              <div>txn {formatMoney((r.detail as any).amount)}</div>
                            ) : null}
                            {"settledAmount" in (r.detail as any) && (r.detail as any).settledAmount != null ? (
                              <div>set {formatMoney((r.detail as any).settledAmount)}</div>
                            ) : null}
                            {"delta" in (r.detail as any) && (r.detail as any).delta != null ? (
                              <div className={(r.detail as any).delta === 0 ? "text-slate-600" : "text-slate-900"}>
                                Δ {formatMoney((r.detail as any).delta)}
                              </div>
                            ) : null}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </Card>
            </section>

            <section className="grid gap-4 lg:grid-cols-2">
              <Card title="Intentional mismatch cases" subtitle="These are hardcoded in the synthetic datasets">
                <ul className="space-y-2 text-sm text-slate-700">
                  <li className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-semibold text-slate-900">Late settlement (next month)</div>
                      <div className="text-xs text-slate-600">Transaction created in March, settles in April</div>
                    </div>
                    <span className="font-mono text-xs">TXN-1005</span>
                  </li>
                  <li className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-semibold text-slate-900">Rounding-only totals delta</div>
                      <div className="text-xs text-slate-600">Each item is within $0.01 tolerance, but totals differ</div>
                    </div>
                    <span className="font-mono text-xs">TXN-2001…TXN-2005 / __TOTAL__</span>
                  </li>
                  <li className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-semibold text-slate-900">Duplicate settlement entry</div>
                      <div className="text-xs text-slate-600">Same transaction ID appears twice in settlements</div>
                    </div>
                    <span className="font-mono text-xs">TXN-1002</span>
                  </li>
                  <li className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-semibold text-slate-900">Invalid refund (no original transaction)</div>
                      <div className="text-xs text-slate-600">Refund settlement exists, but platform has no such refund transaction</div>
                    </div>
                    <span className="font-mono text-xs">TXN-9999-R1</span>
                  </li>
                </ul>
              </Card>

              <Card title="Assumptions" subtitle="Hardcoded rules used by the backend">
                <ul className="space-y-2 text-sm text-slate-700">
                  <li>
                    <span className="font-semibold text-slate-900">Settlement delay:</span> 1–2 days
                  </li>
                  <li>
                    <span className="font-semibold text-slate-900">Transaction ID uniqueness:</span> platform `id` uniquely identifies a transaction
                  </li>
                  <li>
                    <span className="font-semibold text-slate-900">Refund sign:</span> refunds are negative amounts
                  </li>
                  <li>
                    <span className="font-semibold text-slate-900">Month-end cutoff:</span> March 31
                  </li>
                </ul>
              </Card>
            </section>

            <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {(issueFilter === "all" || issueFilter === "matched") && (
                <Card title="Matched" subtitle={`${counts.matched} transactions`} tone="green" right={<Badge tone="green">OK</Badge>}>
                  <div className="max-h-44 overflow-auto rounded-lg border border-emerald-200 bg-emerald-50/40">
                    {(report?.matched ?? [])
                      .filter((x) => !searchId.trim() || x.transactionId.toUpperCase().includes(searchId.trim().toUpperCase()))
                      .slice(0, 50)
                      .map((x) => (
                        <div key={x.transactionId} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                          <span className="font-mono">{x.transactionId}</span>
                          <span className="text-xs text-slate-600">Δ {formatMoney(x.delta ?? 0)}</span>
                        </div>
                      ))}
                    {(report?.matched ?? []).length === 0 ? <div className="px-3 py-3 text-sm text-slate-600">—</div> : null}
                  </div>
                </Card>
              )}

              {(issueFilter === "all" || issueFilter === "missing") && (
                <Card title="Missing settlements" subtitle={`${counts.missing} transactions`} tone="red" right={<Badge tone="red">Error</Badge>}>
                  <div className="max-h-44 overflow-auto rounded-lg border border-rose-200 bg-rose-50/40">
                    {(report?.missing ?? [])
                      .filter((x) => !searchId.trim() || x.transactionId.toUpperCase().includes(searchId.trim().toUpperCase()))
                      .map((x) => (
                        <div key={x.transactionId} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                          <span className="font-mono">{x.transactionId}</span>
                          <span className="text-xs text-slate-700">{formatMoney(x.amount ?? 0)}</span>
                        </div>
                      ))}
                    {(report?.missing ?? []).length === 0 ? <div className="px-3 py-3 text-sm text-slate-600">—</div> : null}
                  </div>
                </Card>
              )}

              {(issueFilter === "all" || issueFilter === "late") && (
                <Card title="Late settlements" subtitle={`${counts.late} transactions`} tone="yellow" right={<Badge tone="yellow">Warning</Badge>}>
                  <div className="max-h-44 overflow-auto rounded-lg border border-amber-200 bg-amber-50/40">
                    {(report?.late ?? [])
                      .filter((x) => !searchId.trim() || x.transactionId.toUpperCase().includes(searchId.trim().toUpperCase()))
                      .map((x) => (
                        <div key={x.transactionId} className="px-3 py-2 text-sm">
                          <div className="flex items-center justify-between gap-3">
                            <span className="font-mono">{x.transactionId}</span>
                            <span className="text-xs text-slate-700">{formatMoney(x.amount ?? 0)}</span>
                          </div>
                          <div className="mt-1 text-xs text-slate-600">
                            settled {formatIso((x as any).settledAt)} (created {formatIso((x as any).createdAt)})
                          </div>
                        </div>
                      ))}
                    {(report?.late ?? []).length === 0 ? <div className="px-3 py-3 text-sm text-slate-600">—</div> : null}
                  </div>
                </Card>
              )}

              {(issueFilter === "all" || issueFilter === "duplicates") && (
                <Card title="Duplicate settlements" subtitle={`${counts.duplicates} transaction IDs`} tone="red" right={<Badge tone="red">Error</Badge>}>
                  <div className="max-h-44 overflow-auto rounded-lg border border-rose-200 bg-rose-50/40">
                    {(report?.duplicates ?? [])
                      .filter((x) => !searchId.trim() || x.transactionId.toUpperCase().includes(searchId.trim().toUpperCase()))
                      .map((x) => (
                        <div key={x.transactionId} className="px-3 py-2 text-sm">
                          <div className="flex items-center justify-between gap-3">
                            <span className="font-mono">{x.transactionId}</span>
                            <span className="text-xs text-slate-700">{x.count} entries</span>
                          </div>
                          <div className="mt-1 text-xs text-slate-600 font-mono">{x.settlementIds.join(", ")}</div>
                        </div>
                      ))}
                    {(report?.duplicates ?? []).length === 0 ? <div className="px-3 py-3 text-sm text-slate-600">—</div> : null}
                  </div>
                </Card>
              )}

              {(issueFilter === "all" || issueFilter === "mismatchedAmounts") && (
                <Card
                  title="Amount mismatches"
                  subtitle={`${counts.mismatchedAmounts} findings`}
                  tone={report?.mismatchedAmounts?.some((x) => x.severity === "warning") ? "yellow" : "red"}
                  right={<Badge tone={report?.mismatchedAmounts?.some((x) => x.severity === "warning") ? "yellow" : "red"}>Δ</Badge>}
                >
                  <div className="max-h-44 overflow-auto rounded-lg border border-slate-200 bg-slate-50">
                    {(report?.mismatchedAmounts ?? [])
                      .filter((x) => !searchId.trim() || x.transactionId.toUpperCase().includes(searchId.trim().toUpperCase()))
                      .map((x) => (
                        <div key={x.transactionId} className="px-3 py-2 text-sm">
                          <div className="flex items-center justify-between gap-3">
                            <span className="font-mono">{x.transactionId}</span>
                            <span className="text-xs text-slate-700">Δ {formatMoney(x.delta ?? 0)}</span>
                          </div>
                          {x.reason ? <div className="mt-1 text-xs text-slate-600">{x.reason}</div> : null}
                        </div>
                      ))}
                    {(report?.mismatchedAmounts ?? []).length === 0 ? <div className="px-3 py-3 text-sm text-slate-600">—</div> : null}
                  </div>
                </Card>
              )}

              {(issueFilter === "all" || issueFilter === "invalidRefunds") && (
                <Card title="Invalid refunds" subtitle={`${counts.invalidRefunds} settlements`} tone="red" right={<Badge tone="red">Error</Badge>}>
                  <div className="max-h-44 overflow-auto rounded-lg border border-rose-200 bg-rose-50/40">
                    {(report?.invalidRefunds ?? [])
                      .filter((x) => !searchId.trim() || x.transactionId.toUpperCase().includes(searchId.trim().toUpperCase()))
                      .map((x) => (
                        <div key={x.transactionId} className="px-3 py-2 text-sm">
                          <div className="flex items-center justify-between gap-3">
                            <span className="font-mono">{x.transactionId}</span>
                            <span className="text-xs text-slate-700 font-mono">{x.settlementId}</span>
                          </div>
                          <div className="mt-1 text-xs text-slate-600">{x.reason}</div>
                        </div>
                      ))}
                    {(report?.invalidRefunds ?? []).length === 0 ? <div className="px-3 py-3 text-sm text-slate-600">—</div> : null}
                  </div>
                </Card>
              )}
            </section>

            <section className="grid gap-6 lg:grid-cols-2">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <div className="text-sm font-semibold text-slate-900">Transactions</div>
                  <div className="text-xs text-slate-500">{filteredTransactions.length} shown</div>
                </div>
                <Table
                  rows={filteredTransactions}
                  empty="No transactions found."
                  rowClassName={(t: Transaction) => {
                    const tone = txIssueToneById.get(t.id) ?? "slate";
                    return tone === "red"
                      ? "bg-rose-50/60"
                      : tone === "yellow"
                      ? "bg-amber-50/60"
                      : tone === "green"
                      ? "bg-emerald-50/40"
                      : "";
                  }}
                  columns={[
                    { key: "id", header: "Transaction ID", render: (t: Transaction) => <span className="font-mono">{t.id}</span> },
                    { key: "type", header: "Type", render: (t: Transaction) => <Badge tone={t.type === "refund" ? "yellow" : "slate"}>{t.type}</Badge> },
                    { key: "amount", header: "Amount", className: "text-right", render: (t: Transaction) => <span className="font-semibold">{formatMoney(t.amount)}</span> },
                    { key: "createdAt", header: "Created", render: (t: Transaction) => <span className="font-mono text-xs">{formatIso(t.createdAt)}</span> },
                  ]}
                />
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <div className="text-sm font-semibold text-slate-900">Settlements</div>
                  <div className="text-xs text-slate-500">{filteredSettlements.length} shown</div>
                </div>
                <Table
                  rows={filteredSettlements}
                  empty="No settlements found."
                  rowClassName={(s: Settlement) => {
                    const tone = settlementIssueToneByTxnId.get(s.transactionId) ?? "slate";
                    return tone === "red"
                      ? "bg-rose-50/60"
                      : tone === "yellow"
                      ? "bg-amber-50/60"
                      : tone === "green"
                      ? "bg-emerald-50/40"
                      : "";
                  }}
                  columns={[
                    { key: "id", header: "Settlement ID", render: (s: Settlement) => <span className="font-mono">{s.id}</span> },
                    { key: "txn", header: "Transaction ID", render: (s: Settlement) => <span className="font-mono">{s.transactionId}</span> },
                    { key: "kind", header: "Kind", render: (s: Settlement) => <Badge tone={s.kind === "refund" ? "yellow" : "slate"}>{s.kind}</Badge> },
                    { key: "amount", header: "Amount", className: "text-right", render: (s: Settlement) => <span className="font-semibold">{formatMoney(s.amount)}</span> },
                    { key: "settledAt", header: "Settled", render: (s: Settlement) => <span className="font-mono text-xs">{formatIso(s.settledAt)}</span> },
                  ]}
                />
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}

