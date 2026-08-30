"""Database & Audit Logging Persistence (SQLite / Supabase Ready).

Lead: Kamalini (P3: Backend & API Lead)
Project: AI-Based Medication Error Detection and Intelligent Safety Monitoring System
"""

import sqlite3
import json
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

DB_FILE = Path(__file__).resolve().parent / "vitanova.db"


def get_db_connection() -> sqlite3.Connection:
    """Returns a SQLite connection with dict row factory."""
    conn = sqlite3.connect(str(DB_FILE))
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    """Initializes the database tables if they do not already exist."""
    conn = get_db_connection()
    cursor = conn.cursor()

    # Table for prescription checks
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS audit_checks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            check_id TEXT UNIQUE NOT NULL,
            patient_id TEXT,
            drug_name TEXT NOT NULL,
            dosage_mg REAL,
            frequency TEXT,
            status TEXT NOT NULL,
            risk_score INTEGER NOT NULL,
            total_alerts INTEGER NOT NULL,
            alerts_json TEXT,
            recommendations_json TEXT,
            timestamp TEXT NOT NULL
        )
    """)

    # Table for clinician overrides
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS clinician_overrides (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            check_id TEXT NOT NULL,
            clinician_id TEXT NOT NULL,
            reason TEXT NOT NULL,
            risk_score_at_override INTEGER NOT NULL,
            status_at_override TEXT NOT NULL,
            timestamp TEXT NOT NULL,
            FOREIGN KEY (check_id) REFERENCES audit_checks (check_id)
        )
    """)

    conn.commit()
    conn.close()


def record_audit_check(
    check_id: str,
    patient_id: Optional[str],
    drug_name: str,
    dosage_mg: Optional[float],
    frequency: Optional[str],
    status: str,
    risk_score: int,
    total_alerts: int,
    alerts: List[Dict[str, Any]],
    recommendations: List[str]
) -> None:
    """Inserts a new assessment result into the audit log."""
    conn = get_db_connection()
    cursor = conn.cursor()
    now_iso = datetime.utcnow().isoformat() + "Z"

    cursor.execute("""
        INSERT OR REPLACE INTO audit_checks 
        (check_id, patient_id, drug_name, dosage_mg, frequency, status, risk_score, total_alerts, alerts_json, recommendations_json, timestamp)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        check_id,
        patient_id or "ANONYMOUS",
        drug_name,
        dosage_mg,
        frequency or "Standard",
        status,
        risk_score,
        total_alerts,
        json.dumps(alerts),
        json.dumps(recommendations),
        now_iso
    ))

    conn.commit()
    conn.close()


def record_override(
    check_id: str,
    clinician_id: str,
    reason: str,
    risk_score_at_override: int,
    status_at_override: str
) -> None:
    """Inserts an explicit clinician safety override into the audit record."""
    conn = get_db_connection()
    cursor = conn.cursor()
    now_iso = datetime.utcnow().isoformat() + "Z"

    cursor.execute("""
        INSERT INTO clinician_overrides
        (check_id, clinician_id, reason, risk_score_at_override, status_at_override, timestamp)
        VALUES (?, ?, ?, ?, ?, ?)
    """, (
        check_id,
        clinician_id,
        reason,
        risk_score_at_override,
        status_at_override,
        now_iso
    ))

    conn.commit()
    conn.close()


def get_recent_audit_logs(limit: int = 50) -> List[Dict[str, Any]]:
    """Retrieves recent assessment records with any corresponding clinician overrides."""
    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("""
        SELECT 
            c.check_id, c.patient_id, c.drug_name, c.dosage_mg, c.frequency, 
            c.status, c.risk_score, c.total_alerts, c.alerts_json, c.recommendations_json, c.timestamp,
            o.clinician_id as override_by, o.reason as override_reason, o.timestamp as override_timestamp
        FROM audit_checks c
        LEFT JOIN clinician_overrides o ON c.check_id = o.check_id
        ORDER BY c.id DESC
        LIMIT ?
    """, (limit,))

    rows = cursor.fetchall()
    results = []
    for r in rows:
        results.append({
            "check_id": r["check_id"],
            "patient_id": r["patient_id"],
            "drug_name": r["drug_name"],
            "dosage_mg": r["dosage_mg"],
            "frequency": r["frequency"],
            "status": r["status"],
            "risk_score": r["risk_score"],
            "total_alerts": r["total_alerts"],
            "alerts": json.loads(r["alerts_json"]) if r["alerts_json"] else [],
            "recommendations": json.loads(r["recommendations_json"]) if r["recommendations_json"] else [],
            "timestamp": r["timestamp"],
            "override": {
                "clinician_id": r["override_by"],
                "reason": r["override_reason"],
                "timestamp": r["override_timestamp"]
            } if r["override_by"] else None
        })

    conn.close()
    return results


# Auto-initialize DB on module load
init_db()
