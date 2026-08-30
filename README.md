# VitaNova: AI-Based Medication Error Detection and Intelligent Safety Monitoring System

[![FastAPI](https://img.shields.io/badge/FastAPI-0.110.0-009688.svg?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![Python](https://img.shields.io/badge/Python-3.9%20%7C%203.10%20%7C%203.11%20%7C%203.12-blue.svg)](https://python.org)
[![UI](https://img.shields.io/badge/UI-Clinical%20Glassmorphism-00e5ff.svg)](http://localhost:8000)
[![Team](https://img.shields.io/badge/Team-VitaNova%20(AIA%20Project)-purple.svg)](#team-members--role-breakdown)

An intelligent clinical decision support system (CDSS) built to eliminate preventable medication errors, flag high-risk drug-drug interactions (DDIs), detect patient allergy cross-reactivities, prevent dosage anomalies (pediatric mg/kg and geriatric Beers criteria), and extract clinical entities from free-text physician notes.

---

## 👥 Team Members & Role Breakdown

| Role Code | Team Member | Specialization & Responsibility | Primary Directory |
| :--- | :--- | :--- | :--- |
| **P1** | **Aswini** | **ML & NLP Lead** — BioBERT/Clinical NLP entity parser, DDI checking logic, and rule-based contraindication engines. | [`ml_pipeline_p1/`](./ml_pipeline_p1/) |
| **P2** | **Sirisha** | **Frontend Engineering & UI** — Clinician prescribing dashboard, glassmorphism UI, interactive risk gauge, and alert visualizer. | [`frontend_p2/`](./frontend_p2/) |
| **P3** | **Kamalini** | **Backend & API Lead** — FastAPI gateway, Pydantic schemas, routing, SQLite persistence, and clinician audit trails. | [`backend_p3/`](./backend_p3/) |
| **P4** | **Abi** | **Data Engineering & Validation** — Mock EHR datasets, DrugBank/RxNorm interaction matrices, synonym normalizer, and edge-case test suite. | [`data_pipeline_p4/`](./data_pipeline_p4/) |

---

## 🏛️ Monorepo Architecture

```
vitanova-master/
├── .vscode/
│   └── settings.json               # Monorepo Python workspace settings
├── ml_pipeline_p1/                  # [P1: Aswini - ML & NLP Lead]
│   ├── __init__.py
│   ├── nlp_parser.py               # BioBERT/Clinical entity extractor for clinical notes
│   ├── ddi_checker.py              # Drug-Drug Interaction & dosage anomaly detection
│   ├── rules_engine.py             # Allergy cross-reactivity, organ function & Beers criteria
│   └── models/
│       └── .gitkeep                # Placeholder for pre-trained weights & embeddings
├── frontend_p2/                     # [P2: Sirisha - Frontend Engineering & UI]
│   ├── index.html                  # Clinician prescribing workspace & interactive dashboard
│   ├── style.css                   # Dark clinical glassmorphism styling & animations
│   └── app.js                      # API caller, state management, alert renderers & override modal
├── backend_p3/                      # [P3: Kamalini - Backend & API Lead]
│   ├── __init__.py
│   ├── main.py                     # FastAPI entrypoint, CORS, static mounting, health check
│   ├── schemas.py                  # Pydantic schemas (PrescriptionRequest, SafetyAlert, etc.)
│   ├── database.py                 # SQLite audit trail & clinician override persistence
│   └── routes/
│       ├── __init__.py
│       ├── analyze.py              # /api/v1/check-prescription, /patients, /drugs
│       └── audit.py                # /api/v1/audit/logs, /api/v1/audit/override
├── data_pipeline_p4/                # [P4: Abi - Data Engineering & Validation]
│   ├── __init__.py
│   ├── data_loader.py              # DrugBank/RxNorm loader, brand synonym normalizer & limits
│   ├── mock_ehr.json               # 5 realistic patient EHR profiles (Geriatric, Pediatric, CAD, etc.)
│   ├── interaction_db.json         # High-risk DDI matrix, mechanisms, and clinical recommendations
│   └── test_scenarios.py           # Automated edge-case validation test suite (8 clinical scenarios)
├── .env.example                    # Environment configuration template
├── .gitignore                      # Python, SQLite, OS, and venv ignores
├── requirements.txt                # Unified Python dependencies
├── run_project.bat                 # 1-Click Windows batch runner script
├── run_project.ps1                 # PowerShell development runner script
├── vercel.json                     # Cloud deployment configuration
└── README.md                       # Complete project documentation
```

---

## ⚡ Quick Start & Running the Project

### Option A: 1-Click Startup (Windows)
Double-click [`run_project.bat`](./run_project.bat) or run in terminal:
```cmd
run_project.bat
```
*This automatically initializes the virtual environment, installs dependencies, verifies the clinical test suite, and opens the dashboard in your default browser at `http://localhost:8000`.*

### Option B: PowerShell
```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\run_project.ps1
```

### Option C: Manual Setup
```bash
# 1. Create and activate virtual environment
python -m venv .venv
# On Windows:
.venv\Scripts\activate
# On Linux/macOS:
source .venv/bin/activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. Run validation tests
python data_pipeline_p4/test_scenarios.py

# 4. Start FastAPI server
uvicorn backend_p3.main:app --host 0.0.0.0 --port 8000 --reload
```

Then visit:
- **Clinician Dashboard**: [http://localhost:8000](http://localhost:8000)
- **Interactive Swagger Docs**: [http://localhost:8000/docs](http://localhost:8000/docs)
- **Alternative ReDoc**: [http://localhost:8000/redoc](http://localhost:8000/redoc)

---

## 🧪 Clinical Verification Suite (8 Test Scenarios)

Run the test suite directly at any time:
```bash
python data_pipeline_p4/test_scenarios.py
```

| ID | Clinical Scenario | Evaluated Risk | Expected Status |
| :--- | :--- | :--- | :--- |
| **TC-01** | Safe Prescription (Acetaminophen 500mg) | Conforms to guidelines | `SAFE` (10%) |
| **TC-02** | Warfarin + Aspirin (Major Hemorrhage Risk) | Synergistic hemostatic impairment | `CRITICAL_ERROR` (95%) |
| **TC-03** | Penicillin Allergy $\rightarrow$ Amoxicillin Cross-Reactivity | Shared beta-lactam epitope | `CRITICAL_ERROR` (95%) |
| **TC-04** | Nitroglycerin + Sildenafil (Fatal Hypotension) | Potentiated NO-cGMP vasodilation | `CRITICAL_ERROR` (98%) |
| **TC-05** | Pediatric Dosage Overdose (Amoxicillin 1200mg in 24kg child) | Exceeds 25 mg/kg weight limit | `CRITICAL_ERROR` (90%) |
| **TC-06** | Beers Criteria (Diphenhydramine in 74M patient) | Anticholinergic fall & delirium risk | `WARNING` (65%) |
| **TC-07** | Duplicate NSAID Therapy (Ibuprofen + Naproxen) | Double COX-inhibition nephrotoxicity | `WARNING` (60%) |
| **TC-08** | Clinical Free-Text Note NLP Entity Extraction | Extracts Drug, Dose, Freq, Condition | `SAFE` (10%) |

---

## 🔌 API Reference & Endpoints

### 1. `POST /api/v1/check-prescription`
Evaluates a prescription order against patient parameters.
```json
{
  "patient_id": "PAT-101",
  "age": 74,
  "weight_kg": 68.5,
  "creatinine_clearance_ml_min": 42.0,
  "is_pregnant": false,
  "allergies": ["Penicillin"],
  "conditions": ["Atrial Fibrillation"],
  "current_medications": ["Warfarin"],
  "new_prescription": {
    "drug_name": "Aspirin",
    "dosage_mg": 325.0,
    "frequency": "Once daily",
    "route": "Oral"
  },
  "clinical_notes": "Mild tension headache."
}
```

**Response (`200 OK`)**:
```json
{
  "check_id": "chk_20260829_abc123",
  "status": "CRITICAL_ERROR",
  "risk_score": 95,
  "total_alerts": 1,
  "alerts": [
    {
      "alert_type": "DRUG_DRUG_INTERACTION",
      "severity": "CRITICAL_ERROR",
      "risk_score": 95,
      "drugs_involved": ["Aspirin", "Warfarin"],
      "mechanism": "Synergistic antiplatelet and anticoagulant effect causing significant hemostatic impairment.",
      "clinical_impact": "Severe risk of major internal hemorrhage, gastrointestinal bleeding, and hemorrhagic stroke.",
      "recommendation": "Avoid concurrent use unless strictly indicated. Consider Acetaminophen."
    }
  ],
  "recommendations": [
    "Avoid concurrent use unless strictly indicated. Consider Acetaminophen."
  ],
  "timestamp": "2026-08-29T09:30:00Z"
}
```

### 2. `GET /api/v1/patients`
Returns list of all pre-seeded mock EHR patient records.

### 3. `GET /api/v1/patient/{patient_id}`
Returns clinical history for a specific patient (e.g. `PAT-101`, `PAT-102`, `PAT-103`, `PAT-104`, `PAT-105`).

### 4. `POST /api/v1/audit/override`
Logs an authenticated clinician override with mandatory clinical justification:
```json
{
  "check_id": "chk_20260829_abc123",
  "clinician_id": "DR-4091",
  "reason": "ICU monitoring with telemetry active; co-prescribed PPI gastroprotection."
}
```

### 5. `GET /api/v1/audit/logs`
Returns the persistent tamper-evident audit history of all checks and physician overrides.

### 6. `GET /api/v1/health`
System readiness check across all 4 project modules.

---

## 🔒 Clinical Safety Features

1. **Brand-to-Generic Synonym Normalization**: Automatically maps brand names (e.g., *Coumadin* $\rightarrow$ *Warfarin*, *Plavix* $\rightarrow$ *Clopidogrel*, *Viagra* $\rightarrow$ *Sildenafil*, *Advil* $\rightarrow$ *Ibuprofen*, *Augmentin* $\rightarrow$ *Amoxicillin*).
2. **Pediatric Weight-Based Safety Engine**: Enforces exact pediatric $\text{mg}/\text{kg}$ limits for patients under 18 years of age.
3. **Beers Criteria Elderly Protection**: Automatically flags high-risk anticholinergics and sedatives in patients $\ge 65$ years old.
4. **Allergy Cross-Reactivity Engine**: Detects immunological cross-reactions (e.g., Penicillin allergy contraindicating Amoxicillin/Ampicillin).
5. **Renal Clearance Vigilance**: Monitors Creatinine Clearance ($\text{CrCl} < 45\,\text{mL/min}$) against nephrotoxic NSAIDs and Metformin.
6. **Regulatory Compliance & Auditing**: Every assessment is recorded with a unique check ID and physician override logging.
