from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta
from decimal import Decimal
from typing import Iterable

from .models import Settlement, Transaction


@dataclass(frozen=True, slots=True)
class ReconcileConfig:
    """
    - as_of: reference time for determining "missing" vs "still pending"
    - max_settlement_delay: allowed delay between transaction.created_at and settlement.settled_at
    - rounding_tolerance: maximum absolute amount difference to be considered a rounding difference
    """

    as_of: datetime
    max_settlement_delay: timedelta = timedelta(days=2)
    rounding_tolerance: Decimal = Decimal("0.01")


@dataclass(frozen=True, slots=True)
class ReconcileSummary:
    transactions: int
    settlements: int
    duplicate_transactions: int
    duplicate_settlements: int
    missing_settlements: int
    missing_transactions: int
    late_settlements: int
    rounding_differences: int
    amount_mismatches: int
    currency_mismatches: int
    merchant_mismatches: int
    invalid_refunds: int


@dataclass(frozen=True, slots=True)
class ReconcileReport:
    summary: ReconcileSummary
    duplicate_transactions: list[dict]
    duplicate_settlements: list[dict]
    missing_settlements: list[dict]
    missing_transactions: list[dict]
    late_settlements: list[dict]
    rounding_differences: list[dict]
    amount_mismatches: list[dict]
    currency_mismatches: list[dict]
    merchant_mismatches: list[dict]
    invalid_refunds: list[dict]
    matched: list[dict]


def reconcile(
    transactions: Iterable[Transaction],
    settlements: Iterable[Settlement],
    config: ReconcileConfig,
) -> ReconcileReport:
    txns = list(transactions)
    stls = list(settlements)

    dup_txn_groups = _find_duplicates(txns, key=lambda t: t.txn_id)
    dup_stl_groups = _find_duplicates(stls, key=lambda s: s.settlement_id)

    txn_by_id = {t.txn_id: t for t in txns if t.txn_id}
    settlements_by_txn_id = _group_by(stls, key=lambda s: s.txn_id)

    # Invalid refunds (based on transaction dataset itself)
    invalid_refunds = _validate_refunds(txns, txn_by_id)

    missing_settlements: list[dict] = []
    late_settlements: list[dict] = []
    rounding_differences: list[dict] = []
    amount_mismatches: list[dict] = []
    currency_mismatches: list[dict] = []
    merchant_mismatches: list[dict] = []
    matched: list[dict] = []

    # Settlement-side duplicates by txn_id can cause multiple matches.
    duplicate_settlements_by_txn_id = {
        k: v for k, v in settlements_by_txn_id.items() if k and len(v) > 1
    }

    # When txn_ids are duplicated, report them in duplicates but reconcile each txn_id once
    # to avoid double-counting late/missing/mismatch buckets.
    txns_unique: list[Transaction] = []
    seen_txn_ids: set[str] = set()
    for t in txns:
        if not t.txn_id:
            continue
        if t.txn_id in seen_txn_ids:
            continue
        seen_txn_ids.add(t.txn_id)
        txns_unique.append(t)

    for t in txns_unique:
        if not t.txn_id:
            continue
        s_list = settlements_by_txn_id.get(t.txn_id, [])
        if not s_list:
            # Only flag as missing if it's older than the allowed delay (otherwise it's just pending).
            if config.as_of - t.created_at > config.max_settlement_delay:
                missing_settlements.append(
                    {
                        "txn": _transaction_row(t),
                        "reason": "No settlement found (past allowed delay).",
                    }
                )
            continue

        # Prefer the earliest settlement record for comparisons; keep the rest in duplicates bucket above.
        s = min(s_list, key=lambda x: x.settled_at)

        if s.currency != t.currency:
            currency_mismatches.append({"txn": _transaction_row(t), "settlement": _settlement_row(s)})
            continue
        if s.merchant_id != t.merchant_id:
            merchant_mismatches.append({"txn": _transaction_row(t), "settlement": _settlement_row(s)})
            continue

        diff = s.amount_settled - t.amount
        if diff != 0:
            if abs(diff) <= config.rounding_tolerance:
                rounding_differences.append(
                    {
                        "txn": _transaction_row(t),
                        "settlement": _settlement_row(s),
                        "amount_diff": str(diff),
                    }
                )
            else:
                amount_mismatches.append(
                    {
                        "txn": _transaction_row(t),
                        "settlement": _settlement_row(s),
                        "amount_diff": str(diff),
                    }
                )
            continue

        if s.settled_at - t.created_at > config.max_settlement_delay:
            late_settlements.append(
                {
                    "txn": _transaction_row(t),
                    "settlement": _settlement_row(s),
                    "delay_hours": (s.settled_at - t.created_at).total_seconds() / 3600,
                }
            )
            continue

        matched.append({"txn": _transaction_row(t), "settlement": _settlement_row(s)})

    # Settlements that reference unknown transactions
    missing_transactions: list[dict] = []
    for s in stls:
        if not s.txn_id or s.txn_id not in txn_by_id:
            missing_transactions.append({"settlement": _settlement_row(s), "reason": "No matching transaction."})

    duplicate_settlements: list[dict] = [
        {"settlement_id": k, "settlements": [_settlement_row(x) for x in v]} for k, v in dup_stl_groups.items()
    ]
    if duplicate_settlements_by_txn_id:
        duplicate_settlements.extend(
            [
                {"settlement_id": f"txn_id:{txn_id}", "settlements": [_settlement_row(x) for x in stls_for_txn]}
                for txn_id, stls_for_txn in duplicate_settlements_by_txn_id.items()
            ]
        )

    report = ReconcileReport(
        summary=ReconcileSummary(
            transactions=len(txns),
            settlements=len(stls),
            duplicate_transactions=sum(len(g) for g in dup_txn_groups.values()),
            duplicate_settlements=len(duplicate_settlements),
            missing_settlements=len(missing_settlements),
            missing_transactions=len(missing_transactions),
            late_settlements=len(late_settlements),
            rounding_differences=len(rounding_differences),
            amount_mismatches=len(amount_mismatches),
            currency_mismatches=len(currency_mismatches),
            merchant_mismatches=len(merchant_mismatches),
            invalid_refunds=len(invalid_refunds),
        ),
        duplicate_transactions=[
            {"txn_id": k, "transactions": [_transaction_row(x) for x in v]} for k, v in dup_txn_groups.items()
        ],
        duplicate_settlements=duplicate_settlements,
        missing_settlements=missing_settlements,
        missing_transactions=missing_transactions,
        late_settlements=late_settlements,
        rounding_differences=rounding_differences,
        amount_mismatches=amount_mismatches,
        currency_mismatches=currency_mismatches,
        merchant_mismatches=merchant_mismatches,
        invalid_refunds=invalid_refunds,
        matched=matched,
    )

    return report


