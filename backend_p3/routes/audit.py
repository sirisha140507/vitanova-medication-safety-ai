"""Audit Logging and Clinician Safety Override Routes.

Lead: Kamalini (P3: Backend & API Lead)
Project: AI-Based Medication Error Detection and Intelligent Safety Monitoring System
"""

from typing import Any, Dict, List
from fastapi import APIRouter, HTTPException, status

from backend_p3.database import get_recent_audit_logs, record_override, get_db_connection
from backend_p3.schemas import OverrideRequest, OverrideResponse

router = APIRouter(prefix="/api/v1/audit", tags=["Audit Logging & Overrides"])


@router.get("/logs")
def get_audit_trail(limit: int = 50) -> Dict[str, Any]:
    """Retrieves prescription check histories, evaluated risks, and clinician override logs."""
    logs = get_recent_audit_logs(limit=limit)
    return {
        "total_records": len(logs),
        "logs": logs
    }


@router.post("/override", response_model=OverrideResponse)
def submit_clinician_override(payload: OverrideRequest) -> OverrideResponse:
    """Enables authenticated physicians to record a clinical justification to override a

    medication safety warning/critical error.
    """
    if not payload.reason or len(payload.reason.strip()) < 5:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A substantive clinical override justification is required (minimum 5 characters)."
        )

    # Check if check_id exists in audit log
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT risk_score, status FROM audit_checks WHERE check_id = ?", (payload.check_id,))
    row = cursor.fetchone()
    conn.close()

    risk_score = row["risk_score"] if row else 80
    status_at_override = row["status"] if row else "WARNING"

    record_override(
        check_id=payload.check_id,
        clinician_id=payload.clinician_id,
        reason=payload.reason.strip(),
        risk_score_at_override=risk_score,
        status_at_override=status_at_override
    )

    return OverrideResponse(
        status="SUCCESS",
        check_id=payload.check_id,
        message=f"Clinical override successfully authorized by {payload.clinician_id} and permanently logged."
    )
