"""Drug-Drug Interaction (DDI) & Dosage Anomaly Detection Engine.

Lead: Aswini (P1: ML & NLP Lead)
Project: AI-Based Medication Error Detection and Intelligent Safety Monitoring System
"""

from typing import Any, Dict, List, Optional
import sys
from pathlib import Path

# Support running both as imported package or standalone
sys.path.append(str(Path(__file__).resolve().parent.parent))
from data_pipeline_p4.data_loader import DataLoader, default_loader


class DDIChecker:
    """Evaluates drug combinations for severe pharmacokinetic and pharmacodynamic

    interactions, duplicate pharmacological therapy, and patient dosage anomalies.
    """

    def __init__(self, data_loader: Optional[DataLoader] = None):
        self.loader = data_loader or default_loader

    def check_interactions(
        self,
        new_drug: str,
        current_medications: List[str]
    ) -> List[Dict[str, Any]]:
        """Checks for pairwise interactions between the new prescription drug and all

        current active medications.
        """
        alerts = []
        norm_new = self.loader.normalize_drug_name(new_drug)

        for med in current_medications:
            norm_curr = self.loader.normalize_drug_name(med)
            if not norm_curr:
                continue

            interaction = self.loader.search_interaction(norm_new, norm_curr)
            if interaction:
                alerts.append({
                    "alert_type": "DRUG_DRUG_INTERACTION",
                    "severity": interaction.get("severity", "WARNING"),
                    "risk_score": interaction.get("risk_score", 70),
                    "drugs_involved": [new_drug, med],
                    "mechanism": interaction.get("mechanism", ""),
                    "clinical_impact": interaction.get("clinical_impact", ""),
                    "recommendation": interaction.get("recommendation", "")
                })

        return alerts

    def check_duplicate_therapy(
        self,
        new_drug: str,
        current_medications: List[str]
    ) -> List[Dict[str, Any]]:
        """Flags duplicate pharmacological class therapy (e.g. multiple NSAIDs or multiple ACE inhibitors)."""
        alerts = []
        norm_new = self.loader.normalize_drug_name(new_drug)

        # Drug classes mapping
        drug_classes = {
            "nsaids": ["ibuprofen", "naproxen", "aspirin", "celecoxib", "diclofenac", "meloxicam", "ketorolac"],
            "statins": ["atorvastatin", "simvastatin", "rosuvastatin", "pravastatin"],
            "ace_inhibitors": ["lisinopril", "enalapril", "ramipril", "captopril"],
            "beta_blockers": ["metoprolol", "atenolol", "carvedilol", "propranolol"],
            "ppis": ["omeprazole", "pantoprazole", "esomeprazole", "lansoprazole"]
        }

        for class_name, class_drugs in drug_classes.items():
            if norm_new in class_drugs:
                for med in current_medications:
                    norm_curr = self.loader.normalize_drug_name(med)
                    if norm_curr in class_drugs and norm_new != norm_curr:
                        alerts.append({
                            "alert_type": "DUPLICATE_THERAPY",
                            "severity": "WARNING",
                            "risk_score": 60,
                            "drugs_involved": [new_drug, med],
                            "mechanism": f"Simultaneous prescription of two {class_name.upper()} agents.",
                            "clinical_impact": f"Additive toxicity without proportional therapeutic efficacy gain.",
                            "recommendation": f"Consolidate {class_name.upper()} therapy to a single optimal agent."
                        })

        return alerts

    def check_dosage(
        self,
        drug_name: str,
        dosage_mg: Optional[float],
        frequency: str,
        patient_age: Optional[int] = None,
        patient_weight_kg: Optional[float] = None
    ) -> List[Dict[str, Any]]:
        """Evaluates single-dose and daily cumulative dosage thresholds against

        patient age, weight (pediatric mg/kg), and standard pharmacopeial guidelines.
        """
        alerts = []
        if dosage_mg is None or dosage_mg <= 0:
            return alerts

        norm_drug = self.loader.normalize_drug_name(drug_name)
        guideline = self.loader.get_dosage_guideline(norm_drug)
        if not guideline:
            return alerts

        # Estimate daily frequency multiplier
        freq_lower = frequency.lower() if frequency else ""
        multiplier = 1.0
        if "twice" in freq_lower or "bid" in freq_lower or "q12h" in freq_lower:
            multiplier = 2.0
        elif "three" in freq_lower or "tid" in freq_lower or "q8h" in freq_lower:
            multiplier = 3.0
        elif "four" in freq_lower or "qid" in freq_lower or "q6h" in freq_lower:
            multiplier = 4.0

        daily_total = dosage_mg * multiplier

        # Pediatric Check (<18 years)
        if patient_age is not None and patient_age < 18:
            ped_mg_kg = guideline.get("pediatric_mg_per_kg", 0)
            ped_max_single = guideline.get("pediatric_max_single_mg", 0)

            if ped_mg_kg > 0 and patient_weight_kg and patient_weight_kg > 0:
                recommended_single = ped_mg_kg * patient_weight_kg
                if ped_max_single > 0 and recommended_single > ped_max_single:
                    recommended_single = ped_max_single

                if dosage_mg > recommended_single * 1.25:  # >25% above recommended
                    alerts.append({
                        "alert_type": "PEDIATRIC_DOSAGE_ANOMALY",
                        "severity": "CRITICAL_ERROR",
                        "risk_score": 90,
                        "drugs_involved": [drug_name],
                        "mechanism": f"Prescribed dose ({dosage_mg} mg) exceeds pediatric weight-based recommended limit.",
                        "clinical_impact": f"Elevated risk of acute pediatric drug toxicity. Target: ~{recommended_single:.1f} mg ({ped_mg_kg} mg/kg for {patient_weight_kg} kg).",
                        "recommendation": f"Adjust single dose to {recommended_single:.1f} mg (weight-based: {ped_mg_kg} mg/kg)."
                    })
        else:
            # Adult Max Single Dose Check
            max_single = guideline.get("max_single_dose_mg")
            if max_single and dosage_mg > max_single:
                alerts.append({
                    "alert_type": "MAX_SINGLE_DOSE_EXCEEDED",
                    "severity": "CRITICAL_ERROR",
                    "risk_score": 85,
                    "drugs_involved": [drug_name],
                    "mechanism": f"Single dose ({dosage_mg} mg) exceeds maximum recommended single dose ({max_single} mg).",
                    "clinical_impact": "Substantially increased risk of acute toxic serum peak concentration.",
                    "recommendation": f"Reduce single dose to at or below {max_single} mg."
                })

            # Adult Max Daily Total Check
            max_daily = guideline.get("max_daily_dose_mg")
            if max_daily and daily_total > max_daily:
                alerts.append({
                    "alert_type": "MAX_DAILY_DOSE_EXCEEDED",
                    "severity": "CRITICAL_ERROR",
                    "risk_score": 88,
                    "drugs_involved": [drug_name],
                    "mechanism": f"Calculated cumulative daily dose ({daily_total} mg/day) exceeds safety ceiling ({max_daily} mg/day).",
                    "clinical_impact": "Cumulative organ toxicity and metabolic saturation.",
                    "recommendation": f"Cap total daily intake at {max_daily} mg/day by adjusting dose or dosing interval."
                })

        return alerts


# Singleton default checker
default_ddi_checker = DDIChecker()