def _find_duplicates(items: list, key) -> dict[str, list]:
    groups: dict[str, list] = {}
    for it in items:
        k = key(it)
        if not k:
            continue
        groups.setdefault(k, []).append(it)
    return {k: v for k, v in groups.items() if len(v) > 1}


def _group_by(items: Iterable, key) -> dict[str, list]:
    groups: dict[str, list] = {}
    for it in items:
        k = key(it)
        if not k:
            continue
        groups.setdefault(k, []).append(it)
    return groups


def _transaction_row(t: Transaction) -> dict:
    return {
        "txn_id": t.txn_id,
        "merchant_id": t.merchant_id,
        "currency": t.currency,
        "amount": str(t.amount),
        "created_at": t.created_at.isoformat(),
        "type": t.type,
        "original_txn_id": t.original_txn_id,
    }


def _settlement_row(s: Settlement) -> dict:
    return {
        "settlement_id": s.settlement_id,
        "txn_id": s.txn_id,
        "merchant_id": s.merchant_id,
        "currency": s.currency,
        "amount_settled": str(s.amount_settled),
        "settled_at": s.settled_at.isoformat(),
        "status": s.status,
    }


def _validate_refunds(txns: list[Transaction], txn_by_id: dict[str, Transaction]) -> list[dict]:
    invalid: list[dict] = []
    for t in txns:
        if t.type != "refund":
            continue
        if not t.original_txn_id:
            invalid.append({"txn": _transaction_row(t), "reason": "Refund missing original_txn_id."})
            continue
        orig = txn_by_id.get(t.original_txn_id)
        if orig is None:
            invalid.append({"txn": _transaction_row(t), "reason": "Refund references unknown original_txn_id."})
            continue
        if orig.type != "payment":
            invalid.append({"txn": _transaction_row(t), "reason": "Refund original_txn_id is not a payment."})
            continue
        if t.currency != orig.currency or t.merchant_id != orig.merchant_id:
            invalid.append(
                {
                    "txn": _transaction_row(t),
                    "reason": "Refund currency/merchant mismatch versus original payment.",
                    "original": _transaction_row(orig),
                }
            )
            continue
        # Convention: refunds are negative amounts (or positive with explicit type).
        refund_mag = abs(t.amount)
        payment_mag = abs(orig.amount)
        if refund_mag > payment_mag:
            invalid.append(
                {
                    "txn": _transaction_row(t),
                    "reason": "Refund amount exceeds original payment.",
                    "original": _transaction_row(orig),
                }
            )
    return invalid

