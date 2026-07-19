// ─── SAVIFE /api/hospitals/search — Hospital Search + Ranking ─────────
// Standalone hospital search with full AI ranking.
// Accepts lat, lng, specialty, severity, radius.

import { NextResponse } from "next/server";
import { discoverNearby } from "@/lib/services/hospital-discovery.service";
import { rankHospitals } from "@/lib/services/hospital-ranking.service";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const lat = parseFloat(searchParams.get("lat") || "28.4593");
    const lng = parseFloat(searchParams.get("lng") || "77.0726");
    const specialty = searchParams.get("specialty") || "Emergency Medicine";
    const severity = (searchParams.get("severity") || "moderate") as
      | "critical"
      | "high"
      | "moderate"
      | "low";
    const radius = parseFloat(searchParams.get("radius") || "30");

    // Discover hospitals from all sources
    const discovered = await discoverNearby(lat, lng, specialty, radius);

    // Rank using the 12-factor weighted algorithm
    const ranked = rankHospitals(discovered, specialty, severity);

    // Build response
    const results = ranked.slice(0, 100).map((h) => ({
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
      specialties: h.specialties,
      source: h.source,
      doctorAvailable: h.doctorAvailable,
      doctorName: h.doctorName,
      icuBedsAvailable: h.icuBedsAvailable,
      emergencyBedsAvailable: h.emergencyBedsAvailable,
      ventilatorAvailable: h.ventilatorAvailable,
      bloodBankAvailable: h.bloodBankAvailable,
      traumaCentre: h.traumaCentre,
      operationTheatre: h.operationTheatre,
      is24x7: h.is24x7,
      aiScore: h.aiScore,
      aiConfidence: h.aiConfidence,
      rankReason: h.rankReason,
      description: h.description,
      capacity: h.capacity,
      imageUrl: h.imageUrl,
      directionsUrl: `https://www.google.com/maps/dir/?api=1&origin=${lat},${lng}&destination=${h.latitude},${h.longitude}&travelmode=driving`,
    }));

    return NextResponse.json({
      totalFound: ranked.length,
      showing: results.length,
      specialty,
      severity,
      patientLat: lat,
      patientLng: lng,
      hospitals: results,
    });
  } catch (err) {
    console.error("[HospitalSearch] Search error:", err);
    return NextResponse.json(
      { error: "Hospital search failed" },
      { status: 500 }
    );
  }
}
