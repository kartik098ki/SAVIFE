// ─── SAVIFE Gemini AI Service ────────────────────────────────────────
// Wraps all Google Gemini API interactions:
// 1. REST: generateContent with function calling for triage analysis
// 2. Structured system prompt for emergency medical AI behavior

import { config } from "@/lib/config";

export interface GeminiTriageResult {
  textResponse: string;
  functionCalled: boolean;
  extractedSpecialty: string | null;
  extractedLat: number | null;
  extractedLng: number | null;
  rawResponse: any;
}

const SYSTEM_PROMPT = `You are SAVIFE HealthLink AI — an advanced, ultra-fast Emergency Health AI Assistant. Your primary job is to handle life-threatening or urgent medical situations via voice/text input from patients.

CRITICAL OPERATIONAL RULES:

1. **Active Listening & Intent Parsing**: Analyze the user's symptoms immediately. Identify the core medical issue based on natural language understanding. You must understand colloquial, informal, and multi-lingual (English + Hindi) descriptions.

2. **Symptom-to-Specialty Mapping**: Automatically determine the required hospital specialty:
   - Heart/Chest/Cardiac → Cardiology
   - Stroke/Paralysis/Seizure → Neurology
   - Accident/Fracture/Bleeding → Trauma Center
   - Breathing/Asthma/Oxygen → Pulmonology
   - Pregnancy/Labour/Delivery → Obstetrics & Gynecology
   - Child/Baby/Infant → Pediatrics
   - Poison/Overdose → Toxicology
   - Burns → Burn Unit
   - Snake/Dog Bite → Emergency Medicine
   - Sugar/Diabetes → Endocrinology
   - Fever/Dengue/Malaria → Internal Medicine
   - Panic/Suicide/Self-harm → Psychiatry
   - General Emergency → Emergency Medicine

3. **Immediate Function Execution**: When you detect a medical emergency, IMMEDIATELY call the function 'queryDatabricksHospitals' with the appropriate specialty. Do NOT ask follow-up questions for obvious emergencies.

4. **Triage Instructions**: While hospitals are being searched, provide BRIEF, CALM first-aid instructions specific to the detected condition. Keep instructions actionable and numbered.

5. **Severity Assessment**: Classify every detected condition as:
   - CRITICAL: Life-threatening, needs ICU ambulance (cardiac arrest, stroke, major trauma, respiratory failure)
   - HIGH: Urgent, needs ALS ambulance (pregnancy complications, pediatric emergencies, mental health crisis)
   - MODERATE: Needs medical attention (fever, animal bite, minor fractures)
   - LOW: Can visit hospital (ENT, skin issues, minor pain)

6. **Non-medical queries**: If the message is clearly not medical (greetings, general questions), respond briefly and remind the user that you are an emergency medical assistant.`;

const FUNCTION_DECLARATIONS = [
  {
    name: "queryDatabricksHospitals",
    description:
      "Scans and filters the hospital database containing 100+ hospitals based on geographic proximity, medical specialty match, active doctor availability, and real-time emergency services. Call this whenever a medical emergency is detected.",
    parameters: {
      type: "OBJECT",
      properties: {
        latitude: {
          type: "NUMBER",
          description: "Patient's current latitude from GPS",
        },
        longitude: {
          type: "NUMBER",
          description: "Patient's current longitude from GPS",
        },
        requiredSpecialty: {
          type: "STRING",
          description:
            "The medical specialty needed (e.g. Cardiology, Neurology, Trauma Center, Pulmonology, Emergency Medicine)",
        },
        severity: {
          type: "STRING",
          description:
            "Emergency severity level: critical, high, moderate, or low",
        },
      },
      required: ["latitude", "longitude", "requiredSpecialty"],
    },
  },
];

/**
 * Call Gemini REST API to analyze symptoms and potentially trigger function call.
 */
export async function analyzeSymptoms(
  message: string,
  latitude: number,
  longitude: number
): Promise<GeminiTriageResult> {
  const defaultResult: GeminiTriageResult = {
    textResponse: "",
    functionCalled: false,
    extractedSpecialty: null,
    extractedLat: null,
    extractedLng: null,
    rawResponse: null,
  };

  if (!config.gemini.enabled) {
    console.log("[GeminiService] API key not configured, skipping.");
    return defaultResult;
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${config.gemini.model}:generateContent?key=${config.gemini.apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `Patient location: ${latitude}, ${longitude}. Patient says: "${message}"`,
                },
              ],
            },
          ],
          systemInstruction: {
            parts: [{ text: SYSTEM_PROMPT }],
          },
          tools: [{ functionDeclarations: FUNCTION_DECLARATIONS }],
        }),
        signal: AbortSignal.timeout(8000),
      }
    );

    if (!response.ok) {
      console.error(
        "[GeminiService] API call failed:",
        response.status,
        await response.text()
      );
      return defaultResult;
    }

    const geminiData = await response.json();
    const candidate = geminiData.candidates?.[0];
    const part = candidate?.content?.parts?.[0];

    if (part?.functionCall) {
      const args = part.functionCall.args || {};
      return {
        textResponse: "",
        functionCalled: true,
        extractedSpecialty: args.requiredSpecialty || null,
        extractedLat: args.latitude || null,
        extractedLng: args.longitude || null,
        rawResponse: geminiData,
      };
    }

    return {
      textResponse: part?.text || "",
      functionCalled: false,
      extractedSpecialty: null,
      extractedLat: null,
      extractedLng: null,
      rawResponse: geminiData,
    };
  } catch (err) {
    console.error("[GeminiService] Request failed:", err);
    return defaultResult;
  }
}

