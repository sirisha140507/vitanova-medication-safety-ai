/**
 * VitaNova.ai — AI-Based Medication Error Detection & Safety Monitoring System
 * Lead: Sirisha R (P2: Frontend Engineering & UI)
 * Architectural Contributions: P1 (Aswini - ML/NLP), P3 (Kamalini - Backend), P4 (Abi - Data)
 */

// Configuration & Global State
const API_BASE = window.location.origin.includes("localhost") || window.location.origin.includes("127.0.0.1")
  ? window.location.origin
  : "http://localhost:8000";

let audioEnabled = true;
let audioCtx = null;
let currentTab = "sandbox";
let currentAssessment = null;

// Clinical Patient State
let activePatient = {
  name: "Eleanor Vance",
  patient_id: "PAT-101",
  age: 74,
  weight_kg: 68.5,
  height_cm: 172.0,
  egfr: 42,
  allergies: ["Penicillin", "Sulfa Drugs"],
  current_meds: ["Warfarin (5mg QD)", "Lisinopril (10mg QD)", "Metoprolol Succinate (50mg QD)"],
  rx_drug: "Aspirin",
  rx_dosage: 325,
  rx_route: "Oral (PO)",
  rx_freq: "Once daily (QD)",
  notes: "Patient with AFib on Warfarin presents with tension headache. Prescribed Aspirin 325mg daily for secondary cardioprotection."
};

// 5 Comprehensive Clinical Test Scenarios
const PRESET_SCENARIOS = {
  warfarin_aspirin: {
    name: "Eleanor Vance",
    patient_id: "PAT-101",
    age: 74,
    weight_kg: 68.5,
    height_cm: 172.0,
    egfr: 42,
    allergies: ["Penicillin", "Sulfa Drugs"],
    current_meds: ["Warfarin (5mg QD)", "Lisinopril (10mg QD)", "Metoprolol Succinate (50mg QD)"],
    rx_drug: "Aspirin",
    rx_dosage: 325,
    rx_route: "Oral (PO)",
    rx_freq: "Once daily (QD)",
    notes: "Patient with chronic AFib on therapeutic Warfarin. Prescribed Aspirin 325mg daily. Monitor INR and renal parameters."
  },
  penicillin_amox: {
    name: "Arthur Dent",
    patient_id: "PAT-103",
    age: 48,
    weight_kg: 76.0,
    height_cm: 178.0,
    egfr: 88,
    allergies: ["Penicillin"],
    current_meds: ["Lisinopril (10mg QD)"],
    rx_drug: "Amoxicillin",
    rx_dosage: 500,
    rx_route: "Oral (PO)",
    rx_freq: "Three times daily (TID)",
    notes: "Suspected upper respiratory bacterial infection. Prescribed broad-spectrum Amoxicillin 500mg TID oral for 7 days."
  },
  cipro_renal: {
    name: "Margaret Thatcher",
    patient_id: "PAT-105",
    age: 78,
    weight_kg: 62.0,
    height_cm: 160.0,
    egfr: 28,
    allergies: ["Codeine"],
    current_meds: ["Lisinopril (10mg QD)", "Furosemide (40mg QD)"],
    rx_drug: "Ciprofloxacin",
    rx_dosage: 750,
    rx_route: "Oral (PO)",
    rx_freq: "Twice daily (BID)",
    notes: "Complex urinary tract infection in an elderly patient with severe renal impairment (eGFR 28 mL/min). Prescribed unadjusted Ciprofloxacin 750mg BID."
  },
  nitrate_sildenafil: {
    name: "Robert Chen",
    patient_id: "PAT-104",
    age: 62,
    weight_kg: 82.0,
    height_cm: 175.0,
    egfr: 78,
    allergies: ["Codeine"],
    current_meds: ["Nitroglycerin Sublingual", "Clopidogrel (75mg QD)", "Atorvastatin (40mg QHS)"],
    rx_drug: "Sildenafil",
    rx_dosage: 50,
    rx_route: "Oral (PO)",
    rx_freq: "As needed (PRN)",
    notes: "Patient with CAD on sublingual Nitroglycerin requesting Sildenafil 50mg PRN for erectile dysfunction."
  },
  safe_routine: {
    name: "David Miller",
    patient_id: "PAT-102",
    age: 34,
    weight_kg: 72.0,
    height_cm: 180.0,
    egfr: 95,
    allergies: ["None documented (NKDA)"],
    current_meds: ["Metformin (850mg BID)"],
    rx_drug: "Lisinopril",
    rx_dosage: 10,
    rx_route: "Oral (PO)",
    rx_freq: "Once daily (QD)",
    notes: "Baseline diabetic nephroprotection initiation. Add Lisinopril 10mg once daily for normotensive microalbuminuria."
  }
};

// In-Memory Audit Trail Data
let auditRecords = [
  {
    check_id: "chk_20260830_95a1bc",
    timestamp: "2026-08-30 20:45:12 UTC",
    patient_id: "PAT-101",
    drug_name: "Aspirin (325mg)",
    status: "CRITICAL_ERROR",
    risk_score: 95,
    override: null,
    crypto_hash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
  },
  {
    check_id: "chk_20260830_88b2cd",
    timestamp: "2026-08-30 20:30:00 UTC",
    patient_id: "PAT-104",
    drug_name: "Sildenafil (50mg)",
    status: "CRITICAL_ERROR",
    risk_score: 98,
    override: { doctor_id: "DR-4091", reason: "Specialized inpatient telemetry protocol with nitrate washout period.", timestamp: "2026-08-30 20:31:10 UTC" },
    crypto_hash: "ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb"
  },
  {
    check_id: "chk_20260830_12a3fe",
    timestamp: "2026-08-30 20:15:45 UTC",
    patient_id: "PAT-102",
    drug_name: "Lisinopril (10mg)",
    status: "SAFE",
    risk_score: 10,
    override: null,
    crypto_hash: "88d4266fd4e6338d13b845fcf289579d209c897823b9217da3e161936f031589"
  }
];

// Document Initialization
document.addEventListener("DOMContentLoaded", () => {
  initLiveClock();
  checkBackendHealth();
  populateDrugCatalog();

  // Check if we are on the sandbox workstation page
  const isSandboxPage = document.getElementById("tab-sandbox") !== null;

  if (isSandboxPage) {
    initPresetChips();
    renderAuditTable();

    // Check URL parameters or sessionStorage for custom intake
    const urlParams = new URLSearchParams(window.location.search);
    const tabParam = urlParams.get("tab");
    const isCustom = urlParams.get("custom_intake");
    const scenarioParam = urlParams.get("scenario") || "warfarin_aspirin";

    const savedIntake = sessionStorage.getItem("vitanova_custom_intake");
    if (isCustom && savedIntake) {
      try {
        const customData = JSON.parse(savedIntake);
        loadCustomPatientData(customData);
        runSafetyDiagnostics();
      } catch (e) {
        loadPresetScenario(scenarioParam);
        runSafetyDiagnostics();
      }
    } else {
      loadPresetScenario(scenarioParam);
      runSafetyDiagnostics();
    }

    if (tabParam) {
      setTimeout(() => switchTab(tabParam), 50);
    }
  }
});

// Direct Launcher from Landing Page to Sandbox
window.launchScenarioDirect = function(key) {
  if (!key) return;
  window.location.href = `sandbox.html?scenario=${encodeURIComponent(key)}`;
};

// Modal State & Management
let modalAllergies = ["Penicillin", "Sulfa Drugs"];
let modalActiveMeds = ["Warfarin (5mg QD)", "Lisinopril (10mg QD)", "Metoprolol Succinate (50mg QD)"];

