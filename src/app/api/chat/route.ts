// ─── SAVIFE /api/chat — Main Triage Endpoint ─────────────────────────
// Refactored to use the modular service layer.
// Flow: Symptom Detection → Gemini Analysis → Hospital Discovery → Ranking → DB Save

import { NextResponse } from "next/server";
import { detectCondition } from "@/lib/services/symptom-detection.service";
import { analyzeSymptoms, generateTriageResponse } from "@/lib/services/gemini.service";
import { discoverNearby } from "@/lib/services/hospital-discovery.service";
import { rankHospitals, RankedHospital } from "@/lib/services/hospital-ranking.service";
import { haversineDistance, geocodePincode, extractPincode, calculateETA } from "@/lib/services/location.service";
import { notifyHospital } from "@/lib/services/notification.service";
import { db } from "@/lib/db";

export async function POST(request: Request) {
  try {
    const { message, latitude, longitude } = await request.json();
    if (!message) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }

    let patientLat = latitude || 28.4593;
    let patientLng = longitude || 77.0726;
    let resolvedAddress = "";

    // ── Step 1: Pincode Resolution ──
    const pincode = extractPincode(message);
    if (pincode) {
      const geo = await geocodePincode(pincode);
      if (geo) {
        patientLat = geo.lat;
        patientLng = geo.lng;
        resolvedAddress = geo.address;
      }
    }

    // ── Step 2: Local Symptom Detection (200+ keyword NLP) ──
    const localDetection = detectCondition(message);

    // ── Step 3: Run Gemini & Hospital Discovery in parallel if local match exists ──
    const geminiResultPromise = analyzeSymptoms(message, patientLat, patientLng);
    let discoveredPromise = Promise.resolve<any[]>([]);

    if (localDetection) {
      discoveredPromise = discoverNearby(patientLat, patientLng, localDetection.specialty);
    }

    const [geminiResult, parallelDiscovered] = await Promise.all([
      geminiResultPromise,
      discoveredPromise,
    ]);

    // ── Step 4: Determine final specialty and severity ──
    let isEmergency = false;
    let specialty = "Emergency Medicine";
    let severity: "critical" | "high" | "moderate" | "low" = "moderate";
    let condition = "General Medical Query";
    let ambulanceType: "icu_mobile" | "als" | "basic" = "basic";
    let confidence = 0;
    let textResponse = geminiResult.textResponse;

    if (geminiResult.functionCalled && geminiResult.extractedSpecialty) {
      // Gemini triggered the function call — it detected an emergency
      isEmergency = true;
      specialty = geminiResult.extractedSpecialty;
      // Use local detection for severity/condition details
      if (localDetection) {
        severity = localDetection.severity;
        condition = localDetection.condition;
        ambulanceType = localDetection.ambulanceType;
        confidence = localDetection.confidence;
      } else {
        severity = "high";
        condition = `${specialty} Emergency`;
        confidence = 70;
      }
    } else if (localDetection) {
      // Gemini didn't trigger function call but local NLP detected symptoms
      isEmergency = true;
      specialty = localDetection.specialty;
      severity = localDetection.severity;
      condition = localDetection.condition;
      ambulanceType = localDetection.ambulanceType;
      confidence = localDetection.confidence;
    }

    // ── Step 5: Hospital Discovery + Ranking ──
    let rankedHospitals: RankedHospital[] = [];

    if (isEmergency) {
      let discovered = parallelDiscovered;
      if (discovered.length === 0) {
        discovered = await discoverNearby(patientLat, patientLng, specialty);
      }
      rankedHospitals = rankHospitals(discovered, specialty, severity);

      // Generate triage response with nearest hospital info
      const nearest = rankedHospitals[0];
      if (nearest) {
        textResponse = generateTriageResponse(
          specialty,
          severity,
          nearest.name,
          nearest.distanceKm,
          nearest.etaMins
        );

        // Append top 3 ranked emergency matches for verbal readout
        const topMatches = rankedHospitals.slice(0, 3);
        let rankList = `\n\n🏥 **Top Ranked Nearby Matches:**`;
        topMatches.forEach((h, idx) => {
          rankList += `\n${idx + 1}. **${h.name}** is **${h.distanceKm} km** away (approx. **${h.etaMins} mins** travel time, AI Score: **${h.aiScore}/100**).`;
        });
        textResponse += rankList;
      } else {
        textResponse = generateTriageResponse(specialty, severity);
      }

      // ── Step 6: Notify nearest hospital (async, non-blocking) ──
      if (nearest && severity === "critical") {
        notifyHospital({
          hospitalName: nearest.name,
          hospitalPhone: nearest.phone,
          patientCondition: condition,
          severity,
          patientLat,
          patientLng,
          patientAddress: resolvedAddress || "GPS coordinates shared",
          etaMins: nearest.etaMins,
        }).catch((err) => console.error("[Chat] Hospital notification failed:", err));
      }

      // ── Step 7: Save emergency session to database ──
      try {
        await db.emergencySession.create({
          data: {
            patientLat,
            patientLng,
            patientAddress: resolvedAddress || null,
            voiceTranscript: message,
            detectedCondition: condition,
            severity,
            requiredSpecialty: specialty,
            aiConfidenceScore: confidence,
            hospitalName: rankedHospitals[0]?.name || null,
            hospitalLat: rankedHospitals[0]?.latitude || null,
            hospitalLng: rankedHospitals[0]?.longitude || null,
            hospitalPhone: rankedHospitals[0]?.phone || null,
            distanceKm: rankedHospitals[0]?.distanceKm || null,
            etaMins: rankedHospitals[0]?.etaMins || null,
          },
        });
      } catch (dbErr) {
        console.error("[Chat] Failed to save emergency session:", dbErr);
      }
    } else {
      // Non-emergency response
      if (!textResponse) {
        textResponse =
          "🩺 **SAVIFE HealthLink AI**\n\nI'm your emergency medical assistant. Describe your symptoms clearly — for example:\n\n• *\"My father has chest pain\"*\n• *\"Road accident, heavy bleeding\"*\n• *\"My child has high fever and seizures\"*\n\nI'll instantly find the nearest specialized hospital and dispatch an ambulance.";
      }
    }

    // ── Build response ──
    const recommendations = rankedHospitals.slice(0, 100).map((h) => ({
      id: h.id,
      name: h.name,
      address: h.address,
      phone: h.phone,
      latitude: h.latitude,
      longitude: h.longitude,
      distanceKm: h.distanceKm,
      etaMins: h.etaMins,
      rating: h.rating,
      reviewsCount: h.reviewsCount,
      specialty: h.specialties[0] || specialty,
      specialties: h.specialties,
      source: h.source,
      // Availability (null = unknown, omit in UI)
      doctorAvailable: h.doctorAvailable,
      doctorName: h.doctorName,
      icuBedsAvailable: h.icuBedsAvailable,
      emergencyBedsAvailable: h.emergencyBedsAvailable,
      ventilatorAvailable: h.ventilatorAvailable,
      bloodBankAvailable: h.bloodBankAvailable,
      traumaCentre: h.traumaCentre,
      operationTheatre: h.operationTheatre,
      is24x7: h.is24x7,
      // AI ranking
      aiScore: h.aiScore,
      aiConfidence: h.aiConfidence,
      rankReason: h.rankReason,
      // Display
      description: h.description,
      capacity: h.capacity,
      imageUrl: h.imageUrl,
      // Maps URLs
      directionsUrl: `https://www.google.com/maps/dir/?api=1&origin=${patientLat},${patientLng}&destination=${h.latitude},${h.longitude}&travelmode=driving`,
      mapsUrl: `https://www.google.com/maps?q=${h.latitude},${h.longitude}`,
    }));

    return NextResponse.json({
      isEmergency,
      reply: textResponse,
      condition,
      severity,
      requiredSpecialty: specialty,
      ambulanceType,
      confidence,
      recommendations,
      resolvedLat: resolvedAddress ? patientLat : null,
      resolvedLng: resolvedAddress ? patientLng : null,
      resolvedAddress,
      matchedKeywords: localDetection?.matchedKeywords || [],
    });
  } catch (err) {
    console.error("[Chat] Triage crash error:", err);
    return NextResponse.json(
      { error: "Triage processing failed" },
      { status: 500 }
    );
  }
}
