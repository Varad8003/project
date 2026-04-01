const assert = require("node:assert/strict");
const { generateSyntheticData } = require("./data");
const { reconcile } = require("./reconcile");

function run() {
  const { transactions, settlements } = generateSyntheticData();
  const report = reconcile(transactions, settlements);

  // Test: missing settlement (TXN-1004)
  assert.ok(report.missing.some((x) => x.transactionId === "TXN-1004"));

  // Test: late settlement (TXN-1005 settled in April)
  assert.ok(report.late.some((x) => x.transactionId === "TXN-1005"));

  // Test: duplicate settlement for TXN-1002
  assert.ok(report.duplicates.some((x) => x.transactionId === "TXN-1002" && x.count === 2));

  // Test: invalid refund settlement (TXN-9999-R1)
  assert.ok(report.invalidRefunds.some((x) => x.transactionId === "TXN-9999-R1"));

  // Test: rounding-only mismatch detectable in totals (we encode as __TOTAL__)
  assert.ok(report.mismatchedAmounts.some((x) => x.transactionId === "__TOTAL__"));

  // Sanity: matched contains a normal transaction
  assert.ok(report.matched.some((x) => x.transactionId === "TXN-1001"));

  console.log("Reconciliation tests passed.");
  console.log(
    JSON.stringify(
      {
        matched: report.matched.length,
        missing: report.missing.length,
        late: report.late.length,
        duplicates: report.duplicates.length,
        mismatchedAmounts: report.mismatchedAmounts.length,
        invalidRefunds: report.invalidRefunds.length,
        totalIssues: report.summary.totalIssues,
        totalDelta: report.summary.totals.delta,
      },
      null,
      2
    )
  );
}

run();

