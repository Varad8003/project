from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from typing import Literal

TransactionType = Literal["payment", "refund"]


@dataclass(frozen=True, slots=True)
class Transaction:
    txn_id: str
    merchant_id: str
    currency: str
    amount: Decimal
    created_at: datetime
    type: TransactionType = "payment"
    original_txn_id: str | None = None


@dataclass(frozen=True, slots=True)
class Settlement:
    settlement_id: str
    txn_id: str
    merchant_id: str
    currency: str
    amount_settled: Decimal
    settled_at: datetime
    status: str = "settled"

