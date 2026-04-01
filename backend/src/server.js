const express = require("express");
const cors = require("cors");
const { generateSyntheticData } = require("./data");
const { reconcile } = require("./reconcile");

const app = express();
app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => res.json({ ok: true }));

app.get("/data", (_req, res) => {
  const data = generateSyntheticData();
  res.json(data);
});

app.get("/reconcile", (_req, res) => {
  const { transactions, settlements } = generateSyntheticData();
  const report = reconcile(transactions, settlements);
  res.json(report);
});

const PORT = process.env.PORT ? Number(process.env.PORT) : 4000;
app.listen(PORT, () => {
  console.log(`Backend listening on http://localhost:${PORT}`);
  // Console validation: run reconcile once on startup
  const { transactions, settlements } = generateSyntheticData();
  const report = reconcile(transactions, settlements);
  console.log(
    "Startup reconciliation summary:",
    JSON.stringify(
      {
        totalTransactions: report.summary.totalTransactions,
        totalSettlements: report.summary.totalSettlements,
        totalIssues: report.summary.totalIssues,
      },
      null,
      2
    )
  );
});