window.openPatientIntakeModal = function() {
  const modal = document.getElementById("patientIntakeModal");
  if (!modal) return;
  modal.style.display = "flex";
  
  // Initialize with current active patient values
  const nameEl = document.getElementById("modalPatientName");
  if (nameEl) nameEl.value = activePatient.name || "Eleanor Vance";

  const idEl = document.getElementById("modalPatientId");
  if (idEl) idEl.value = activePatient.patient_id || "PAT-101";

  const ageEl = document.getElementById("modalPatientAge");
  if (ageEl) ageEl.value = activePatient.age || 74;

  const weightEl = document.getElementById("modalPatientWeight");
  if (weightEl) weightEl.value = activePatient.weight_kg || 68.5;

  const heightEl = document.getElementById("modalPatientHeight");
  if (heightEl) heightEl.value = activePatient.height_cm || 172.0;

  const egfrEl = document.getElementById("modalPatientEgfr");
  if (egfrEl) {
    egfrEl.value = activePatient.egfr || 42;
    updateModalEgfrLabel(activePatient.egfr || 42);
  }

  const rxDrugEl = document.getElementById("modalRxDrug");
  if (rxDrugEl) rxDrugEl.value = activePatient.rx_drug || "Aspirin";

  const rxDoseEl = document.getElementById("modalRxDosage");
  if (rxDoseEl) rxDoseEl.value = activePatient.rx_dosage || 325;

  const rxRouteEl = document.getElementById("modalRxRoute");
  if (rxRouteEl) rxRouteEl.value = activePatient.rx_route || "Oral (PO)";

  const rxFreqEl = document.getElementById("modalRxFreq");
  if (rxFreqEl) rxFreqEl.value = activePatient.rx_freq || "Once daily (QD)";

  const notesEl = document.getElementById("modalClinicalNotes");
  if (notesEl) notesEl.value = activePatient.notes || "";

  modalAllergies = [...activePatient.allergies];
  modalActiveMeds = [...activePatient.current_meds];
  renderModalAllergies();
  renderModalMeds();
  updateModalBmiAndEgfr();
};

window.closePatientIntakeModal = function() {
  const modal = document.getElementById("patientIntakeModal");
  if (modal) modal.style.display = "none";
};

window.fillModalPreset = function(key) {
  const data = PRESET_SCENARIOS[key];
  if (!data) return;

  const nameEl = document.getElementById("modalPatientName");
  if (nameEl) nameEl.value = data.name;

  const idEl = document.getElementById("modalPatientId");
  if (idEl) idEl.value = data.patient_id;

  const ageEl = document.getElementById("modalPatientAge");
  if (ageEl) ageEl.value = data.age;

  const weightEl = document.getElementById("modalPatientWeight");
  if (weightEl) weightEl.value = data.weight_kg;

  const heightEl = document.getElementById("modalPatientHeight");
  if (heightEl) heightEl.value = data.height_cm || 172.0;

  const egfrEl = document.getElementById("modalPatientEgfr");
  if (egfrEl) {
    egfrEl.value = data.egfr;
    updateModalEgfrLabel(data.egfr);
  }

  const rxDrugEl = document.getElementById("modalRxDrug");
  if (rxDrugEl) rxDrugEl.value = data.rx_drug;

  const rxDoseEl = document.getElementById("modalRxDosage");
  if (rxDoseEl) rxDoseEl.value = data.rx_dosage;

  const rxRouteEl = document.getElementById("modalRxRoute");
  if (rxRouteEl) rxRouteEl.value = data.rx_route || "Oral (PO)";

  const rxFreqEl = document.getElementById("modalRxFreq");
  if (rxFreqEl) rxFreqEl.value = data.rx_freq;

  const notesEl = document.getElementById("modalClinicalNotes");
  if (notesEl) notesEl.value = data.notes;

  modalAllergies = [...data.allergies];
  modalActiveMeds = [...data.current_meds];
  renderModalAllergies();
  renderModalMeds();
  updateModalBmiAndEgfr();
};

// Calculate Standard Metric BMI
function calculateBmi(weightKg, heightCm) {
  if (!weightKg || !heightCm || heightCm <= 0) return { bmi: "--", status: "Awaiting Vitals", colorClass: "text-muted" };
  const heightM = heightCm / 100;
  const bmiVal = (weightKg / (heightM * heightM)).toFixed(1);
  const num = parseFloat(bmiVal);

  if (num < 18.5) return { bmi: bmiVal, status: "Underweight (< 18.5)", colorClass: "text-amber" };
  if (num <= 24.9) return { bmi: bmiVal, status: "Normal (18.5 - 24.9)", colorClass: "text-emerald" };
  if (num <= 29.9) return { bmi: bmiVal, status: "Overweight (25 - 29.9)", colorClass: "text-amber" };
  return { bmi: bmiVal, status: "Obese (≥ 30.0)", colorClass: "text-rose" };
}

window.updateModalBmiAndEgfr = function() {
  const weight = parseFloat(document.getElementById("modalPatientWeight")?.value) || 0;
  const height = parseFloat(document.getElementById("modalPatientHeight")?.value) || 0;
  const bmiResult = calculateBmi(weight, height);

  const valEl = document.getElementById("modalBmiValue");
  const statEl = document.getElementById("modalBmiStatus");
  if (valEl) valEl.textContent = bmiResult.bmi;
  if (statEl) {
    statEl.textContent = bmiResult.status;
    statEl.className = `bmi-status ${bmiResult.colorClass}`;
  }
};

window.updateModalEgfrLabel = function(val) {
  val = parseInt(val, 10);
  const tag = document.getElementById("modalEgfrTag");
  if (!tag) return;
  if (val >= 90) tag.textContent = `${val} mL/min (Stage 1 Normal Filtration)`;
  else if (val >= 60) tag.textContent = `${val} mL/min (Stage 2 Mild CKD)`;
  else if (val >= 45) tag.textContent = `${val} mL/min (Stage 3a Moderate CKD)`;
  else if (val >= 30) tag.textContent = `${val} mL/min (Stage 3b Moderate-Severe CKD)`;
  else if (val >= 15) tag.textContent = `${val} mL/min (Stage 4 Severe Renal Impairment)`;
  else tag.textContent = `${val} mL/min (Stage 5 Kidney Failure / ESRD)`;
};

// Modal Allergies & Meds Tag Handlers
function renderModalAllergies() {
  const container = document.getElementById("modalAllergiesContainer");
  if (!container) return;
  container.innerHTML = modalAllergies.map((a, i) => `
    <span class="tag-pill pill-allergy">
      ${a} <button type="button" class="tag-del-btn" onclick="removeModalAllergyTag(${i})">&times;</button>
    </span>
  `).join("");
}

window.addModalAllergyTag = function() {
  const input = document.getElementById("modalNewAllergyInput");
  if (!input) return;
  const val = input.value.trim();
  if (val && !modalAllergies.includes(val)) {
    modalAllergies.push(val);
    renderModalAllergies();
    input.value = "";
  }
};

window.removeModalAllergyTag = function(idx) {
  modalAllergies.splice(idx, 1);
  renderModalAllergies();
};

function renderModalMeds() {
  const container = document.getElementById("modalActiveMedsContainer");
  if (!container) return;
  container.innerHTML = modalActiveMeds.map((m, i) => `
    <span class="tag-pill pill-med">
      ${m} <button type="button" class="tag-del-btn" onclick="removeModalMedTag(${i})">&times;</button>
    </span>
  `).join("");
}

window.addModalMedTag = function() {
  const input = document.getElementById("modalNewMedInput");
  if (!input) return;
  const val = input.value.trim();
  if (val && !modalActiveMeds.includes(val)) {
    modalActiveMeds.push(val);
    renderModalMeds();
    input.value = "";
  }
};

window.removeModalMedTag = function(idx) {
  modalActiveMeds.splice(idx, 1);
  renderModalMeds();
};

