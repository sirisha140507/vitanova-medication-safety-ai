"""Data Loader and Preprocessing Utilities.

Lead: Abi (P4: Data Engineering & Validation)
Project: AI-Based Medication Error Detection and Intelligent Safety Monitoring System
"""

import json
from pathlib import Path
from typing import Any, Dict, List, Optional


class DataLoader:
    """Loads, cleans, and indexes clinical EHR data and drug interaction knowledge bases."""

    def __init__(self, data_dir: Optional[Path] = None):
        if data_dir is None:
            self.data_dir = Path(__file__).resolve().parent
        else:
            self.data_dir = Path(data_dir)

        self.ehr_path = self.data_dir / "mock_ehr.json"
        self.interaction_path = self.data_dir / "interaction_db.json"

        self._patients: Dict[str, Dict[str, Any]] = {}
        self._interactions: List[Dict[str, Any]] = []
        self._synonyms: Dict[str, str] = {}
        self._dosage_guidelines: Dict[str, Dict[str, Any]] = {}

        self.reload_all()

    def reload_all(self) -> None:
        """Reloads all JSON datasets from disk."""
        self._load_ehr()
        self._load_interactions()

    def _load_ehr(self) -> None:
        """Loads mock patient records."""
        if not self.ehr_path.exists():
            self._patients = {}
            return

        with open(self.ehr_path, "r", encoding="utf-8") as f:
            data = json.load(f)
            self._patients = {p["patient_id"]: p for p in data.get("patients", [])}

    def _load_interactions(self) -> None:
        """Loads interaction rules, brand synonyms, and dosage tables."""
        if not self.interaction_path.exists():
            self._interactions = []
            self._synonyms = {}
            self._dosage_guidelines = {}
            return

        with open(self.interaction_path, "r", encoding="utf-8") as f:
            data = json.load(f)
            self._interactions = data.get("interactions", [])
            self._synonyms = {k.lower(): v.lower() for k, v in data.get("drug_synonyms", {}).items()}
            self._dosage_guidelines = {
                k.lower(): v for k, v in data.get("dosage_guidelines", {}).items()
            }

    def get_all_patients(self) -> List[Dict[str, Any]]:
        """Returns list of all available patient records."""
        return list(self._patients.values())

    def get_patient(self, patient_id: str) -> Optional[Dict[str, Any]]:
        """Fetch patient record by ID."""
        return self._patients.get(patient_id.strip().upper()) or self._patients.get(patient_id.strip())

    def normalize_drug_name(self, drug_name: str) -> str:
        """Normalizes a drug string into a clean lowercase generic identifier."""
        if not drug_name:
            return ""
        cleaned = drug_name.strip().lower()
        # Strip common formulations or salts if present
        for suffix in [" hcl", " sodium", " potassium", " succinate", " tartrate", " maleate", " oral", " tablet", " capsule", " inhaler"]:
            if cleaned.endswith(suffix):
                cleaned = cleaned[:-len(suffix)].strip()
        # Look up synonym/brand name dictionary
        return self._synonyms.get(cleaned, cleaned)

    def search_interaction(self, drug_a: str, drug_b: str) -> Optional[Dict[str, Any]]:
        """Finds any known interaction between two drug names (order-independent)."""
        norm_a = self.normalize_drug_name(drug_a)
        norm_b = self.normalize_drug_name(drug_b)

        if not norm_a or not norm_b or norm_a == norm_b:
            return None

        for item in self._interactions:
            ia = item["drug_a"].lower()
            ib = item["drug_b"].lower()
            if (norm_a == ia and norm_b == ib) or (norm_a == ib and norm_b == ia):
                return item

        return None

    def get_dosage_guideline(self, drug_name: str) -> Optional[Dict[str, Any]]:
        """Retrieves dosage thresholds for a generic drug."""
        norm = self.normalize_drug_name(drug_name)
        return self._dosage_guidelines.get(norm)

    def get_known_drugs(self) -> List[str]:
        """Returns a sorted list of unique known generic drug names and synonyms."""
        drugs = set(self._dosage_guidelines.keys())
        for item in self._interactions:
            drugs.add(item["drug_a"].lower())
            drugs.add(item["drug_b"].lower())
        for syn, gen in self._synonyms.items():
            drugs.add(syn)
            drugs.add(gen)
        return sorted(list(drugs))


# Singleton instance for quick module access
default_loader = DataLoader()
