"""Medication Safety Analysis and Clinical Decision Support Endpoints.

Lead: Kamalini (P3: Backend & API Lead)
Integration: Aswini (P1: ML & NLP) & Abi (P4: Data Pipeline)
Project: AI-Based Medication Error Detection and Intelligent Safety Monitoring System
"""

import sys
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List

from fastapi import APIRouter, HTTPException, status

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(ROOT_DIR))

from backend_p3.database import record_audit_check
from backend_p3.schemas import PrescriptionCheckRequest, PrescriptionCheckResponse, SafetyAlert
from data_pipeline_p4.data_loader import default_loader
from ml_pipeline_p1.ddi_checker import default_ddi_checker
from ml_pipeline_p1.nlp_parser import default_nlp_parser
from ml_pipeline_p1.rules_engine import default_rules_engine

router = APIRouter(prefix="/api/v1", tags=["Prescription Safety Analysis"])


@router.post("/check-prescription", response_model=PrescriptionCheckResponse)
def check_prescription(payload: PrescriptionCheckRequest) -> PrescriptionCheckResponse:
    """Executes multi-layered safety verification combining DDI detection, allergy

    cross-reactivity, condition contraindications, dosage anomaly detection, and
    clinical notes NLP parsing.
    """
    check_id = f"chk_{datetime.utcnow().strftime('%Y%m%d%H%M%S')}_{uuid.uuid4().hex[:6]}"
    now_iso = datetime.utcnow().isoformat() + "Z"

    # Auto-populate from mock EHR if patient_id is provided and profile is sparse
    patient_id = payload.patient_id
    age = payload.age
    weight_kg = payload.weight_kg
    crcl = payload.creatinine_clearance_ml_min
    is_pregnant = payload.is_pregnant or False
    allergies = list(payload.allergies)
    conditions = list(payload.conditions)
    current_meds_raw = list(payload.current_medications)

    if patient_id:
        ehr = default_loader.get_patient(patient_id)
        if ehr:
            if age is None:
                age = ehr.get("age")
            if weight_kg is None:
                weight_kg = ehr.get("weight_kg")
            if crcl is None:
                crcl = ehr.get("creatinine_clearance_ml_min")
            if not allergies:
                allergies = ehr.get("allergies", [])
            if not conditions:
                conditions = ehr.get("conditions", [])
            if not current_meds_raw:
                current_meds_raw = ehr.get("current_medications", [])

    # Extract medication names
    current_med_names = []
    for item in current_meds_raw:
        if isinstance(item, dict):
            name = item.get("drug_name") or item.get("name") or ""
            if name:
                current_med_names.append(name)
        elif isinstance(item, str):
            current_med_names.append(item)

    rx = payload.new_prescription
    new_drug = rx.drug_name
    dosage_mg = rx.dosage_mg
    frequency = rx.frequency or "Once daily"

    # 1. NLP parsing of free-text clinical notes
    nlp_result = None
    if payload.clinical_notes and payload.clinical_notes.strip():
        nlp_result = default_nlp_parser.extract_entities(payload.clinical_notes)

    # 2. Run check pipelines
    raw_alerts: List[Dict[str, Any]] = []

    # DDI & Duplicate Therapy
    raw_alerts.extend(default_ddi_checker.check_interactions(new_drug, current_med_names))
    raw_alerts.extend(default_ddi_checker.check_duplicate_therapy(new_drug, current_med_names))

    # Dosage Anomaly
    raw_alerts.extend(default_ddi_checker.check_dosage(
        drug_name=new_drug,
        dosage_mg=dosage_mg,
        frequency=frequency,
        patient_age=age,
        patient_weight_kg=weight_kg
    ))

    # Allergy & Disease Contraindications & Beers Criteria
    raw_alerts.extend(default_rules_engine.check_allergies(new_drug, allergies))
    raw_alerts.extend(default_rules_engine.check_disease_contraindications(new_drug, conditions, crcl, is_pregnant))
    raw_alerts.extend(default_rules_engine.check_geriatric_rules(new_drug, age))

    # Convert to SafetyAlert models
    alerts: List[SafetyAlert] = []
    for a in raw_alerts:
        alerts.append(SafetyAlert(
            alert_type=a.get("alert_type", "SAFETY_ALERT"),
            severity=a.get("severity", "WARNING"),
            risk_score=a.get("risk_score", 60),
            drugs_involved=a.get("drugs_involved", [new_drug]),
            mechanism=a.get("mechanism", ""),
            clinical_impact=a.get("clinical_impact", ""),
            recommendation=a.get("recommendation", "")
        ))

    # Calculate overall risk score and status
    if any(a.severity == "CRITICAL_ERROR" for a in alerts):
        overall_status = "CRITICAL_ERROR"
        risk_score = max([a.risk_score for a in alerts])
    elif any(a.severity == "WARNING" for a in alerts):
        overall_status = "WARNING"
        risk_score = max([a.risk_score for a in alerts])
    else:
        overall_status = "SAFE"
        risk_score = 10

    recommendations = [a.recommendation for a in alerts if a.recommendation]
    if not recommendations:
        recommendations = ["Prescription parameters conform to clinical safety guidelines."]

    # Record in persistent audit log
    record_audit_check(
        check_id=check_id,
        patient_id=patient_id,
        drug_name=new_drug,
        dosage_mg=dosage_mg,
        frequency=frequency,
        status=overall_status,
        risk_score=risk_score,
        total_alerts=len(alerts),
        alerts=[a.model_dump() if hasattr(a, 'model_dump') else a.dict() for a in alerts],
        recommendations=recommendations
    )

    return PrescriptionCheckResponse(
        check_id=check_id,
        status=overall_status,
        risk_score=risk_score,
        total_alerts=len(alerts),
        alerts=alerts,
        recommendations=recommendations,
        nlp_extraction=nlp_result,
        timestamp=now_iso
    )


@router.get("/patients")
def get_patients():
    """Returns list of all available mock patient profiles for testing."""
    return {"patients": default_loader.get_all_patients()}


@router.get("/patient/{patient_id}")
def get_patient(patient_id: str):
    """Retrieves a single patient record by ID."""
    p = default_loader.get_patient(patient_id)
    if not p:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Patient with ID '{patient_id}' not found in EHR database."
        )
    return p


@router.get("/drugs")
def get_known_drugs():
    """Returns catalog of known generic drugs and brand synonyms for UI autocompletion."""
    return {"drugs": default_loader.get_known_drugs()}
