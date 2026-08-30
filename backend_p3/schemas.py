"""Pydantic Request & Response Data Schemas.

Lead: Kamalini (P3: Backend & API Lead)
Project: AI-Based Medication Error Detection and Intelligent Safety Monitoring System
"""

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class PrescriptionItem(BaseModel):
    drug_name: str = Field(..., example="Warfarin", description="Brand or generic name of drug")
    dosage_mg: Optional[float] = Field(None, example=5.0, description="Dose in milligrams")
    frequency: Optional[str] = Field("Once daily", example="Once daily at bedtime", description="Dosing frequency")
    route: Optional[str] = Field("Oral", example="Oral", description="Administration route")


class PatientData(BaseModel):
    patient_id: Optional[str] = Field(None, example="PAT-101")
    name: Optional[str] = Field(None, example="Harold Jenkins")
    age: Optional[int] = Field(None, example=74, ge=0, le=130)
    gender: Optional[str] = Field(None, example="Male")
    weight_kg: Optional[float] = Field(None, example=68.5, ge=0.5, le=500.0)
    height_cm: Optional[float] = Field(None, example=172.0, ge=30.0, le=300.0)
    bmi: Optional[float] = Field(None, example=23.15)
    creatinine_clearance_ml_min: Optional[float] = Field(None, example=42.0)
    is_pregnant: Optional[bool] = Field(False, example=False)
    allergies: List[str] = Field(default_factory=list, example=["Penicillin", "Sulfa Drugs"])
    conditions: List[str] = Field(default_factory=list, example=["Atrial Fibrillation", "Hypertension"])
    current_medications: List[Any] = Field(
        default_factory=list,
        example=[{"drug_name": "Warfarin", "dosage_mg": 5.0}, "Lisinopril"]
    )


class PrescriptionCheckRequest(BaseModel):
    patient_id: Optional[str] = Field(None, example="PAT-101")
    patient_name: Optional[str] = Field(None, example="Eleanor Vance")
    age: Optional[int] = Field(None, example=74)
    weight_kg: Optional[float] = Field(None, example=68.5)
    height_cm: Optional[float] = Field(None, example=172.0)
    bmi: Optional[float] = Field(None, example=23.15)
    creatinine_clearance_ml_min: Optional[float] = Field(None, example=42.0)
    is_pregnant: Optional[bool] = Field(False, example=False)
    allergies: List[str] = Field(default_factory=list, example=["Penicillin"])
    conditions: List[str] = Field(default_factory=list, example=["Atrial Fibrillation"])
    current_medications: List[Any] = Field(
        default_factory=list,
        example=[{"drug_name": "Warfarin", "dosage_mg": 5.0}]
    )
    new_prescription: PrescriptionItem = Field(
        ...,
        example={"drug_name": "Aspirin", "dosage_mg": 325.0, "frequency": "Once daily", "route": "Oral"}
    )
    clinical_notes: Optional[str] = Field(
        None,
        example="Patient presents with mild headache. Prescribed Aspirin 325 mg oral once daily."
    )


class SafetyAlert(BaseModel):
    alert_type: str = Field(..., example="DRUG_DRUG_INTERACTION")
    severity: str = Field(..., example="CRITICAL_ERROR")  # "SAFE" | "WARNING" | "CRITICAL_ERROR"
    risk_score: int = Field(..., example=95, ge=0, le=100)
    drugs_involved: List[str] = Field(default_factory=list, example=["Aspirin", "Warfarin"])
    mechanism: str = Field("", example="Synergistic antiplatelet and anticoagulant effect.")
    clinical_impact: str = Field("", example="Severe risk of major gastrointestinal hemorrhage.")
    recommendation: str = Field("", example="Avoid concurrent use unless strictly indicated.")


class PrescriptionCheckResponse(BaseModel):
    check_id: str
    status: str = Field(..., example="CRITICAL_ERROR")  # "SAFE" | "WARNING" | "CRITICAL_ERROR"
    risk_score: int = Field(..., example=95, ge=0, le=100)
    total_alerts: int = Field(..., example=1)
    alerts: List[SafetyAlert] = Field(default_factory=list)
    recommendations: List[str] = Field(default_factory=list)
    nlp_extraction: Optional[Dict[str, Any]] = None
    timestamp: str


class OverrideRequest(BaseModel):
    check_id: str = Field(..., example="chk_20260829_001")
    clinician_id: str = Field(..., example="DR-7821")
    reason: str = Field(..., example="Benefit of antiplatelet post-stent outweighs bleeding risk; patient placed on intensive PPI co-therapy.")


class OverrideResponse(BaseModel):
    status: str = Field("SUCCESS")
    check_id: str
    message: str


class HealthResponse(BaseModel):
    status: str = "healthy"
    system: str = "Team VitaNova AI Medication Safety Engine"
    version: str = "1.0.0"
    modules: Dict[str, str] = {
        "p1_ml_nlp": "ready",
        "p2_frontend": "ready",
        "p3_backend": "ready",
        "p4_data_engine": "ready"
    }
