// ─── SAVIFE Symptom Detection Service ───────────────────────────────
// Comprehensive medical NLP engine with 200+ symptom keywords.
// Maps natural language → { condition, severity, specialty, ambulanceType, confidence }

export interface SymptomDetectionResult {
  condition: string;
  severity: "critical" | "high" | "moderate" | "low";
  specialty: string;
  ambulanceType: "icu_mobile" | "als" | "basic";
  confidence: number; // 0–100
  matchedKeywords: string[];
}

// ─── Symptom → Specialty Matrix ─────────────────────────────────────
// Each entry: [keywords[], condition, severity, specialty, ambulanceType]
type SymptomRule = {
  keywords: string[];
  condition: string;
  severity: "critical" | "high" | "moderate" | "low";
  specialty: string;
  ambulanceType: "icu_mobile" | "als" | "basic";
  priority: number; // Higher = checked first
};

const SYMPTOM_RULES: SymptomRule[] = [
  // ── Heart & Cardiology (CRITICAL) ──
  {
    keywords: [
      "heart attack", "cardiac arrest", "heart stopped", "heart failure",
      "chest pain", "chest tightness", "chest pressure", "chest discomfort",
      "pain in left arm", "left arm pain", "jaw pain", "shoulder pain",
      "sweating", "cold sweat", "palpitations", "irregular heartbeat",
      "fast heartbeat", "slow heartbeat", "heart racing",
      "dil ka dard", "seene mein dard", "dil band", "heart band"
    ],
    condition: "Possible Cardiac Emergency",
    severity: "critical",
    specialty: "Cardiology",
    ambulanceType: "icu_mobile",
    priority: 100,
  },

  // ── Brain & Neurology (CRITICAL) ──
  {
    keywords: [
      "stroke", "paralysis", "face drooping", "face droop", "lakwa",
      "can't speak", "cant speak", "slurred speech", "speech problem",
      "memory loss", "seizure", "fits", "convulsions", "convulsion",
      "severe headache", "migraine", "confusion", "confused",
      "vision loss", "can't see", "cant see", "dizziness", "dizzy",
      "fainting", "fainted", "unconscious", "behosh",
      "brain hemorrhage", "brain bleed"
    ],
    condition: "Possible Neurological Emergency",
    severity: "critical",
    specialty: "Neurology",
    ambulanceType: "icu_mobile",
    priority: 95,
  },

  // ── Trauma & Accident (CRITICAL) ──
  {
    keywords: [
      "road accident", "bike accident", "car accident", "accident",
      "fall", "fallen", "gira", "broken bone", "fracture", "haddi tooti",
      "heavy bleeding", "bleeding heavily", "head injury", "sir pe chot",
      "internal bleeding", "trauma", "burn injury",
      "electric shock", "electrocuted", "bijli ka jhatka",
      "spine injury", "spinal cord", "reedh ki haddi"
    ],
    condition: "Severe Trauma / Accident",
    severity: "critical",
    specialty: "Trauma Center",
    ambulanceType: "icu_mobile",
    priority: 98,
  },

  // ── Respiratory (CRITICAL) ──
  {
    keywords: [
      "difficulty breathing", "can't breathe", "cant breathe",
      "breathing problem", "saas nahi aa rahi", "saas",
      "asthma attack", "asthma", "dama",
      "oxygen low", "oxygen kam", "wheezing", "wheeze",
      "respiratory distress", "choking", "suffocation",
      "suffocating", "dam ghut raha"
    ],
    condition: "Respiratory Emergency",
    severity: "critical",
    specialty: "Pulmonology",
    ambulanceType: "icu_mobile",
    priority: 90,
  },

  // ── Pregnancy (HIGH) ──
  {
    keywords: [
      "labour pain", "labor pain", "labour", "labor",
      "water broke", "pani aa gaya", "delivery pain",
      "pregnancy bleeding", "pregnancy emergency",
      "pregnant", "garbhvati", "delivery ho rahi"
    ],
    condition: "Pregnancy / Obstetric Emergency",
    severity: "high",
    specialty: "Obstetrics & Gynecology",
    ambulanceType: "als",
    priority: 85,
  },

  // ── Child Emergency (HIGH) ──
  {
    keywords: [
      "baby unconscious", "baby behosh", "child unconscious",
      "high fever child", "bacche ko bukhar", "infant breathing",
      "child seizure", "child injury", "baccha gira",
      "newborn", "infant", "neonatal", "baby not breathing",
      "kid injured", "child choking"
    ],
    condition: "Pediatric Emergency",
    severity: "high",
    specialty: "Pediatrics",
    ambulanceType: "als",
    priority: 87,
  },

  // ── Poisoning (CRITICAL) ──
  {
    keywords: [
      "poison", "zeher", "medicine overdose", "drug overdose",
      "overdose", "chemical poisoning", "food poisoning",
      "alcohol poisoning", "sleeping pills", "neend ki goli",
      "pesticide", "keetnashak", "bleach", "acid drink"
    ],
    condition: "Poisoning / Toxicology Emergency",
    severity: "critical",
    specialty: "Toxicology",
    ambulanceType: "icu_mobile",
    priority: 88,
  },

  // ── Burns (HIGH) ──
  {
    keywords: [
      "fire burn", "aag se jala", "chemical burn",
      "electrical burn", "hot water burn", "boiling water",
      "garam pani", "acid burn", "severe burn", "jal gaya",
      "burn", "jala"
    ],
    condition: "Burn Injury",
    severity: "high",
    specialty: "Burn Unit",
    ambulanceType: "als",
    priority: 80,
  },

  // ── Animal Bite (MODERATE) ──
  {
    keywords: [
      "snake bite", "saanp kata", "dog bite", "kutte ne kata",
      "monkey bite", "bandar ne kata", "scorpion sting", "bichhu",
      "bee sting", "madhumakhi", "insect bite", "spider bite"
    ],
    condition: "Animal Bite / Envenomation",
    severity: "moderate",
    specialty: "Emergency Medicine",
    ambulanceType: "basic",
    priority: 60,
  },

  // ── Diabetes Emergency (HIGH) ──
  {
    keywords: [
      "sugar low", "sugar kam", "sugar high", "sugar zyada",
      "diabetic emergency", "insulin overdose", "hypoglycemia",
      "hyperglycemia", "diabetic coma", "sugar patient"
    ],
    condition: "Diabetic Emergency",
    severity: "high",
    specialty: "Endocrinology",
    ambulanceType: "als",
    priority: 70,
  },

  // ── Fever & Infection (MODERATE) ──
  {
    keywords: [
      "high fever", "tez bukhar", "dengue", "malaria",
      "typhoid", "viral fever", "infection", "chills",
      "rigors", "kaanp raha", "sepsis", "severe fever"
    ],
    condition: "Fever / Infectious Disease",
    severity: "moderate",
    specialty: "Internal Medicine",
    ambulanceType: "basic",
    priority: 40,
  },

  // ── Mental Health (HIGH) ──
  {
    keywords: [
      "panic attack", "anxiety attack", "suicide attempt",
      "khudkushi", "self harm", "khud ko harm", "depression",
      "hallucinations", "psychotic", "mental breakdown",
      "pagal", "mar raha hai", "jeena nahi chahta"
    ],
    condition: "Mental Health Crisis",
    severity: "high",
    specialty: "Psychiatry",
    ambulanceType: "als",
    priority: 82,
  },

  // ── General Emergency (HIGH) ──
  {
    keywords: [
      "unconscious", "not responding", "collapse", "collapsed",
      "gir gaya", "severe pain", "bahut dard", "severe bleeding",
      "emergency", "help", "critical condition", "dying",
      "mar raha", "bachao", "madad", "jaldi", "urgent"
    ],
    condition: "General Medical Emergency",
    severity: "high",
    specialty: "Emergency Medicine",
    ambulanceType: "als",
    priority: 50,
  },

  // ── Orthopedic (MODERATE) ──
  {
    keywords: [
      "knee pain", "back pain", "joint pain", "dislocation",
      "ligament", "sprain", "swelling", "sujan", "jodon mein dard"
    ],
    condition: "Orthopedic Issue",
    severity: "moderate",
    specialty: "Orthopedics",
    ambulanceType: "basic",
    priority: 30,
  },

  // ── ENT (LOW) ──
  {
    keywords: [
      "ear pain", "kaan mein dard", "nose bleeding", "naak se khoon",
      "throat infection", "gale mein dard", "tonsils",
      "hearing loss", "suna nahi de raha"
    ],
    condition: "ENT Issue",
    severity: "low",
    specialty: "ENT Specialist",
    ambulanceType: "basic",
    priority: 20,
  },

  // ── Eye Emergency (MODERATE) ──
  {
    keywords: [
      "eye injury", "aankh mein kuch gaya", "chemical in eye",
      "eye bleeding", "sudden vision loss", "aankh se dikhna band",
      "aankh mein dard"
    ],
    condition: "Ophthalmological Emergency",
    severity: "moderate",
    specialty: "Ophthalmology",
    ambulanceType: "basic",
    priority: 35,
  },

  // ── Skin / Dermatology (LOW) ──
  {
    keywords: [
      "severe rash", "allergic reaction", "allergy", "swelling face",
      "hives", "anaphylaxis", "anaphylactic"
    ],
    condition: "Allergic / Dermatological Emergency",
    severity: "moderate",
    specialty: "Dermatology",
    ambulanceType: "basic",
    priority: 25,
  },

  // ── Cancer / Oncology (MODERATE) ──
  {
    keywords: [
      "cancer pain", "tumor", "chemo side effects", "radiation side effects",
      "cancer bleeding", "lump", "mass"
    ],
    condition: "Oncology Concern",
    severity: "moderate",
    specialty: "Oncology",
    ambulanceType: "basic",
    priority: 25,
  },
];

