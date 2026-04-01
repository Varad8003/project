from __future__ import annotations

import csv
import json
from dataclasses import asdict
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any, Iterable

from .models import Settlement, Transaction


def _parse_decimal(value: str) -> Decimal:
    try:
        return Decimal(value)
    except (InvalidOperation, TypeError) as e:
        raise ValueError(f"Invalid decimal amount: {value!r}") from e


def _parse_datetime(value: str) -> datetime:
    # Supports ISO8601 like 2026-04-01T12:34:56Z or with offset.
    v = value.strip()
    if v.endswith("Z"):
        v = v[:-1] + "+00:00"
    try:
        dt = datetime.fromisoformat(v)
        return dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)
    except ValueError as e:
        raise ValueError(f"Invalid datetime: {value!r}. Expected ISO8601.") from e


def load_transactions_csv(path: str | Path) -> list[Transaction]:
    """
    Expected headers:
      txn_id,merchant_id,currency,amount,created_at,type,original_txn_id
    """
    p = Path(path)
    with p.open("r", newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        rows = list(reader)

    txns: list[Transaction] = []
    for i, r in enumerate(rows, start=2):  # header is line 1
        try:
            txns.append(
                Transaction(
                    txn_id=(r.get("txn_id") or "").strip(),
                    merchant_id=(r.get("merchant_id") or "").strip(),
                    currency=(r.get("currency") or "").strip(),
                    amount=_parse_decimal((r.get("amount") or "").strip()),
                    created_at=_parse_datetime((r.get("created_at") or "").strip()),
                    type=((r.get("type") or "payment").strip() or "payment"),  # type: ignore[arg-type]
                    original_txn_id=((r.get("original_txn_id") or "").strip() or None),
                )
            )
        except Exception as e:
            raise ValueError(f"Bad transaction row at CSV line {i}: {r}") from e

    return txns


def load_settlements_csv(path: str | Path) -> list[Settlement]:
    """
    Expected headers:
      settlement_id,txn_id,merchant_id,currency,amount_settled,settled_at,status
    """
    p = Path(path)
    with p.open("r", newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        rows = list(reader)

    stls: list[Settlement] = []
    for i, r in enumerate(rows, start=2):
        try:
            stls.append(
                Settlement(
                    settlement_id=(r.get("settlement_id") or "").strip(),
                    txn_id=(r.get("txn_id") or "").strip(),
                    merchant_id=(r.get("merchant_id") or "").strip(),
                    currency=(r.get("currency") or "").strip(),
                    amount_settled=_parse_decimal((r.get("amount_settled") or "").strip()),
                    settled_at=_parse_datetime((r.get("settled_at") or "").strip()),
                    status=((r.get("status") or "settled").strip() or "settled"),
                )
            )
        except Exception as e:
            raise ValueError(f"Bad settlement row at CSV line {i}: {r}") from e

    return stls


def dump_report_json(path: str | Path, report: Any) -> None:
    p = Path(path)
    with p.open("w", encoding="utf-8") as f:
        json.dump(report, f, indent=2, default=_json_default)


def _json_default(obj: Any) -> Any:
    if isinstance(obj, Decimal):
        return str(obj)
    if isinstance(obj, datetime):
        return obj.isoformat()
    if hasattr(obj, "__dataclass_fields__"):
        return asdict(obj)
    raise TypeError(f"Not JSON serializable: {type(obj).__name__}")


def dump_rows_csv(path: str | Path, rows: Iterable[dict[str, Any]]) -> None:
    rows = list(rows)
    p = Path(path)
    if not rows:
        p.write_text("", encoding="utf-8")
        return
    headers = sorted({k for r in rows for k in r.keys()})
    with p.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=headers)
        writer.writeheader()
        for r in rows:
            writer.writerow({k: _json_default(v) if isinstance(v, (Decimal, datetime)) else v for k, v in r.items()})

