import type { ReconcileReport, Settlement, Transaction } from "./types";

export async function fetchData(): Promise<{ transactions: Transaction[]; settlements: Settlement[] }> {
  const res = await fetch("/data");
  if (!res.ok) throw new Error(`Failed /data (${res.status})`);
  return (await res.json()) as { transactions: Transaction[]; settlements: Settlement[] };
}

export async function fetchReconcile(): Promise<ReconcileReport> {
  const res = await fetch("/reconcile");
  if (!res.ok) throw new Error(`Failed /reconcile (${res.status})`);
  return (await res.json()) as ReconcileReport;
}

