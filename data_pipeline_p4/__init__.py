"""Data Pipeline Module (P4 - Abi).

Handles loading, cleaning, and normalization of EHR mock records, drug-drug interaction databases, and dosage limits.
"""

from .data_loader import DataLoader

__all__ = ["DataLoader"]
