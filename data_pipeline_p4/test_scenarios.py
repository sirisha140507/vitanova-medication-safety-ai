"""Automated Clinical Test Suite & Edge-Case Validation Runner.

Lead: Abi (P4: Data Engineering & Validation)
Project: AI-Based Medication Error Detection and Intelligent Safety Monitoring System
"""

import sys
from pathlib import Path
from typing import Dict, Any

# Adjust paths to import sibling modules
ROOT_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT_DIR))

from data_pipeline_p4.data_loader import DataLoader
from ml_pipeline_p1.nlp_parser import ClinicalNLPParser
from ml_pipeline_p1.ddi_checker import DDIChecker
from ml_pipeline_p1.rules_engine import ClinicalRulesEngine


def run_full_safety_assessment(
    patient_data: Dict[str, Any],
    new_prescription: Dict[str, Any],
    clinical_notes: str = "",
    loader: DataLoader = None,
    nlp_parser: ClinicalNLPParser = None,
    ddi_checker: DDIChecker = None,
    rules_engine: ClinicalRulesEngine = None
) -> Dict[str, Any]:
    """Orchestrates P1 and P4 modules to execute an end-to-end clinical safety check."""
    loader = loader or DataLoader()
    nlp_parser = nlp_parser or ClinicalNLPParser()
    ddi_checker = ddi_checker or DDIChecker(loader)
    rules_engine = rules_engine or ClinicalRulesEngine(loader)

    drug_name = new_prescription.get("drug_name", "").strip()
    dosage_mg = new_prescription.get("dosage_mg")
    frequency = new_prescription.get("frequency", "Once daily")

    age = patient_data.get("age")
    weight_kg = patient_data.get("weight_kg")
    crcl = patient_data.get("creatinine_clearance_ml_min")
    is_pregnant = patient_data.get("is_pregnant", False)
    allergies = patient_data.get("allergies", [])
    conditions = patient_data.get("conditions", [])
    current_meds = [m["drug_name"] if isinstance(m, dict) else str(m) for m in patient_data.get("current_medications", [])]

    # NLP entity extraction if notes present
    nlp_result = nlp_parser.extract_entities(clinical_notes) if clinical_notes else None

    # Run check engines
    all_alerts = []
    all_alerts.extend(ddi_checker.check_interactions(drug_name, current_meds))
    all_alerts.extend(ddi_checker.check_duplicate_therapy(drug_name, current_meds))
    all_alerts.extend(ddi_checker.check_dosage(drug_name, dosage_mg, frequency, age, weight_kg))
    all_alerts.extend(rules_engine.check_allergies(drug_name, allergies))
    all_alerts.extend(rules_engine.check_disease_contraindications(drug_name, conditions, crcl, is_pregnant))
    all_alerts.extend(rules_engine.check_geriatric_rules(drug_name, age))

    # Calculate overall status and risk score
    if any(a["severity"] == "CRITICAL_ERROR" for a in all_alerts):
        overall_status = "CRITICAL_ERROR"
        max_score = max([a.get("risk_score", 85) for a in all_alerts])
    elif any(a["severity"] == "WARNING" for a in all_alerts):
        overall_status = "WARNING"
        max_score = max([a.get("risk_score", 60) for a in all_alerts])
    else:
        overall_status = "SAFE"
        max_score = 10

    recommendations = [a["recommendation"] for a in all_alerts if a.get("recommendation")]
    if not recommendations:
        recommendations = ["Prescription parameters conform to clinical safety guidelines."]

    return {
        "status": overall_status,
        "risk_score": max_score,
        "total_alerts": len(all_alerts),
        "alerts": all_alerts,
        "recommendations": recommendations,
        "nlp_extraction": nlp_result
    }