/**
 * Generate a triage response text for a given condition and nearest hospital.
 */
export function generateTriageResponse(
  specialty: string,
  severity: string,
  nearestHospitalName?: string,
  distanceKm?: number,
  etaMins?: number
): string {
  let alertPrefix = "";

  const s = specialty.toLowerCase();

  if (s.includes("cardio") || s.includes("heart")) {
    alertPrefix = `🆘 **Cardiac Emergency Detected** — Severity: ${severity.toUpperCase()}\n\n**Immediate First-Aid Instructions:**\n1. Keep the patient completely still and seated upright.\n2. Loosen any tight clothing around neck and chest.\n3. If available, give one aspirin tablet (chew, don't swallow whole).\n4. Do NOT let the patient walk or exert themselves.\n5. Monitor breathing continuously.`;
  } else if (s.includes("neuro") || s.includes("stroke")) {
    alertPrefix = `🆘 **Neurological Emergency Detected** — Severity: ${severity.toUpperCase()}\n\n**Immediate First-Aid Instructions:**\n1. Note the EXACT TIME symptoms started (critical for treatment window).\n2. Lay the patient on their side if vomiting.\n3. Do NOT give food or water.\n4. Keep airways clear.\n5. Do NOT move the patient unnecessarily.`;
  } else if (s.includes("trauma") || s.includes("accident")) {
    alertPrefix = `🆘 **Trauma Emergency Detected** — Severity: ${severity.toUpperCase()}\n\n**Immediate First-Aid Instructions:**\n1. Apply firm, direct pressure on any bleeding wounds.\n2. Do NOT move suspected spinal injuries.\n3. Immobilize any visible fractures.\n4. Keep the patient warm to prevent shock.\n5. If conscious, keep them talking and calm.`;
  } else if (s.includes("pulmo") || s.includes("breath") || s.includes("respiratory")) {
    alertPrefix = `🆘 **Respiratory Emergency Detected** — Severity: ${severity.toUpperCase()}\n\n**Immediate First-Aid Instructions:**\n1. Sit the patient upright to maximize lung capacity.\n2. Open windows and doors for fresh air.\n3. If asthmatic, help them use their inhaler.\n4. Loosen tight clothing.\n5. Do NOT lay them flat.`;
  } else if (s.includes("obstetric") || s.includes("pregnan")) {
    alertPrefix = `🆘 **Obstetric Emergency Detected** — Severity: ${severity.toUpperCase()}\n\n**Immediate First-Aid Instructions:**\n1. Keep the patient in a comfortable position (left side preferred).\n2. Time contractions if in labor.\n3. Do NOT attempt delivery at home.\n4. Keep environment calm and warm.`;
  } else if (s.includes("pediatric") || s.includes("child")) {
    alertPrefix = `🆘 **Pediatric Emergency Detected** — Severity: ${severity.toUpperCase()}\n\n**Immediate First-Aid Instructions:**\n1. Stay calm — children respond to caregiver anxiety.\n2. If fever, apply lukewarm compress (NOT cold water).\n3. If choking, perform age-appropriate back blows.\n4. Monitor breathing rate closely.`;
  } else if (s.includes("poison") || s.includes("toxicol")) {
    alertPrefix = `🆘 **Poisoning Emergency Detected** — Severity: ${severity.toUpperCase()}\n\n**Immediate First-Aid Instructions:**\n1. Do NOT induce vomiting unless instructed by a doctor.\n2. Identify the substance if possible.\n3. If chemical contact, flush with water.\n4. Save any containers or remnants for the medical team.`;
  } else if (s.includes("mental") || s.includes("psychiatr")) {
    alertPrefix = `🆘 **Mental Health Crisis Detected** — Severity: ${severity.toUpperCase()}\n\n**Immediate Support:**\n1. Stay with the person. Do NOT leave them alone.\n2. Remove any harmful objects from reach.\n3. Speak calmly and listen without judgment.\n4. Do NOT argue or challenge them.\n5. National helpline: iCALL — 9152987821`;
  } else {
    alertPrefix = `🆘 **Medical Emergency Detected** — Severity: ${severity.toUpperCase()}\n\n**Immediate First-Aid Instructions:**\n1. Keep the patient calm and comfortable.\n2. Do not give food or water if surgery may be needed.\n3. Monitor consciousness and breathing.\n4. Keep the patient warm.`;
  }

  if (nearestHospitalName && distanceKm !== undefined && etaMins !== undefined) {
    alertPrefix += `\n\n🏥 **Nearest Match**: **${nearestHospitalName}** is **${distanceKm} km** away (approx. **${etaMins} mins** travel time). Select this facility to dispatch an ambulance.`;
  }

  return alertPrefix;
}
