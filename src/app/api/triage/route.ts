// ─── SAVIFE /api/triage — Dedicated Triage Analysis Endpoint ─────────
// Returns structured medical analysis without hospital search.
// Useful for the AI to respond conversationally before searching hospitals.

import { NextResponse } from "next/server";
import { detectCondition } from "@/lib/services/symptom-detection.service";
import { analyzeSymptoms } from "@/lib/services/gemini.service";

export async function POST(request: Request) {
  try {
    const { message, latitude, longitude } = await request.json();
    if (!message) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }

    const lat = latitude || 28.4593;
    const lng = longitude || 77.0726;

    // Run both detection engines in parallel
    const [localResult, geminiResult] = await Promise.all([
      Promise.resolve(detectCondition(message)),
      analyzeSymptoms(message, lat, lng),
    ]);

    const isEmergency = !!(
      (geminiResult.functionCalled && geminiResult.extractedSpecialty) ||
      localResult
    );

    return NextResponse.json({
      isEmergency,
      // Local NLP detection
      localDetection: localResult
        ? {
            condition: localResult.condition,
            severity: localResult.severity,
            specialty: localResult.specialty,
            ambulanceType: localResult.ambulanceType,
            confidence: localResult.confidence,
            matchedKeywords: localResult.matchedKeywords,
          }
        : null,
      // Gemini AI detection
      geminiDetection: {
        functionCalled: geminiResult.functionCalled,
        extractedSpecialty: geminiResult.extractedSpecialty,
        textResponse: geminiResult.textResponse,
      },
    });
  } catch (err) {
    console.error("[Triage] Analysis error:", err);
    return NextResponse.json(
      { error: "Triage analysis failed" },
      { status: 500 }
    );
  }
}
