const { CUTOFF_DATE_ISO } = require("./data");

const AMOUNT_TOLERANCE = 0.01;

function toMonthKey(dateIso) {
  const d = new Date(dateIso);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function isAfterCutoff(dateIso) {
  return new Date(dateIso).getTime() > new Date(CUTOFF_DATE_ISO).getTime();
}

function abs(n) {
  return Math.abs(Number(n));
}

function sumAmounts(items, amountField) {
  return items.reduce((acc, x) => acc + Number(x[amountField]), 0);
}

/**
 * Match transactions and settlements by transaction ID.
 *
 * Returns required shape:
 * {
 *   matched: [],
 *   missing: [],
 *   late: [],
 *   duplicates: [],
 *   mismatchedAmounts: [],
 *   invalidRefunds: []
 * }
 */
function reconcile(transactions, settlements) {
  const txById = new Map(transactions.map((t) => [t.id, t]));
  const settlementsByTxnId = new Map();

  for (const s of settlements) {
    const key = s.transactionId;
    const arr = settlementsByTxnId.get(key) || [];
    arr.push(s);
    settlementsByTxnId.set(key, arr);
  }

  const report = {
    matched: [],
    missing: [],
    late: [],
    duplicates: [],
    mismatchedAmounts: [],
    invalidRefunds: [],
    summary: {
      cutoffDate: CUTOFF_DATE_ISO,
      totalTransactions: transactions.length,
      totalSettlements: settlements.length,
      totalIssues: 0,
      totals: {
        transactions: sumAmounts(transactions, "amount"),
        settlements: sumAmounts(settlements, "amount"),
        delta: 0,
      },
    },
  };

  // Duplicates
  for (const [txnId, arr] of settlementsByTxnId.entries()) {
    if (arr.length > 1) {
      report.duplicates.push({
        transactionId: txnId,
        settlementIds: arr.map((x) => x.id),
        count: arr.length,
      });
    }
  }

  // Invalid refunds in settlements
  for (const s of settlements) {
    const isRefund = Number(s.amount) < 0;
    if (!isRefund) continue;

    const refundTxn = txById.get(s.transactionId);
    if (!refundTxn) {
      report.invalidRefunds.push({
        transactionId: s.transactionId,
        settlementId: s.id,
        reason: "Refund settlement has no matching platform transaction",
      });
      continue;
    }

    if (refundTxn.type !== "refund") {
      report.invalidRefunds.push({
        transactionId: s.transactionId,
        settlementId: s.id,
        reason: "Refund settlement matched to a non-refund platform transaction",
      });
      continue;
    }

    const originalId = refundTxn.originalTransactionId;
    const original = originalId ? txById.get(originalId) : null;
    if (!original) {
      report.invalidRefunds.push({
        transactionId: s.transactionId,
        settlementId: s.id,
        reason: "Refund platform transaction has no valid original transaction",
      });
    }
  }

  // Transaction-by-transaction matching
  for (const t of transactions) {
    const sArr = settlementsByTxnId.get(t.id) || [];
    const s = sArr[0]; // if duplicates exist, treat first as the primary match

    if (!s) {
      if (!isAfterCutoff(t.createdAt)) {
        report.missing.push({
          transactionId: t.id,
          createdAt: t.createdAt,
          amount: t.amount,
          currency: t.currency,
        });
      }
      continue;
    }

    const createdMonth = toMonthKey(t.createdAt);
    const settledMonth = toMonthKey(s.settledAt);

    if (createdMonth !== settledMonth && settledMonth > createdMonth) {
      // specifically track late settlements (next month)
      if (isAfterCutoff(s.settledAt)) {
        report.late.push({
          transactionId: t.id,
          createdAt: t.createdAt,
          settledAt: s.settledAt,
          amount: t.amount,
          settledAmount: s.amount,
        });
      }
    }

    const delta = Number(s.amount) - Number(t.amount);
    if (abs(delta) > AMOUNT_TOLERANCE) {
      report.mismatchedAmounts.push({
        transactionId: t.id,
        createdAt: t.createdAt,
        settledAt: s.settledAt,
        amount: t.amount,
        settledAmount: s.amount,
        delta,
        reason: "Per-transaction amount mismatch",
      });
      continue;
    }

    report.matched.push({
      transactionId: t.id,
      createdAt: t.createdAt,
      settledAt: s.settledAt,
      amount: t.amount,
      settledAmount: s.amount,
      delta,
    });
  }

  // Aggregate rounding-only check:
  // If per-transaction deltas are all within tolerance for a "clean" matched set, but the clean
  // totals differ beyond tolerance, flag it as a rounding issue (only visible in totals).
  const txTotal = report.summary.totals.transactions;
  const stTotal = report.summary.totals.settlements;
  report.summary.totals.delta = stTotal - txTotal;

  const duplicateTxnIds = new Set(report.duplicates.map((d) => d.transactionId));
  const lateTxnIds = new Set(report.late.map((l) => l.transactionId));
  const cleanMatched = report.matched.filter(
    (m) => !duplicateTxnIds.has(m.transactionId) && !lateTxnIds.has(m.transactionId)
  );

  const cleanTxnTotal = cleanMatched.reduce((acc, m) => acc + Number(m.amount), 0);
  const cleanSettlementTotal = cleanMatched.reduce((acc, m) => acc + Number(m.settledAmount), 0);
  const cleanDelta = cleanSettlementTotal - cleanTxnTotal;

  const anyLargePerTxnMismatch = report.mismatchedAmounts.some((x) => x.reason === "Per-transaction amount mismatch");
  if (!anyLargePerTxnMismatch && abs(cleanDelta) > AMOUNT_TOLERANCE) {
    report.mismatchedAmounts.push({
      transactionId: "__TOTAL__",
      createdAt: null,
      settledAt: null,
      amount: cleanTxnTotal,
      settledAmount: cleanSettlementTotal,
      delta: cleanDelta,
      reason: "Rounding difference detectable only in totals (clean matched set)",
      severity: "warning",
    });
  }

  report.summary.totalIssues =
    report.missing.length +
    report.late.length +
    report.duplicates.length +
    report.invalidRefunds.length +
    report.mismatchedAmounts.length;

  return report;
}

module.exports = { reconcile, AMOUNT_TOLERANCE };