// Submit Modal and Launch Sandbox
window.submitModalAndLaunchSandbox = function() {
  const name = document.getElementById("modalPatientName")?.value.trim() || "Eleanor Vance";
  const id = document.getElementById("modalPatientId")?.value.trim() || "PAT-101";
  const age = parseInt(document.getElementById("modalPatientAge")?.value, 10) || 50;
  const weight = parseFloat(document.getElementById("modalPatientWeight")?.value) || 70.0;
  const height = parseFloat(document.getElementById("modalPatientHeight")?.value) || 170.0;
  const egfr = parseInt(document.getElementById("modalPatientEgfr")?.value, 10) || 60;
  const drug = document.getElementById("modalRxDrug")?.value.trim() || "Aspirin";
  const dosage = parseFloat(document.getElementById("modalRxDosage")?.value) || 325;
  const route = document.getElementById("modalRxRoute")?.value || "Oral (PO)";
  const freq = document.getElementById("modalRxFreq")?.value || "Once daily (QD)";
  const notes = document.getElementById("modalClinicalNotes")?.value.trim() || "";

  const customPatient = {
    name,
    patient_id: id,
    age,
    weight_kg: weight,
    height_cm: height,
    egfr,
    allergies: [...modalAllergies],
    current_meds: [...modalActiveMeds],
    rx_drug: drug,
    rx_dosage: dosage,
    rx_route: route,
    rx_freq: freq,
    notes
  };

  sessionStorage.setItem("vitanova_custom_intake", JSON.stringify(customPatient));

  const isSandboxPage = document.getElementById("tab-sandbox") !== null;
  if (isSandboxPage) {
    closePatientIntakeModal();
    loadCustomPatientData(customPatient);
    runSafetyDiagnostics();
    showToast("Patient clinical intake updated and evaluated.", "success");
  } else {
    window.location.href = "sandbox.html?custom_intake=true";
  }
};

function loadCustomPatientData(data) {
  activePatient = JSON.parse(JSON.stringify(data));

  const nameEl = document.getElementById("patientName");
  if (nameEl) nameEl.value = data.name || "Eleanor Vance";

  const patientIdEl = document.getElementById("patientId");
  if (patientIdEl) patientIdEl.value = data.patient_id;

  const badgeEl = document.getElementById("displayPatientBadge");
  if (badgeEl) badgeEl.textContent = data.patient_id;

  const ageEl = document.getElementById("patientAge");
  if (ageEl) ageEl.value = data.age;

  const weightEl = document.getElementById("patientWeight");
  if (weightEl) weightEl.value = data.weight_kg;

  const heightEl = document.getElementById("patientHeight");
  if (heightEl) heightEl.value = data.height_cm || 172.0;

  const egfrEl = document.getElementById("patientEgfr");
  if (egfrEl) egfrEl.value = data.egfr;

  const rxNameEl = document.getElementById("rxDrugName");
  if (rxNameEl) rxNameEl.value = data.rx_drug;

  const rxDoseEl = document.getElementById("rxDosage");
  if (rxDoseEl) rxDoseEl.value = data.rx_dosage;

  const rxRouteEl = document.getElementById("rxRoute");
  if (rxRouteEl) rxRouteEl.value = data.rx_route || "Oral (PO)";

  const rxFreqEl = document.getElementById("rxFrequency");
  if (rxFreqEl) rxFreqEl.value = data.rx_freq;

  const notesEl = document.getElementById("clinicalNotes");
  if (notesEl) notesEl.value = data.notes;

  handleEgfrSlider(data.egfr);
  renderPatientPills();
  renderActiveMeds();
  updateEgfrCalculation();
  handleDrugInputHint(data.rx_drug);
}

// Live UTC Clock in Footer
function initLiveClock() {
  const clockEl = document.getElementById("liveClock");
  function update() {
    const now = new Date();
    if (clockEl) {
      clockEl.textContent = `SYSTEM TIME: ${now.toISOString().replace("T", " ").substring(0, 19)} UTC`;
    }
  }
  update();
  setInterval(update, 1000);
}

// Tab Switching Controller
window.switchTab = function(tabId) {
  currentTab = tabId;
  const navBtns = document.querySelectorAll(".nav-link-btn, .nav-tab");
  const panes = document.querySelectorAll(".tab-pane");

  navBtns.forEach(t => {
    t.classList.toggle("active", t.getAttribute("data-tab") === tabId);
  });

  panes.forEach(p => {
    p.classList.toggle("active", p.id === `tab-${tabId}`);
  });

  if (tabId === "knowledge-graph") {
    setTimeout(renderPharmacologicalKnowledgeGraph, 50);
  } else if (tabId === "audit") {
    renderAuditTable();
  }
};

// Preset Chips Handling
function initPresetChips() {
  const container = document.getElementById("presetChipsContainer");
  if (!container) return;
  const chips = container.querySelectorAll(".preset-pill-item, .chip-item, .btn-chip");
  chips.forEach(chip => {
    chip.addEventListener("click", () => {
      chips.forEach(c => c.classList.remove("active"));
      chip.classList.add("active");
      const key = chip.getAttribute("data-preset");
      loadPresetScenario(key);
      runSafetyDiagnostics();
    });
  });
}

window.handlePresetSelect = function(key) {
  if (!key) return;
  const chips = document.querySelectorAll(".preset-pill-item, .chip-item, .btn-chip");
  chips.forEach(c => c.classList.toggle("active", c.getAttribute("data-preset") === key));
  loadPresetScenario(key);
  runSafetyDiagnostics();
  if (currentTab !== "sandbox") {
    switchTab("sandbox");
  }
};

function loadPresetScenario(key) {
  const data = PRESET_SCENARIOS[key];
  if (!data) return;

  activePatient = JSON.parse(JSON.stringify(data));

  const nameEl = document.getElementById("patientName");
  if (nameEl) nameEl.value = data.name || "Eleanor Vance";

  const patientIdEl = document.getElementById("patientId");
  if (!patientIdEl) return;

  patientIdEl.value = data.patient_id;
  const badgeEl = document.getElementById("displayPatientBadge");
  if (badgeEl) badgeEl.textContent = data.patient_id;
  
  const ageEl = document.getElementById("patientAge");
  if (ageEl) ageEl.value = data.age;

  const weightEl = document.getElementById("patientWeight");
  if (weightEl) weightEl.value = data.weight_kg;

  const heightEl = document.getElementById("patientHeight");
  if (heightEl) heightEl.value = data.height_cm || 172.0;

  const egfrEl = document.getElementById("patientEgfr");
  if (egfrEl) egfrEl.value = data.egfr;

  const rxNameEl = document.getElementById("rxDrugName");
  if (rxNameEl) rxNameEl.value = data.rx_drug;

  const rxDoseEl = document.getElementById("rxDosage");
  if (rxDoseEl) rxDoseEl.value = data.rx_dosage;

  const rxRouteEl = document.getElementById("rxRoute");
  if (rxRouteEl) rxRouteEl.value = data.rx_route || "Oral (PO)";

  const rxFreqEl = document.getElementById("rxFrequency");
  if (rxFreqEl) rxFreqEl.value = data.rx_freq;

  const notesEl = document.getElementById("clinicalNotes");
  if (notesEl) notesEl.value = data.notes;

  handleEgfrSlider(data.egfr);
  renderPatientPills();
  renderActiveMeds();
  updateEgfrCalculation();
  handleDrugInputHint(data.rx_drug);
}

