from __future__ import annotations

import argparse
import sys
from datetime import datetime, timezone, timedelta
from decimal import Decimal
from pathlib import Path

from .io import dump_report_json, load_settlements_csv, load_transactions_csv
from .reconcile import ReconcileConfig, reconcile


def _parse_as_of(value: str | None) -> datetime:
    if not value:
        return datetime.now(tz=timezone.utc)
    v = value.strip()
    if v.endswith("Z"):
        v = v[:-1] + "+00:00"
    # Allow date-only (interpreted as midnight UTC)
    if "T" not in v:
        return datetime.fromisoformat(v).replace(tzinfo=timezone.utc)
    return datetime.fromisoformat(v)


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        prog="recon",
        description="Reconcile transactions vs settlements and detect mismatches.",
    )
    p.add_argument("--transactions", required=True, help="Path to transactions CSV.")
    p.add_argument("--settlements", required=True, help="Path to settlements CSV.")
    p.add_argument("--output", required=False, help="Path to write JSON report.")
    p.add_argument("--as-of", required=False, help="ISO8601 datetime or YYYY-MM-DD. Default: now (UTC).")
    p.add_argument("--late-days", type=float, default=2.0, help="Allowed settlement delay in days. Default: 2.")
    p.add_argument("--rounding", default="0.01", help="Rounding tolerance (absolute). Default: 0.01.")
    return p


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)

    txns = load_transactions_csv(args.transactions)
    stls = load_settlements_csv(args.settlements)

    config = ReconcileConfig(
        as_of=_parse_as_of(args.as_of),
        max_settlement_delay=timedelta(days=float(args.late_days)),
        rounding_tolerance=Decimal(args.rounding),
    )
    report = reconcile(txns, stls, config)

    if args.output:
        dump_report_json(args.output, report)
        print(f"Wrote report: {Path(args.output).resolve()}")
    else:
        # Minimal console summary
        s = report.summary
        print("Summary")
        print(f"  transactions: {s.transactions}")
        print(f"  settlements:  {s.settlements}")
        print(f"  duplicates (txn): {s.duplicate_transactions}")
        print(f"  duplicates (stl): {s.duplicate_settlements}")
        print(f"  missing settlements: {s.missing_settlements}")
        print(f"  missing transactions: {s.missing_transactions}")
        print(f"  late settlements: {s.late_settlements}")
        print(f"  rounding diffs: {s.rounding_differences}")
        print(f"  amount mismatches: {s.amount_mismatches}")
        print(f"  currency mismatches: {s.currency_mismatches}")
        print(f"  merchant mismatches: {s.merchant_mismatches}")
        print(f"  invalid refunds: {s.invalid_refunds}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))

