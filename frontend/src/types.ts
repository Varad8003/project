export type Transaction = {
  id: string;
  createdAt: string;
  currency: string;
  amount: number;
  type: "payment" | "refund";
  originalTransactionId?: string;
};

export type Settlement = {
  id: string;
  transactionId: string;
  settledAt: string;
  currency: string;
  amount: number;
  kind: "settlement" | "refund";
};

export type ReconcileItem = {
  transactionId: string;
  createdAt?: string | null;
  settledAt?: string | null;
  amount?: number;
  settledAmount?: number;
  delta?: number;
  reason?: string;
  severity?: "warning" | "error";
};

export type ReconcileReport = {
  matched: ReconcileItem[];
  missing: ReconcileItem[];
  late: ReconcileItem[];
  duplicates: { transactionId: string; settlementIds: string[]; count: number }[];
  mismatchedAmounts: ReconcileItem[];
  invalidRefunds: { transactionId: string; settlementId: string; reason: string }[];
  summary?: {
    cutoffDate: string;
    totalTransactions: number;
    totalSettlements: number;
    totalIssues: number;
    totals: { transactions: number; settlements: number; delta: number };
  };
};