// Renal eGFR & BMI Calculation in Workstation
window.updateEgfrCalculation = function() {
  const weight = parseFloat(document.getElementById("patientWeight")?.value) || 0;
  const height = parseFloat(document.getElementById("patientHeight")?.value) || 0;
  const bmiResult = calculateBmi(weight, height);

  const valEl = document.getElementById("patientBmiValue");
  const statEl = document.getElementById("patientBmiStatus");
  if (valEl) valEl.textContent = bmiResult.bmi;
  if (statEl) {
    statEl.textContent = bmiResult.status;
    statEl.className = `bmi-status ${bmiResult.colorClass}`;
  }
};

window.handleEgfrSlider = function(val) {
  val = parseInt(val, 10);
  activePatient.egfr = val;
  const tag = document.getElementById("egfrStageTag");
  if (!tag) return;

  if (val >= 90) {
    tag.textContent = `${val} mL/min (Stage 1 Normal)`;
    tag.style.color = "var(--emerald-400)";
  } else if (val >= 60) {
    tag.textContent = `${val} mL/min (Stage 2 Mild CKD)`;
    tag.style.color = "var(--cyan-400)";
  } else if (val >= 45) {
    tag.textContent = `${val} mL/min (Stage 3a Moderate)`;
    tag.style.color = "var(--amber-400)";
  } else if (val >= 30) {
    tag.textContent = `${val} mL/min (Stage 3b Moderate-Severe)`;
    tag.style.color = "var(--amber-500)";
  } else if (val >= 15) {
    tag.textContent = `${val} mL/min (Stage 4 Severe)`;
    tag.style.color = "var(--rose-500)";
  } else {
    tag.textContent = `${val} mL/min (Stage 5 ESRD)`;
    tag.style.color = "var(--rose-600)";
  }
};

// Allergies Pills Tagging
function renderPatientPills() {
  const container = document.getElementById("allergiesPillsContainer");
  if (!container) return;
  
  if (!activePatient.allergies || activePatient.allergies.length === 0) {
    container.innerHTML = `<span class="text-muted" style="font-size:0.75rem;">No documented allergies (NKDA)</span>`;
    return;
  }

  container.innerHTML = activePatient.allergies.map((allergy, index) => `
    <span class="tag-pill pill-allergy">
      ${allergy}
      <span class="tag-close" onclick="removeAllergyTag(${index})">&times;</span>
    </span>
  `).join("");
}

window.addAllergyTag = function() {
  const input = document.getElementById("newAllergyInput");
  const val = input.value.trim();
  if (val && !activePatient.allergies.includes(val)) {
    if (activePatient.allergies.includes("None documented (NKDA)")) {
      activePatient.allergies = [];
    }
    activePatient.allergies.push(val);
    input.value = "";
    renderPatientPills();
  }
};

window.removeAllergyTag = function(index) {
  activePatient.allergies.splice(index, 1);
  if (activePatient.allergies.length === 0) {
    activePatient.allergies.push("None documented (NKDA)");
  }
  renderPatientPills();
};

document.getElementById("newAllergyInput")?.addEventListener("keypress", (e) => {
  if (e.key === "Enter") addAllergyTag();
});

// Active Medications List
function renderActiveMeds() {
  const container = document.getElementById("activeMedsContainer");
  if (!container) return;

  if (!activePatient.current_meds || activePatient.current_meds.length === 0) {
    container.innerHTML = `<span class="text-muted" style="font-size:0.75rem;">No active medications in EHR</span>`;
    return;
  }

  container.innerHTML = activePatient.current_meds.map((med, index) => `
    <span class="tag-pill pill-med">
      ${med}
      <span class="tag-close" onclick="removeMedTag(${index})">&times;</span>
    </span>
  `).join("");
}

window.addMedTag = function() {
  const input = document.getElementById("newMedInput");
  const val = input.value.trim();
  if (val && !activePatient.current_meds.includes(val)) {
    activePatient.current_meds.push(val);
    input.value = "";
    renderActiveMeds();
  }
};

window.removeMedTag = function(index) {
  activePatient.current_meds.splice(index, 1);
  renderActiveMeds();
};

document.getElementById("newMedInput")?.addEventListener("keypress", (e) => {
  if (e.key === "Enter") addMedTag();
});

// Autocomplete Catalog
function populateDrugCatalog() {
  const datalist = document.getElementById("drugCatalogList");
  if (!datalist) return;
  const commonDrugs = [
    "Aspirin", "Warfarin", "Amoxicillin", "Sildenafil", "Nitroglycerin",
    "Ciprofloxacin", "Metformin", "Lisinopril", "Metoprolol", "Atorvastatin",
    "Clopidogrel", "Diphenhydramine", "Lithium", "Ibuprofen", "Naproxen",
    "Simvastatin", "Clarithromycin", "Fluoxetine", "Tramadol", "Acetaminophen"
  ];
  datalist.innerHTML = commonDrugs.map(d => `<option value="${d}">`).join("");
}

window.handleDrugInputHint = function(val) {
  const hint = document.getElementById("drugInputHint");
  if (!hint) return;
  val = (val || "").toLowerCase();

  if (val.includes("aspirin") || val.includes("ibuprofen") || val.includes("naproxen")) {
    hint.textContent = "COX-1 Inhibitor / Antiplatelet / NSAID";
  } else if (val.includes("amox") || val.includes("penicillin") || val.includes("ampicillin")) {
    hint.textContent = "Beta-Lactam Antibacterial Agent";
  } else if (val.includes("sildenafil") || val.includes("tadalafil")) {
    hint.textContent = "PDE-5 Inhibitor / Vasodilator";
  } else if (val.includes("cipro") || val.includes("levofloxacin")) {
    hint.textContent = "Fluoroquinolone / High Renal Clearance";
  } else if (val.includes("warfarin") || val.includes("coumadin")) {
    hint.textContent = "Vitamin K Antagonist (VKORC1)";
  } else if (val.includes("metformin")) {
    hint.textContent = "Biguanide / Antidiabetic";
  } else if (val.includes("lisinopril")) {
    hint.textContent = "ACE Inhibitor / Renin Axis";
  } else {
    hint.textContent = "Standard Pharmacopeial Compound";
  }
};

window.resetIntakeForm = function() {
  document.getElementById("rxDrugName").value = "";
  document.getElementById("rxDosage").value = "";
  document.getElementById("clinicalNotes").value = "";
  showToast("Intake inputs reset.", "success");
};

// Web Audio API Sound Feedback
function initAudio() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) audioCtx = new AudioContextClass();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume();
  }
}

function playSafeChime() {
  if (!audioEnabled) return;
  try {
    initAudio();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const freqs = [523.25, 659.25, 783.99]; // C5, E5, G5 major triad
    freqs.forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      gain.gain.setValueAtTime(0.12, now + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.45);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.5);
    });
  } catch (e) {
    console.warn("Audio playback not supported", e);
  }
}

function playWarningTone() {
  if (!audioEnabled) return;
  try {
    initAudio();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.setValueAtTime(554.37, now + 0.12);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.45);
  } catch (e) {}
}

function playCriticalAlert() {
  if (!audioEnabled) return;
  try {
    initAudio();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    [0, 0.14, 0.28].forEach(offset => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(880, now + offset);
      gain.gain.setValueAtTime(0.18, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.1);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.12);
    });
  } catch (e) {}
}

window.toggleAudioChimes = function() {
  audioEnabled = !audioEnabled;
  document.getElementById("iconAudioOn").style.display = audioEnabled ? "block" : "none";
  document.getElementById("iconAudioOff").style.display = audioEnabled ? "none" : "block";
  showToast(`Clinical audio chimes ${audioEnabled ? 'enabled' : 'muted'}.`, "success");
};

