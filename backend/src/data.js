/**
 * Assumptions:
 * - Settlement delay is 1–2 days.
 * - Transaction ID uniquely identifies a transaction.
 * - Refunds are negative amounts.
 * - Month-end cutoff is March 31.
 */
const CUTOFF_DATE_ISO = "2026-03-31T23:59:59.999Z";

function iso(dateStr) {
  return new Date(dateStr).toISOString();
}

/**
 * Platform transactions (instant, at time of payment/refund).
 * @returns {{ transactions: any[], settlements: any[] }}
 */
function generateSyntheticData() {
  // March platform activity (month-end cutoff is March 31)
  const transactions = [
    { id: "TXN-1001", createdAt: iso("2026-03-05T10:11:00Z"), currency: "INR", amount: 1999.0, type: "payment" },
    { id: "TXN-1002", createdAt: iso("2026-03-05T10:15:00Z"), currency: "INR", amount: 4950.0, type: "payment" },
    { id: "TXN-1003", createdAt: iso("2026-03-12T14:02:00Z"), currency: "INR", amount: 525.0, type: "payment" },

    // Missing settlement case
    { id: "TXN-1004", createdAt: iso("2026-03-20T08:30:00Z"), currency: "INR", amount: 1200.0, type: "payment" },

    // Late settlement (settled next month)
    { id: "TXN-1005", createdAt: iso("2026-03-31T21:40:00Z"), currency: "INR", amount: 10000.0, type: "payment" },

    // Refund (valid): matches a settlement refund and has an original transaction
    { id: "TXN-1006", createdAt: iso("2026-03-10T09:00:00Z"), currency: "INR", amount: 2500.0, type: "payment" },
    { id: "TXN-1006-R1", createdAt: iso("2026-03-11T09:05:00Z"), currency: "INR", amount: -2500.0, type: "refund", originalTransactionId: "TXN-1006" },

    // Five transactions with small per-item deltas (<= ₹0.01) that add up in totals
    { id: "TXN-2001", createdAt: iso("2026-03-18T12:00:00Z"), currency: "INR", amount: 1000.0, type: "payment" },
    { id: "TXN-2002", createdAt: iso("2026-03-18T12:01:00Z"), currency: "INR", amount: 1000.0, type: "payment" },
    { id: "TXN-2003", createdAt: iso("2026-03-18T12:02:00Z"), currency: "INR", amount: 1000.0, type: "payment" },
    { id: "TXN-2004", createdAt: iso("2026-03-18T12:03:00Z"), currency: "INR", amount: 1000.0, type: "payment" },
    { id: "TXN-2005", createdAt: iso("2026-03-18T12:04:00Z"), currency: "INR", amount: 1000.0, type: "payment" },
  ];

  // Bank settlements (arrive 1–2 days later).
  const settlements = [
    { id: "SET-9001", transactionId: "TXN-1001", settledAt: iso("2026-03-06T02:00:00Z"), currency: "INR", amount: 1999.0, kind: "settlement" },
    { id: "SET-9002", transactionId: "TXN-1002", settledAt: iso("2026-03-06T02:00:00Z"), currency: "INR", amount: 4950.0, kind: "settlement" },
    { id: "SET-9003", transactionId: "TXN-1003", settledAt: iso("2026-03-13T02:00:00Z"), currency: "INR", amount: 525.0, kind: "settlement" },

    // Normal settlement for the original payment (so the only refund-related issue is the invalid refund below)
    { id: "SET-9004", transactionId: "TXN-1006", settledAt: iso("2026-03-11T02:00:00Z"), currency: "INR", amount: 2500.0, kind: "settlement" },

    // Late settlement (date mismatch into next month)
    { id: "SET-9005", transactionId: "TXN-1005", settledAt: iso("2026-04-01T02:00:00Z"), currency: "INR", amount: 10000.0, kind: "settlement" },

    // Valid refund settlement (negative amount)
    { id: "SET-9006", transactionId: "TXN-1006-R1", settledAt: iso("2026-03-12T02:00:00Z"), currency: "INR", amount: -2500.0, kind: "refund" },

    // Duplicate settlement entry (same transactionId appears twice)
    { id: "SET-9010", transactionId: "TXN-1002", settledAt: iso("2026-03-06T02:00:00Z"), currency: "INR", amount: 4950.0, kind: "settlement" },

    // Refund entry without a matching original transaction (no matching platform transaction at all)
    { id: "SET-9011", transactionId: "TXN-9999-R1", settledAt: iso("2026-03-21T02:00:00Z"), currency: "INR", amount: -1500.0, kind: "refund" },

    // Small rounding-like per-item deltas (<= ₹0.01 each) that sum to a noticeable total delta
    { id: "SET-9201", transactionId: "TXN-2001", settledAt: iso("2026-03-19T02:00:00Z"), currency: "INR", amount: 1000.01, kind: "settlement" },
    { id: "SET-9202", transactionId: "TXN-2002", settledAt: iso("2026-03-19T02:00:00Z"), currency: "INR", amount: 1000.01, kind: "settlement" },
    { id: "SET-9203", transactionId: "TXN-2003", settledAt: iso("2026-03-19T02:00:00Z"), currency: "INR", amount: 1000.01, kind: "settlement" },
    { id: "SET-9204", transactionId: "TXN-2004", settledAt: iso("2026-03-19T02:00:00Z"), currency: "INR", amount: 1000.01, kind: "settlement" },
    { id: "SET-9205", transactionId: "TXN-2005", settledAt: iso("2026-03-19T02:00:00Z"), currency: "INR", amount: 1000.01, kind: "settlement" },
  ];

  return { transactions, settlements };
}

module.exports = {
  CUTOFF_DATE_ISO,
  generateSyntheticData,
};