def run_test_suite():
    """Runs standard validation scenarios and outputs formatted test summary."""
    loader = DataLoader()
    nlp_parser = ClinicalNLPParser()
    ddi_checker = DDIChecker(loader)
    rules_engine = ClinicalRulesEngine(loader)

    print("=" * 80)
    print(" Team VitaNova - AI Medication Safety Engine Verification Suite ")
    print("=" * 80)

    scenarios = [
        {
            "id": "TC-01",
            "name": "Safe Prescription Validation",
            "patient": loader.get_patient("PAT-101"),
            "rx": {"drug_name": "Acetaminophen", "dosage_mg": 500.0, "frequency": "Every 6 hours PRN"},
            "expected_status": "SAFE"
        },
        {
            "id": "TC-02",
            "name": "High-Risk Drug Interaction (Warfarin + Aspirin)",
            "patient": loader.get_patient("PAT-101"),
            "rx": {"drug_name": "Aspirin", "dosage_mg": 325.0, "frequency": "Once daily"},
            "expected_status": "CRITICAL_ERROR"
        },
        {
            "id": "TC-03",
            "name": "Severe Allergy Cross-Reactivity (Penicillin Allergy -> Amoxicillin)",
            "patient": loader.get_patient("PAT-101"),
            "rx": {"drug_name": "Amoxicillin", "dosage_mg": 500.0, "frequency": "Three times daily"},
            "expected_status": "CRITICAL_ERROR"
        },
        {
            "id": "TC-04",
            "name": "Fatal Vasodilatory Interaction (Nitrates + Sildenafil)",
            "patient": loader.get_patient("PAT-104"),
            "rx": {"drug_name": "Sildenafil", "dosage_mg": 50.0, "frequency": "PRN"},
            "expected_status": "CRITICAL_ERROR"
        },
        {
            "id": "TC-05",
            "name": "Pediatric Weight-Based Dosage Overdose",
            "patient": loader.get_patient("PAT-103"),
            "rx": {"drug_name": "Amoxicillin", "dosage_mg": 1200.0, "frequency": "Twice daily"},
            "expected_status": "CRITICAL_ERROR"
        },
        {
            "id": "TC-06",
            "name": "Geriatric Beers Criteria Warning (Diphenhydramine in Elderly)",
            "patient": loader.get_patient("PAT-101"),
            "rx": {"drug_name": "Diphenhydramine", "dosage_mg": 50.0, "frequency": "At bedtime"},
            "expected_status": "WARNING"
        },
        {
            "id": "TC-07",
            "name": "Duplicate NSAID Therapy (Ibuprofen + Naproxen)",
            "patient": {
                "age": 45,
                "weight_kg": 75,
                "allergies": [],
                "conditions": [],
                "current_medications": [{"drug_name": "Ibuprofen", "dosage_mg": 400}]
            },
            "rx": {"drug_name": "Naproxen", "dosage_mg": 500.0, "frequency": "Twice daily"},
            "expected_status": "WARNING"
        },
        {
            "id": "TC-08",
            "name": "Clinical Note NLP Free-Text Entity Extraction",
            "patient": loader.get_patient("PAT-103"),
            "rx": {"drug_name": "Amoxicillin", "dosage_mg": 250.0, "frequency": "Twice daily"},
            "notes": "Patient diagnosed with Acute Otitis Media. Prescribed Amoxicillin 250 mg twice daily oral for 7 days. Patient denies penicillin allergy.",
            "expected_status": "SAFE"
        }
    ]

    passed = 0
    failed = 0

    for tc in scenarios:
        res = run_full_safety_assessment(
            patient_data=tc["patient"],
            new_prescription=tc["rx"],
            clinical_notes=tc.get("notes", ""),
            loader=loader,
            nlp_parser=nlp_parser,
            ddi_checker=ddi_checker,
            rules_engine=rules_engine
        )

        status_match = res["status"] == tc["expected_status"]
        if status_match:
            passed += 1
            badge = "[PASS]"
        else:
            failed += 1
            badge = "[FAIL]"

        print(f"\n{badge} {tc['id']}: {tc['name']}")
        print(f"       Prescription: {tc['rx']['drug_name']} ({tc['rx']['dosage_mg']} mg)")
        print(f"       Evaluated Status: {res['status']} | Risk Score: {res['risk_score']}/100 | Alerts: {res['total_alerts']}")
        if res["alerts"]:
            for alert in res["alerts"]:
                print(f"       -> [{alert['severity']}] {alert['alert_type']}: {alert['clinical_impact']}")

    print("\n" + "=" * 80)
    print(f"Test Summary: Total={len(scenarios)} | Passed={passed} | Failed={failed}")
    print("=" * 80)
    return failed == 0


if __name__ == "__main__":
    success = run_test_suite()
    sys.exit(0 if success else 1)