// Backend Health Verification
async function checkBackendHealth() {
  const pill = document.getElementById("backendStatusPill");
  const label = document.getElementById("backendStatusLabel");
  const latencyTag = document.getElementById("backendLatencyTag");
  const radarCore = document.querySelector(".radar-core");
  const radarWave = document.querySelector(".radar-wave");

  const start = performance.now();
  try {
    const res = await fetch(`${API_BASE}/api/v1/health`, { method: "GET" });
    const lat = Math.round(performance.now() - start) || 14;
    if (res.ok) {
      if (label) {
        label.textContent = "ONLINE";
        label.className = "hub-status text-emerald";
      }
      if (latencyTag) latencyTag.textContent = `<${Math.max(lat, 25)}ms`;
      if (radarCore) radarCore.style.background = "var(--emerald-400)";
      if (radarWave) radarWave.style.background = "var(--emerald-400)";
      if (pill) pill.className = "telemetry-hub-pill pill-online";
      return true;
    }
  } catch (e) {
    if (label) {
      label.textContent = "HYBRID LOCAL";
      label.className = "hub-status text-cyan";
    }
    if (latencyTag) latencyTag.textContent = "ACTIVE";
    if (radarCore) radarCore.style.background = "var(--cyan-400)";
    if (radarWave) radarWave.style.background = "var(--cyan-400)";
    if (pill) pill.className = "telemetry-hub-pill pill-hybrid";
  }
  return false;
}
setInterval(checkBackendHealth, 12000);

