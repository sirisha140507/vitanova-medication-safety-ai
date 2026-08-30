"""Clinical Rules Engine & Contraindication Checker.

Lead: Aswini (P1: ML & NLP Lead)
Project: AI-Based Medication Error Detection and Intelligent Safety Monitoring System
"""

from typing import Any, Dict, List, Optional
import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parent.parent))
from data_pipeline_p4.data_loader import DataLoader, default_loader


class ClinicalRulesEngine:
    """Evaluates drug allergy cross-reactivity, organ/disease contraindications,

    and geriatric Beers criteria rules.
    """

    # Allergy cross-reactivity mapping
    ALLERGY_CROSS_REACTIONS = {
        "penicillin": ["amoxicillin", "ampicillin", "augmentin", "piperacillin", "penicillin"],
        "sulfa": ["sulfamethoxazole", "bactrim", "septra", "sulfadiazine", "sulfasalazine"],
        "aspirin": ["aspirin", "ibuprofen", "naproxen", "ketorolac", "meloxicam", "diclofenac"],
        "nsaids": ["aspirin", "ibuprofen", "naproxen", "ketorolac", "meloxicam", "diclofenac"],
        "codeine": ["codeine", "morphine", "oxycodone", "hydrocodone", "tramadol"],
        "ace inhibitors": ["lisinopril", "enalapril", "ramipril", "captopril", "benazepril"]
    }

    def __init__(self, data_loader: Optional[DataLoader] = None):
        self.loader = data_loader or default_loader

    def check_allergies(
        self,
        new_drug: str,
        patient_allergies: List[str]
    ) -> List[Dict[str, Any]]:
        """Flags direct drug allergies and immunological cross-reactivities."""
        alerts = []
        norm_drug = self.loader.normalize_drug_name(new_drug)

        for allergy in patient_allergies:
            norm_allergy = allergy.strip().lower()
            if not norm_allergy:
                continue

            # Direct match
            if norm_allergy == norm_drug:
                alerts.append({
                    "alert_type": "ALLERGY_CONTRAINDICATION",
                    "severity": "CRITICAL_ERROR",
                    "risk_score": 99,
                    "drugs_involved": [new_drug],
                    "mechanism": f"Patient has documented direct allergy to '{allergy}'.",
                    "clinical_impact": "Immediate danger of anaphylaxis, severe bronchospasm, or angioedema.",
                    "recommendation": f"Absolute Contraindication. Avoid {new_drug}. Choose alternative class with no cross-reactivity."
                })
                continue

            # Cross-reactivity lookup
            for allergy_group, members in self.ALLERGY_CROSS_REACTIONS.items():
                if allergy_group in norm_allergy:
                    if norm_drug in members:
                        alerts.append({
                            "alert_type": "ALLERGY_CROSS_REACTIVITY",
                            "severity": "CRITICAL_ERROR",
                            "risk_score": 95,
                            "drugs_involved": [new_drug],
                            "mechanism": f"Documented allergy to '{allergy}' creates high cross-reactivity with '{new_drug}'.",
                            "clinical_impact": "Severe allergic reaction, urticaria, bronchospasm, or hypersensitivity syndrome.",
                            "recommendation": f"Avoid {new_drug} due to shared epitope cross-reactivity with {allergy} class."
                        })

        return alerts

    def check_disease_contraindications(
        self,
        new_drug: str,
        conditions: List[str],
        creatinine_clearance: Optional[float] = None,
        is_pregnant: bool = False
    ) -> List[Dict[str, Any]]:
        """Evaluates disease-drug interactions and physiological contraindications."""
        alerts = []
        norm_drug = self.loader.normalize_drug_name(new_drug)
        lower_conditions = [c.lower() for c in conditions]

        # Asthma / COPD vs Beta-Blockers & NSAIDs
        has_asthma = any("asthma" in c or "copd" in c or "airway" in c for c in lower_conditions)
        if has_asthma:
            if norm_drug in ["metoprolol", "propranolol", "atenolol", "carvedilol"]:
                alerts.append({
                    "alert_type": "DISEASE_CONTRAINDICATION",
                    "severity": "WARNING",
                    "risk_score": 75,
                    "drugs_involved": [new_drug],
                    "mechanism": "Beta-antagonist blockade of airway Beta-2 adrenergic receptors.",
                    "clinical_impact": "Induction of severe acute bronchospasm and blunting of rescue inhaler efficacy.",
                    "recommendation": "Use cardioselective agents cautiously or select alternate antihypertensive (e.g. CCB or ARB)."
                })

        # Chronic Kidney Disease / Renal Impairment
        has_ckd = any("kidney" in c or "renal" in c or "ckd" in c for c in lower_conditions)
        if (creatinine_clearance is not None and creatinine_clearance < 45) or has_ckd:
            if norm_drug in ["ibuprofen", "naproxen", "ketorolac", "diclofenac"]:
                alerts.append({
                    "alert_type": "ORGAN_IMPAIRMENT_CONTRAINDICATION",
                    "severity": "CRITICAL_ERROR",
                    "risk_score": 90,
                    "drugs_involved": [new_drug],
                    "mechanism": "Inhibition of renal vasodilatory prostaglandins reducing glomerular filtration.",
                    "clinical_impact": "Acute kidney injury on chronic renal failure and hyperkalemia.",
                    "recommendation": "Avoid systemic NSAIDs in renal impairment. Use topical agents or Acetaminophen."
                })
            if norm_drug == "metformin" and (creatinine_clearance is not None and creatinine_clearance < 30):
                alerts.append({
                    "alert_type": "ORGAN_IMPAIRMENT_CONTRAINDICATION",
                    "severity": "CRITICAL_ERROR",
                    "risk_score": 92,
                    "drugs_involved": [new_drug],
                    "mechanism": "Decreased renal elimination of metformin in severe renal impairment.",
                    "clinical_impact": "High risk of life-threatening Metformin-associated Lactic Acidosis (MALA).",
                    "recommendation": "Discontinue Metformin when eGFR/CrCl falls below 30 mL/min."
                })

        # Pregnancy Contraindications
        if is_pregnant:
            if norm_drug in ["lisinopril", "enalapril", "losartan", "valsartan"]:
                alerts.append({
                    "alert_type": "PREGNANCY_CONTRAINDICATION",
                    "severity": "CRITICAL_ERROR",
                    "risk_score": 99,
                    "drugs_involved": [new_drug],
                    "mechanism": "RAAS inhibition interferes with fetal renal development and cranial ossification.",
                    "clinical_impact": "Fetal toxicity, oligohydramnios, neonatal renal failure, and congenital malformations (FDA Category D/X).",
                    "recommendation": "Absolute Contraindication in pregnancy. Switch to Labetalol, Methyldopa, or Nifedipine."
                })
            if norm_drug in ["atorvastatin", "simvastatin", "rosuvastatin"]:
                alerts.append({
                    "alert_type": "PREGNANCY_CONTRAINDICATION",
                    "severity": "CRITICAL_ERROR",
                    "risk_score": 96,
                    "drugs_involved": [new_drug],
                    "mechanism": "Cholesterol biosynthesis is essential for fetal organogenesis.",
                    "clinical_impact": "Risk of fetal anomalies.",
                    "recommendation": "Discontinue statin therapy for the duration of pregnancy."
                })

        return alerts

    def check_geriatric_rules(
        self,
        new_drug: str,
        age: Optional[int]
    ) -> List[Dict[str, Any]]:
        """Applies American Geriatrics Society Beers Criteria for elderly patients (Age >= 65)."""
        alerts = []
        if age is None or age < 65:
            return alerts

        norm_drug = self.loader.normalize_drug_name(new_drug)

        if norm_drug in ["diphenhydramine", "hydroxyzine", "promethazine"]:
            alerts.append({
                "alert_type": "BEERS_CRITERIA_WARNING",
                "severity": "WARNING",
                "risk_score": 65,
                "drugs_involved": [new_drug],
                "mechanism": "Potent anticholinergic properties in elderly physiology.",
                "clinical_impact": "High risk of confusion, acute delirium, sedation, urinary retention, and falls.",
                "recommendation": "Avoid in adults >=65. Consider non-sedating second-generation antihistamines (e.g. Cetirizine, Loratadine)."
            })

        if norm_drug in ["diazepam", "lorazepam", "alprazolam", "clonazepam"]:
            alerts.append({
                "alert_type": "BEERS_CRITERIA_WARNING",
                "severity": "WARNING",
                "risk_score": 70,
                "drugs_involved": [new_drug],
                "mechanism": "Increased sensitivity and reduced hepatic metabolism of benzodiazepines in elderly.",
                "clinical_impact": "Severe ataxia, cognitive decline, motor vehicle accidents, and hip fractures.",
                "recommendation": "Avoid benzodiazepines for insomnia or agitation in elderly patients."
            })

        return alerts


# Singleton default rules engine
default_rules_engine = ClinicalRulesEngine()
