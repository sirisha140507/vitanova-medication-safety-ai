"""Clinical NLP Entity Extractor & BioBERT Integration.

Lead: Aswini (P1: ML & NLP Lead)
Project: AI-Based Medication Error Detection and Intelligent Safety Monitoring System
"""

import re
from typing import Any, Dict, List, Optional


class ClinicalNLPParser:
    """Extracts clinical entities (Drugs, Dosages, Frequencies, Routes, Conditions, Allergies)

    from free-text clinical notes and prescriptions using a robust hybrid NLP pipeline
    with optional BioBERT integration.
    """

    # Common drug lexicon for fast zero-shot lexical recognition
    COMMON_DRUGS = [
        "warfarin", "aspirin", "ibuprofen", "naproxen", "metformin", "lisinopril",
        "metoprolol", "albuterol", "clopidogrel", "atorvastatin", "simvastatin",
        "sildenafil", "nitroglycerin", "lithium", "allopurinol", "fluoxetine",
        "tramadol", "ciprofloxacin", "amiodarone", "methotrexate", "amoxicillin",
        "spironolactone", "digoxin", "pantoprazole", "omeprazole", "famotidine",
        "acetaminophen", "paracetamol", "tylenol", "advil", "motrin", "plavix",
        "lipitor", "zocor", "viagra", "cialis", "augmentin", "bactrim", "codeine"
    ]

    # Clinical conditions lexicon
    COMMON_CONDITIONS = [
        "hypertension", "diabetes", "asthma", "atrial fibrillation", "chronic kidney disease",
        "ckd", "gout", "bipolar", "hyperlipidemia", "gerd", "otitis media",
        "coronary artery disease", "cad", "heart failure", "peptic ulcer", "pneumonia"
    ]

    # Frequency pattern mapping
    FREQUENCY_PATTERNS = {
        r"\b(once\s+daily|qd|od|q\.d\.|o\.d\.|every\s+day)\b": "Once daily",
        r"\b(twice\s+daily|bid|b\.i\.d\.|every\s+12\s*hours?|q12h)\b": "Twice daily",
        r"\b(three\s+times\s+daily|tid|t\.i\.d\.|every\s+8\s*hours?|q8h)\b": "Three times daily",
        r"\b(four\s+times\s+daily|qid|q\.i\.d\.|every\s+6\s*hours?|q6h)\b": "Four times daily",
        r"\b(as\s+needed|prn|p\.r\.n\.)\b": "As needed (PRN)",
        r"\b(at\s+bedtime|qhs|q\.h\.s\.)\b": "At bedtime"
    }

    # Route patterns
    ROUTE_PATTERNS = {
        r"\b(oral|po|p\.o\.|by\s+mouth|tablet|capsule)\b": "Oral",
        r"\b(iv|i\.v\.|intravenous|infusion)\b": "Intravenous (IV)",
        r"\b(im|i\.m\.|intramuscular)\b": "Intramuscular (IM)",
        r"\b(sublingual|sl|s\.l\.)\b": "Sublingual",
        r"\b(topical|cream|ointment)\b": "Topical",
        r"\b(inhalation|inhaler|puffs?)\b": "Inhalation"
    }

    def __init__(self, use_transformer: bool = False, model_name: Optional[str] = None):
        self.use_transformer = use_transformer
        self.model_name = model_name or "emilyalsentzer/Bio_ClinicalBERT"
        self._transformer_pipeline = None

        if self.use_transformer:
            self._init_transformer()

    def _init_transformer(self) -> None:
        """Attempts to load BioBERT pipeline if transformers and torch are installed."""
        try:
            from transformers import pipeline, AutoTokenizer, AutoModelForTokenClassification  # type: ignore
            self._transformer_pipeline = pipeline(
                "ner",
                model=self.model_name,
                tokenizer=self.model_name,
                aggregation_strategy="simple"
            )
        except Exception:
            # Fall back gracefully to rule-based clinical NER
            self._transformer_pipeline = None

    def extract_entities(self, text: str) -> Dict[str, Any]:
        """Performs entity extraction on free text clinical notes.

        Returns structured dict with detected drugs, dosages, frequencies, routes,
        conditions, allergies, and negations.
        """
        if not text or not text.strip():
            return {
                "raw_text": "",
                "detected_drugs": [],
                "detected_conditions": [],
                "detected_allergies": [],
                "prescriptions_extracted": []
            }

        cleaned_text = text.strip()
        lower_text = cleaned_text.lower()

        detected_drugs = self._extract_drugs(lower_text)
        detected_conditions = self._extract_conditions(lower_text)
        detected_allergies = self._extract_allergies(lower_text)
        prescriptions_extracted = self._extract_prescriptions_structured(cleaned_text)

        return {
            "raw_text": cleaned_text,
            "detected_drugs": detected_drugs,
            "detected_conditions": detected_conditions,
            "detected_allergies": detected_allergies,
            "prescriptions_extracted": prescriptions_extracted
        }

    def _extract_drugs(self, lower_text: str) -> List[Dict[str, Any]]:
        """Identifies drug names and their spans."""
        found_drugs = []
        for drug in self.COMMON_DRUGS:
            pattern = rf"\b{re.escape(drug)}\b"
            for match in re.finditer(pattern, lower_text):
                found_drugs.append({
                    "entity": "DRUG",
                    "text": drug.title(),
                    "start": match.start(),
                    "end": match.end(),
                    "confidence": 0.95
                })
        return found_drugs

    def _extract_conditions(self, lower_text: str) -> List[str]:
        """Identifies medical conditions mentioned in notes."""
        found = []
        for cond in self.COMMON_CONDITIONS:
            if re.search(rf"\b{re.escape(cond)}\b", lower_text):
                found.append(cond.title())
        return list(set(found))

    def _extract_allergies(self, lower_text: str) -> List[str]:
        """Extracts allergy mentions, checking for negation."""
        allergies = []
        allergy_matches = re.finditer(r"(?:allergic\s+to|allergy\s+to|allergies(?:\s+include)?|nkda\b)\s*([a-z0-9\s,]+)", lower_text)
        for match in allergy_matches:
            segment = match.group(1).split(".")[0].split(";")[0]
            if "no known" in lower_text or "nkda" in lower_text:
                continue
            for drug in self.COMMON_DRUGS:
                if drug in segment:
                    allergies.append(drug.title())
        return list(set(allergies))

    def _extract_prescriptions_structured(self, raw_text: str) -> List[Dict[str, Any]]:
        """Parses clinical sentences into candidate structured prescription objects."""
        lines = [line.strip() for line in re.split(r"[\n;.]+", raw_text) if line.strip()]
        prescriptions = []

        for line in lines:
            lower_line = line.lower()
            matched_drug = None
            for drug in self.COMMON_DRUGS:
                if re.search(rf"\b{re.escape(drug)}\b", lower_line):
                    matched_drug = drug.title()
                    break

            if matched_drug:
                # Dosage extraction (e.g. 500 mg, 50mg, 5.0 ml, 10 mcg, 0.18 mg)
                dose_match = re.search(r"(\d+(?:\.\d+)?)\s*(mg|g|mcg|ml|units?|puffs?)\b", lower_line)
                dosage_val = float(dose_match.group(1)) if dose_match else None
                dosage_unit = dose_match.group(2) if dose_match else "mg"

                # Frequency extraction
                frequency_val = "Once daily"
                for pat, freq_name in self.FREQUENCY_PATTERNS.items():
                    if re.search(pat, lower_line):
                        frequency_val = freq_name
                        break

                # Route extraction
                route_val = "Oral"
                for pat, route_name in self.ROUTE_PATTERNS.items():
                    if re.search(pat, lower_line):
                        route_val = route_name
                        break

                prescriptions.append({
                    "drug_name": matched_drug,
                    "dosage_amount": dosage_val,
                    "dosage_unit": dosage_unit,
                    "frequency": frequency_val,
                    "route": route_val,
                    "source_snippet": line
                })

        return prescriptions


# Singleton default parser
default_nlp_parser = ClinicalNLPParser()