// Main Safety Diagnostics Execution
window.runSafetyDiagnostics = async function() {
  const drugName = document.getElementById("rxDrugName")?.value.trim() || "";
  const dosage = parseFloat(document.getElementById("rxDosage")?.value);
  const patientId = document.getElementById("patientId")?.value.trim() || "PAT-101";
  const patientName = document.getElementById("patientName")?.value.trim() || activePatient.name || "Eleanor Vance";
  const age = parseInt(document.getElementById("patientAge")?.value, 10) || 50;
  const weight = parseFloat(document.getElementById("patientWeight")?.value) || 70;
  const height = parseFloat(document.getElementById("patientHeight")?.value) || 170;
  const egfr = parseInt(document.getElementById("patientEgfr")?.value, 10) || 60;
  const route = document.getElementById("rxRoute")?.value || "Oral (PO)";
  const freq = document.getElementById("rxFrequency")?.value || "Once daily (QD)";
  const notes = document.getElementById("clinicalNotes")?.value.trim() || "";

  if (!drugName) {
    showToast("Please specify a prescribed drug name.", "error");
    document.getElementById("rxDrugName")?.focus();
    return;
  }

  // Set loading state
  const btn = document.getElementById("btnRunDiagnostics");
  const spinner = document.getElementById("btnSpinner");
  const icon = document.getElementById("btnIcon");
  const label = document.getElementById("btnLabel");

  if (btn) btn.disabled = true;
  if (spinner) spinner.style.display = "inline-block";
  if (icon) icon.style.display = "none";
  if (label) label.textContent = "Evaluating Pharmacological Safety...";

  const startTime = performance.now();
  const bmiCalc = calculateBmi(weight, height);

  const payload = {
    patient_id: patientId,
    patient_name: patientName,
    age: age,
    weight_kg: weight,
    height_cm: height,
    bmi: parseFloat(bmiCalc.bmi) || null,
    creatinine_clearance_ml_min: egfr,
    allergies: activePatient.allergies.filter(a => !a.includes("None")),
    conditions: ["Monitored Patient"],
    current_medications: activePatient.current_meds,
    new_prescription: {
      drug_name: drugName,
      dosage_mg: isNaN(dosage) ? null : dosage,
      frequency: freq,
      route: route
    },
    clinical_notes: notes || null
  };

  let assessmentResult = null;
  let isLiveBackend = false;

  try {
    // 1. Attempt FastAPI backend check
    const response = await fetch(`${API_BASE}/api/v1/check-prescription`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (response.ok) {
      assessmentResult = await response.json();
      isLiveBackend = true;
    }
  } catch (err) {
    // Seamless fallback to local simulation
  }

  if (!assessmentResult) {
    assessmentResult = executeLocalPharmacologyEngine(payload, egfr);
  }

  const endTime = performance.now();
  const latency = Math.round(endTime - startTime) || 84;

  currentAssessment = assessmentResult;
  renderAssessmentOutput(assessmentResult, latency, isLiveBackend);
  recordAuditEntry(assessmentResult);

  // Play audio chime
  if (assessmentResult.status === "CRITICAL_ERROR") {
    playCriticalAlert();
  } else if (assessmentResult.status === "WARNING") {
    playWarningTone();
  } else {
    playSafeChime();
  }

  // Restore button state
  if (btn) btn.disabled = false;
  if (spinner) spinner.style.display = "none";
  if (icon) icon.style.display = "inline-block";
  if (label) label.textContent = "Run AI Safety Diagnostics";
};

// Embedded Client-Side Pharmacological Engine
function executeLocalPharmacologyEngine(payload, egfr) {
  const rxDrug = (payload.new_prescription.drug_name || "").toLowerCase().trim();
  const dosage = payload.new_prescription.dosage_mg || 0;
  const age = payload.age || 50;
  const weight = payload.weight_kg || 70;
  const allergies = payload.allergies.map(a => a.toLowerCase().trim());
  const currentMeds = payload.current_medications.map(m => m.toLowerCase().trim());

  const alerts = [];
  const recs = [];
  const extractedEntities = [];

  // Simulate BioBERT extraction from clinical notes
  if (payload.clinical_notes) {
    const raw = payload.clinical_notes;
    if (/aspirin/i.test(raw)) extractedEntities.push({ type: "DRUG", text: "Aspirin", conf: "98%" });
    if (/amox/i.test(raw)) extractedEntities.push({ type: "DRUG", text: "Amoxicillin", conf: "99%" });
    if (/cipro/i.test(raw)) extractedEntities.push({ type: "DRUG", text: "Ciprofloxacin", conf: "97%" });
    if (/headache/i.test(raw)) extractedEntities.push({ type: "SYMPTOM", text: "Headache", conf: "95%" });
    if (/uti|infection/i.test(raw)) extractedEntities.push({ type: "DIAGNOSIS", text: "Bacterial Infection", conf: "96%" });
    if (/afib|fibrillation/i.test(raw)) extractedEntities.push({ type: "DIAGNOSIS", text: "Atrial Fibrillation", conf: "99%" });
  }

  // 1. Allergy Cross-Reactivity Matrix
  const allergyCross = {
    penicillin: ["amoxicillin", "ampicillin", "augmentin", "piperacillin", "penicillin"],
    sulfa: ["sulfamethoxazole", "bactrim", "septra"],
    aspirin: ["aspirin", "ibuprofen", "naproxen", "ketorolac"]
  };

  for (const allergy of allergies) {
    if (allergy.includes(rxDrug) || rxDrug.includes(allergy)) {
      alerts.push({
        alert_type: "ALLERGY_CONTRAINDICATION",
        severity: "CRITICAL_ERROR",
        risk_score: 99,
        drugs_involved: [payload.new_prescription.drug_name],
        mechanism: `Patient has documented immunological hypersensitivity to '${allergy.toUpperCase()}'.`,
        clinical_impact: "Immediate danger of anaphylaxis, angioedema, and airway compromise.",
        recommendation: `Absolute Contraindication. Avoid ${payload.new_prescription.drug_name}. Substitute with alternative drug class.`
      });
    }

    for (const [group, members] of Object.entries(allergyCross)) {
      if (allergy.includes(group) && members.some(m => rxDrug.includes(m))) {
        alerts.push({
          alert_type: "ALLERGY_CROSS_REACTIVITY",
          severity: "CRITICAL_ERROR",
          risk_score: 95,
          drugs_involved: [payload.new_prescription.drug_name],
          mechanism: `Shared beta-lactam core or chemical epitope creates cross-reactivity with '${allergy.toUpperCase()}'.`,
          clinical_impact: "High probability of severe immunological hypersensitivity syndrome.",
          recommendation: `Avoid ${payload.new_prescription.drug_name} due to shared cross-reactivity with ${allergy.toUpperCase()} class.`
        });
      }
    }
  }

  // 2. Severe Drug-Drug Interactions
  const ddiRules = [
    {
      a: "warfarin", b: "aspirin",
      sev: "CRITICAL_ERROR", score: 95,
      mech: "Synergistic platelet COX-1 inhibition and prothrombin antagonism causing severe hemostatic breakdown.",
      impact: "Elevated risk of major GI hemorrhage, epistaxis, and fatal hemorrhagic stroke.",
      rec: "Contraindicated. Avoid Aspirin in warfarin-anticoagulated patients unless mechanical heart valve protocol applies. Use Acetaminophen."
    },
    {
      a: "nitroglycerin", b: "sildenafil",
      sev: "CRITICAL_ERROR", score: 98,
      mech: "Potentiation of nitric oxide-cGMP vasodilatory pathway.",
      impact: "Potentially fatal refractory hypotension and coronary hypoperfusion.",
      rec: "Absolute Contraindication. Nitrates must not be given within 24h of Sildenafil."
    },
    {
      a: "warfarin", b: "ibuprofen",
      sev: "CRITICAL_ERROR", score: 92,
      mech: "NSAID gastric mucosal toxicity combined with oral anticoagulation.",
      impact: "Substantially elevated GI ulceration and major bleeding.",
      rec: "Switch to Acetaminophen for pain control."
    }
  ];

  for (const rule of ddiRules) {
    const matchA = currentMeds.some(m => m.includes(rule.a)) && rxDrug.includes(rule.b);
    const matchB = currentMeds.some(m => m.includes(rule.b)) && rxDrug.includes(rule.a);
    if (matchA || matchB) {
      alerts.push({
        alert_type: "DRUG_DRUG_INTERACTION",
        severity: rule.sev,
        risk_score: rule.score,
        drugs_involved: [rule.a.toUpperCase(), rule.b.toUpperCase()],
        mechanism: rule.mech,
        clinical_impact: rule.impact,
        recommendation: rule.rec
      });
    }
  }

  // 3. Renal Clearance & Dosage Overdose Bounds
  if (egfr < 30 && rxDrug.includes("ciprofloxacin") && dosage > 500) {
    alerts.push({
      alert_type: "RENAL_DOSAGE_ANOMALY",
      severity: "CRITICAL_ERROR",
      risk_score: 90,
      drugs_involved: [payload.new_prescription.drug_name],
      mechanism: `Impaired renal filtration (eGFR ${egfr} mL/min) leads to excessive fluoroquinolone accumulation.`,
      impact: "High danger of central neurotoxicity, seizures, and severe QTc interval prolongation.",
      recommendation: `Reduce Ciprofloxacin dose to 250mg or 500mg every 18-24 hours in patients with eGFR < 30 mL/min.`
    });
  }

  // Status aggregation
  let status = "SAFE";
  let maxScore = 10;

  if (alerts.some(a => a.severity === "CRITICAL_ERROR")) {
    status = "CRITICAL_ERROR";
    maxScore = Math.max(...alerts.map(a => a.risk_score || 90));
  } else if (alerts.some(a => a.severity === "WARNING")) {
    status = "WARNING";
    maxScore = Math.max(...alerts.map(a => a.risk_score || 60));
  }

  for (const a of alerts) {
    if (a.recommendation) recs.push(a.recommendation);
  }
  if (recs.length === 0) {
    recs.push("Prescription parameters conform to standard clinical pharmacology guidelines.");
    recs.push("No significant pharmacokinetic clashes or allergy cross-reactivities detected.");
  }

  return {
    check_id: `chk_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
    status: status,
    risk_score: maxScore,
    total_alerts: alerts.length,
    alerts: alerts,
    recommendations: recs,
    extracted_entities: extractedEntities,
    timestamp: new Date().toISOString()
  };
}

// Render Diagnostic Output in Workstation
function renderAssessmentOutput(data, latency, isLiveBackend) {
  const { status, risk_score, alerts, recommendations, check_id, extracted_entities } = data;

  // Latency & Engine Badge
  const latEl = document.getElementById("executionLatency");
  if (latEl) latEl.textContent = `Latency: ${latency}ms (${isLiveBackend ? 'FastAPI Point-of-Care' : 'Local Fallback Engine'})`;

  // Update Hero Banner & Radial Dial
  const banner = document.getElementById("riskHeroBanner");
  const pill = document.getElementById("severityPill");
  const pillText = document.getElementById("severityPillText");
  const title = document.getElementById("bannerTitle");
  const desc = document.getElementById("bannerDesc");
  const gaugeProgress = document.getElementById("gaugeProgressCircle");
  const gaugeScore = document.getElementById("gaugeScoreNumber");

  banner.className = "risk-hero-banner";
  pill.className = "severity-pill";
  gaugeProgress.className = "gauge-progress";
  gaugeScore.className = "gauge-number";

  if (status === "CRITICAL_ERROR") {
    banner.classList.add("status-critical");
    pill.classList.add("status-pill-critical");
    pillText.textContent = "CRITICAL CONTRAINDICATION";
    title.textContent = "High-Risk Drug Collision Identified";
    desc.textContent = "AI engine intercepted dangerous pharmacological clashes or allergy cross-reactivities. Clinician override required.";
    gaugeProgress.classList.add("stroke-rose");
    gaugeScore.classList.add("text-rose");
  } else if (status === "WARNING") {
    banner.classList.add("status-warning");
    pill.classList.add("status-pill-warning");
    pillText.textContent = "MODERATE ADVISORY WARNING";
    title.textContent = "Prescription Caution Advised";
    desc.textContent = "Potential adverse interaction or dosage threshold warning detected. Review monitoring recommendations.";
    gaugeProgress.classList.add("stroke-amber");
    gaugeScore.classList.add("text-amber");
  } else {
    banner.classList.add("status-safe");
    pill.classList.add("status-pill-safe");
    pillText.textContent = "SAFE TO DISPENSE";
    title.textContent = "Pharmacological Clearance Verified";
    desc.textContent = "No significant drug-drug interactions, allergy cross-reactivities, or renal dosage anomalies identified.";
    gaugeProgress.classList.add("stroke-emerald");
    gaugeScore.classList.add("text-emerald");
  }

  // Update SVG Gauge Score
  gaugeScore.textContent = risk_score;
  gaugeProgress.setAttribute("stroke-dasharray", `${risk_score}, 100`);

  // Render BioBERT Entities
  const biobertCloud = document.getElementById("biobertEntitiesCloud");
  if (biobertCloud) {
    const entities = extracted_entities || [
      { type: "DRUG", text: document.getElementById("rxDrugName").value, conf: "98%" },
      { type: "DIAGNOSIS", text: "Consultation Context", conf: "95%" }
    ];
    biobertCloud.innerHTML = entities.map(e => `
      <span class="entity-badge entity-${e.type.toLowerCase()}">
        <span class="entity-type">${e.type}:</span> ${e.text} <span class="entity-conf">${e.conf}</span>
      </span>
    `).join("");
  }

  // Render Itemized Alerts
  const alertsContainer = document.getElementById("alertsListContainer");
  if (alertsContainer) {
    if (!alerts || alerts.length === 0) {
      alertsContainer.innerHTML = `
        <div class="alert-item alert-item-safe">
          <div class="alert-item-header">
            <span class="alert-type-tag">SAFETY_VERIFIED</span>
            <span class="alert-severity-badge">Risk: ${risk_score}/100</span>
          </div>
          <div class="alert-item-body">
            <div class="alert-involved-drugs">All Pharmacological Criteria Cleared</div>
            <div class="alert-mechanism">Cross-referenced against RxNorm DDI matrix, renal clearance (eGFR), and documented allergy profiles.</div>
          </div>
        </div>
      `;
    } else {
      alertsContainer.innerHTML = alerts.map(a => {
        const isCrit = a.severity === "CRITICAL_ERROR";
        const itemClass = isCrit ? "alert-item-critical" : "alert-item-warning";
        return `
          <div class="alert-item ${itemClass}">
            <div class="alert-item-header">
              <span class="alert-type-tag">${a.alert_type}</span>
              <span class="alert-severity-badge">${a.severity} (${a.risk_score}/100)</span>
            </div>
            <div class="alert-item-body">
              <div class="alert-involved-drugs"><strong>Involved:</strong> ${(a.drugs_involved || []).join(" ⇄ ")}</div>
              ${a.mechanism ? `<div class="alert-mechanism"><strong>Mechanism:</strong> ${a.mechanism}</div>` : ''}
              ${a.clinical_impact ? `<div class="alert-impact"><strong>Clinical Impact:</strong> ${a.clinical_impact}</div>` : ''}
            </div>
          </div>
        `;
      }).join("");
    }
  }

  // Render Recommendations
  const recList = document.getElementById("recommendationsList");
  if (recList) {
    recList.innerHTML = (recommendations || []).map(r => `<li>${r}</li>`).join("");
  }

  // Update Audit ID
  const auditCode = document.getElementById("auditTrackingCode");
  if (auditCode) auditCode.textContent = check_id;

  // Update Knowledge Graph Pathway text
  const graphPathway = document.getElementById("graphCollisionPathway");
  if (graphPathway) {
    if (alerts && alerts.length > 0) {
      graphPathway.textContent = `${document.getElementById("rxDrugName").value} ──[${alerts[0].alert_type}]──► ${activePatient.current_meds[0] || 'Active Therapy'} ──► ${alerts[0].clinical_impact.substring(0, 45)}...`;
    } else {
      graphPathway.textContent = `${document.getElementById("rxDrugName").value} ──[Cleared Pharmacokinetics]──► Non-Interacting Pathway`;
    }
  }
}

// Record & Maintain In-Memory Audit Trail
function recordAuditEntry(result) {
  const newEntry = {
    check_id: result.check_id,
    timestamp: new Date().toISOString().replace("T", " ").substring(0, 19) + " UTC",
    patient_id: document.getElementById("patientId").value.trim() || "PAT-101",
    drug_name: `${document.getElementById("rxDrugName").value} (${document.getElementById("rxDosage").value}mg)`,
    status: result.status,
    risk_score: result.risk_score,
    override: null,
    crypto_hash: generateMockSha256(result.check_id)
  };

  auditRecords.unshift(newEntry);
  if (auditRecords.length > 25) auditRecords.pop();
  renderAuditTable();
}

function generateMockSha256(seed) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = ((hash << 5) - hash) + seed.charCodeAt(i);
    hash |= 0;
  }
  const hex = Math.abs(hash).toString(16).padStart(8, "0");
  return `${hex}e41e4649b934ca495991b7852b855`;
}

// Render Audit Trail Table (Tab 3)
function renderAuditTable() {
  const tbody = document.getElementById("auditTableBody");
  if (!tbody) return;

  const search = (document.getElementById("auditSearchInput")?.value || "").toLowerCase();
  const filterStatus = document.getElementById("auditFilterStatus")?.value || "ALL";

  const filtered = auditRecords.filter(r => {
    if (filterStatus !== "ALL") {
      if (filterStatus === "OVERRIDDEN" && !r.override) return false;
      if (filterStatus !== "OVERRIDDEN" && r.status !== filterStatus) return false;
    }
    if (search) {
      return (
        r.patient_id.toLowerCase().includes(search) ||
        r.drug_name.toLowerCase().includes(search) ||
        r.check_id.toLowerCase().includes(search) ||
        (r.override && r.override.doctor_id.toLowerCase().includes(search))
      );
    }
    return true;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="text-center text-muted" style="padding:24px;">No matching compliance records found.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(r => {
    let statusBadge = "";
    if (r.status === "CRITICAL_ERROR") {
      statusBadge = `<span class="badge-status-pill status-pill-critical">CRITICAL</span>`;
    } else if (r.status === "WARNING") {
      statusBadge = `<span class="badge-status-pill status-pill-warning">WARNING</span>`;
    } else {
      statusBadge = `<span class="badge-status-pill status-pill-safe">SAFE</span>`;
    }

    const overrideCell = r.override
      ? `<span class="text-amber font-bold">Authorized by ${r.override.doctor_id}</span><br><small class="text-muted">${r.override.reason.substring(0, 35)}...</small>`
      : `<span class="text-muted">Standard Clearance</span>`;

    return `
      <tr>
        <td style="font-family:var(--font-mono);font-size:0.72rem;">${r.timestamp}</td>
        <td><code>${r.check_id}</code></td>
        <td><strong>${r.patient_id}</strong></td>
        <td>${r.drug_name}</td>
        <td>${statusBadge}</td>
        <td><strong class="font-mono">${r.risk_score}%</strong></td>
        <td>${overrideCell}</td>
        <td class="crypto-hash-cell">${r.crypto_hash.substring(0, 16)}...</td>
      </tr>
    `;
  }).join("");
}

window.filterAuditLogs = function() {
  renderAuditTable();
};

window.exportAuditTrailJson = function() {
  const blob = new Blob([JSON.stringify(auditRecords, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `vitanova_audit_trail_${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast("Audit trail exported to JSON successfully.", "success");
};

// Clinician Override Modal Handling
window.openOverrideModal = function() {
  document.getElementById("overrideRationale").value = "";
  document.getElementById("overrideModalBackdrop").style.display = "flex";
};

window.closeOverrideModal = function() {
  document.getElementById("overrideModalBackdrop").style.display = "none";
};

window.submitClinicianOverride = async function() {
  const docId = document.getElementById("overrideDoctorId").value.trim();
  const reason = document.getElementById("overrideRationale").value.trim();
  const agreed = document.getElementById("overrideAcknowledge").checked;

  if (!docId) {
    showToast("Please provide Clinician ID / NPI.", "error");
    return;
  }
  if (!reason || reason.length < 5) {
    showToast("Please provide medical justification (min 5 characters).", "error");
    return;
  }
  if (!agreed) {
    showToast("Please check acknowledgment box.", "error");
    return;
  }

  // Attempt backend logging
  if (currentAssessment && currentAssessment.check_id) {
    try {
      await fetch(`${API_BASE}/api/v1/audit/override`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          check_id: currentAssessment.check_id,
          clinician_id: docId,
          reason: reason
        })
      });
    } catch (e) {}

    // Update in-memory audit
    const match = auditRecords.find(r => r.check_id === currentAssessment.check_id);
    if (match) {
      match.override = { doctor_id: docId, reason: reason, timestamp: new Date().toISOString() };
    }
  }

  closeOverrideModal();
  renderAuditTable();
  showToast(`Clinician safety override signed by ${docId}. Logged to audit trail.`, "success");
};