/**
 * Detect medical conditions from freeform text input.
 * Uses fuzzy keyword matching with bilingual (English + Hindi) support.
 * Returns null if no medical symptoms are detected.
 */
export function detectCondition(
  text: string
): SymptomDetectionResult | null {
  if (!text || text.trim().length < 2) return null;

  const lowerText = text.toLowerCase().trim();

  // Sort rules by priority (highest first)
  const sorted = [...SYMPTOM_RULES].sort((a, b) => b.priority - a.priority);

  let bestMatch: SymptomDetectionResult | null = null;
  let bestMatchCount = 0;

  for (const rule of sorted) {
    const matchedKeywords: string[] = [];
    for (const kw of rule.keywords) {
      if (lowerText.includes(kw.toLowerCase())) {
        matchedKeywords.push(kw);
      }
    }

    if (matchedKeywords.length > 0) {
      // Calculate confidence based on keyword match density and rule priority
      const keywordCoverage = matchedKeywords.length / rule.keywords.length;
      const priorityFactor = rule.priority / 100;
      const confidence = Math.min(
        99,
        Math.round(
          (keywordCoverage * 40 + priorityFactor * 40 + matchedKeywords.length * 10) 
        )
      );

      // Pick the match with the highest priority that also has the most keyword hits
      if (
        !bestMatch ||
        rule.priority > SYMPTOM_RULES.find(
          (r) => r.condition === bestMatch!.condition
        )!.priority ||
        (rule.priority ===
          SYMPTOM_RULES.find((r) => r.condition === bestMatch!.condition)!
            .priority &&
          matchedKeywords.length > bestMatchCount)
      ) {
        bestMatch = {
          condition: rule.condition,
          severity: rule.severity,
          specialty: rule.specialty,
          ambulanceType: rule.ambulanceType,
          confidence,
          matchedKeywords,
        };
        bestMatchCount = matchedKeywords.length;
      }
    }
  }

  return bestMatch;
}

/**
 * Get the list of all supported specialties.
 */
export function getSupportedSpecialties(): string[] {
  return [...new Set(SYMPTOM_RULES.map((r) => r.specialty))];
}

/**
 * Map a specialty string to its Databricks column key.
 */
export function specialtyToDbKey(specialty: string): string {
  const map: Record<string, string> = {
    Cardiology: "cardiology",
    Neurology: "neurology",
    "Trauma Center": "emergencyMedicine",
    Pulmonology: "pulmonology",
    Pediatrics: "pediatrics",
    "Obstetrics & Gynecology": "gynecologyAndObstetrics",
    Orthopedics: "orthopedicSurgery",
    "Emergency Medicine": "emergencyMedicine",
    Toxicology: "emergencyMedicine",
    "Burn Unit": "emergencyMedicine",
    Endocrinology: "endocrinology",
    "Internal Medicine": "internalMedicine",
    Psychiatry: "psychiatry",
    Oncology: "oncology",
    "ENT Specialist": "entSpecialist",
    Ophthalmology: "ophthalmology",
    Dermatology: "dermatology",
  };
  return map[specialty] || "emergencyMedicine";
}