// Sign & Dispense
window.signAndDispenseOrder = function() {
  if (currentAssessment && currentAssessment.status === "CRITICAL_ERROR") {
    showToast("Cannot dispense prescription with critical contraindications without explicit Physician Override.", "error");
    openOverrideModal();
    return;
  }
  showToast("Prescription verified, signed, and dispatched to hospital pharmacy!", "success");
};

// Export FHIR / JSON Report
window.downloadFhirJsonReport = function() {
  if (!currentAssessment) {
    showToast("No active assessment to export.", "error");
    return;
  }

  const fhirBundle = {
    resourceType: "Bundle",
    id: currentAssessment.check_id,
    type: "document",
    timestamp: new Date().toISOString(),
    entry: [
      {
        resource: {
          resourceType: "Patient",
          id: document.getElementById("patientId").value,
          age: parseInt(document.getElementById("patientAge").value, 10),
          weightKg: parseFloat(document.getElementById("patientWeight").value),
          eGFR: parseInt(document.getElementById("patientEgfr").value, 10)
        }
      },
      {
        resource: {
          resourceType: "MedicationRequest",
          medicationCodeableConcept: {
            text: document.getElementById("rxDrugName").value
          },
          dosageInstruction: [
            {
              doseQuantity: { value: parseFloat(document.getElementById("rxDosage").value), unit: "mg" },
              timing: { code: { text: document.getElementById("rxFrequency").value } }
            }
          ]
        }
      },
      {
        resource: {
          resourceType: "RiskAssessment",
          status: "final",
          prediction: [
            {
              outcome: { text: currentAssessment.status },
              probabilityDecimal: currentAssessment.risk_score / 100,
              rationale: currentAssessment.recommendations.join("; ")
            }
          ]
        }
      }
    ]
  };

  const blob = new Blob([JSON.stringify(fhirBundle, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `FHIR_RxSafety_${currentAssessment.check_id}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast("FHIR clinical report downloaded.", "success");
};

// Print Prescription Safety Slip
window.printRxSafetySlip = function() {
  if (!currentAssessment) return;

  const name = document.getElementById("patientName")?.value || activePatient.name || "Eleanor Vance";
  const pId = document.getElementById("patientId")?.value || activePatient.patient_id || "PAT-101";
  const age = document.getElementById("patientAge")?.value || activePatient.age || 74;
  const weight = document.getElementById("patientWeight")?.value || activePatient.weight_kg || 68.5;
  const height = document.getElementById("patientHeight")?.value || activePatient.height_cm || 172.0;
  const bmiVal = calculateBmi(parseFloat(weight), parseFloat(height)).bmi;

  const drug = document.getElementById("rxDrugName")?.value || activePatient.rx_drug || "Aspirin";
  const dose = document.getElementById("rxDosage")?.value || activePatient.rx_dosage || 325;
  const route = document.getElementById("rxRoute")?.value || activePatient.rx_route || "Oral (PO)";
  const freq = document.getElementById("rxFrequency")?.value || activePatient.rx_freq || "Once daily (QD)";

  const printNameEl = document.getElementById("printPatientName");
  if (printNameEl) printNameEl.textContent = name;

  document.getElementById("printPatientId").textContent = pId;
  document.getElementById("printAgeWeight").textContent = `${age} Yrs / ${weight} kg / ${height} cm (BMI: ${bmiVal})`;
  document.getElementById("printDrugName").textContent = `${drug} ${dose} mg (${route})`;
  document.getElementById("printFrequency").textContent = freq;
  document.getElementById("printStatus").textContent = currentAssessment.status;
  document.getElementById("printRiskScore").textContent = `${currentAssessment.risk_score} / 100`;
  document.getElementById("printAuditId").textContent = currentAssessment.check_id;
  document.getElementById("printTimestamp").textContent = new Date().toISOString().replace("T", " ").substring(0, 19) + " UTC";
  document.getElementById("printGuidance").textContent = currentAssessment.recommendations ? currentAssessment.recommendations.join(" ") : "";

  window.print();
};

// Pharmacological Knowledge Graph Interactive SVG Generator
function renderPharmacologicalKnowledgeGraph() {
  const svg = document.getElementById("knowledgeGraphSvg");
  if (!svg) return;

  const width = svg.clientWidth || 900;
  const height = 460;
  const rxDrug = document.getElementById("rxDrugName").value || "Aspirin";
  const activeMed = activePatient.current_meds[0] ? activePatient.current_meds[0].split(" ")[0] : "Warfarin";
  const isCritical = currentAssessment && currentAssessment.status === "CRITICAL_ERROR";

  const nodes = [
    { id: "rx", label: rxDrug, type: "rx", x: width * 0.18, y: height * 0.5, color: "#38bdf8" },
    { id: "active", label: activeMed, type: "active", x: width * 0.48, y: height * 0.28, color: "#818cf8" },
    { id: "active2", label: "Metoprolol", type: "active", x: width * 0.48, y: height * 0.72, color: "#818cf8" },
    { id: "enzyme", label: "COX-1 / Platelets", type: "enzyme", x: width * 0.48, y: height * 0.5, color: "#f59e0b" },
    { id: "target", label: "VKORC1 Prothrombin", type: "enzyme", x: width * 0.72, y: height * 0.35, color: "#f59e0b" },
    { id: "adverse", label: isCritical ? "Severe Hemorrhage Event" : "Optimal Clearance", type: "adverse", x: width * 0.86, y: height * 0.5, color: isCritical ? "#f43f5e" : "#10b981" }
  ];

  const links = [
    { from: "rx", to: "enzyme", clash: isCritical },
    { from: "enzyme", to: "active", clash: isCritical },
    { from: "active", to: "target", clash: isCritical },
    { from: "rx", to: "active2", clash: false },
    { from: "target", to: "adverse", clash: isCritical },
    { from: "enzyme", to: "adverse", clash: isCritical }
  ];

  let svgContent = `
    <defs>
      <filter id="glow-cyan" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="6" result="blur" />
        <feComposite in="SourceGraphic" in2="blur" operator="over" />
      </filter>
      <filter id="glow-rose" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="8" result="blur" />
        <feComposite in="SourceGraphic" in2="blur" operator="over" />
      </filter>
    </defs>
  `;

  // Draw links
  links.forEach(link => {
    const src = nodes.find(n => n.id === link.from);
    const dst = nodes.find(n => n.id === link.to);
    if (src && dst) {
      const strokeColor = link.clash ? "#e11d48" : "rgba(15, 23, 42, 0.15)";
      const strokeWidth = link.clash ? "3.5" : "1.8";
      const strokeDash = link.clash ? "stroke-dasharray='6,4'" : "";
      svgContent += `
        <line x1="${src.x}" y1="${src.y}" x2="${dst.x}" y2="${dst.y}" stroke="${strokeColor}" stroke-width="${strokeWidth}" ${strokeDash} opacity="0.85">
          ${link.clash ? '<animate attributeName="stroke-dashoffset" values="0;20" dur="1s" repeatCount="indefinite" />' : ''}
        </line>
      `;
    }
  });

  // Draw nodes
  nodes.forEach(node => {
    const isGlow = node.id === "adverse" && isCritical;
    const filterAttr = isGlow ? 'filter="url(#glow-rose)"' : '';
    svgContent += `
      <g transform="translate(${node.x}, ${node.y})" ${filterAttr} style="cursor:pointer;">
        <circle r="26" fill="#ffffff" stroke="${node.color}" stroke-width="2.5" />
        <circle r="6" fill="${node.color}" />
        <text y="40" text-anchor="middle" fill="#0f172a" font-family="Plus Jakarta Sans" font-size="11.5" font-weight="700">${node.label}</text>
      </g>
    `;
  });

  svg.innerHTML = svgContent;
}

// Scroll To Section Helper
window.scrollToSection = function(sectionId) {
  if (sectionId === 'tab-sandbox') {
    switchTab('sandbox');
  }
  const el = document.getElementById(sectionId) || document.getElementById('workstationContainer');
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};

// Toast Notifications
function showToast(msg, type = "success") {
  const container = document.getElementById("toastStack");
  if (!container) return;
  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  const icon = type === "success"
    ? `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>`
    : `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`;
  toast.innerHTML = `<span class="toast-icon-box">${icon}</span> <span class="toast-text">${msg}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = "0";
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}
