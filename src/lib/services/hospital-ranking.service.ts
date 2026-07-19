// ─── SAVIFE Hospital Ranking Service ────────────────────────────────
// AI-powered weighted scoring algorithm for hospital prioritization.
// Does NOT simply sort by distance — uses a 12-factor scoring matrix
// that adapts weights based on emergency severity.

import { DiscoveredHospital } from "./hospital-discovery.service";

export interface RankedHospital extends DiscoveredHospital {
  aiScore: number;         // 0–100 composite score
  aiConfidence: number;    // 0–100 confidence in this recommendation
  rankReason: string;      // Human-readable explanation
}

// ─── Weight Profiles by Severity ────────────────────────────────────
// Critical emergencies heavily weight ICU + specialty match
// Moderate cases weight distance + rating more
interface WeightProfile {
  specialtyMatch: number;
  inverseDistance: number;
  rating: number;
  doctorAvailability: number;
  icuBeds: number;
  emergencyDept: number;
  ventilator: number;
  bloodBank: number;
  inverseWaitTime: number;
  reviewCount: number;
  is24x7: number;
  traumaCenter: number;
}

const WEIGHT_PROFILES: Record<string, WeightProfile> = {
  critical: {
    specialtyMatch: 25,
    inverseDistance: 15,
    rating: 5,
    doctorAvailability: 15,
    icuBeds: 12,
    emergencyDept: 8,
    ventilator: 8,
    bloodBank: 3,
    inverseWaitTime: 2,
    reviewCount: 2,
    is24x7: 3,
    traumaCenter: 2,
  },
  high: {
    specialtyMatch: 20,
    inverseDistance: 18,
    rating: 8,
    doctorAvailability: 12,
    icuBeds: 8,
    emergencyDept: 8,
    ventilator: 5,
    bloodBank: 3,
    inverseWaitTime: 4,
    reviewCount: 5,
    is24x7: 5,
    traumaCenter: 4,
  },
  moderate: {
    specialtyMatch: 15,
    inverseDistance: 22,
    rating: 12,
    doctorAvailability: 10,
    icuBeds: 4,
    emergencyDept: 5,
    ventilator: 3,
    bloodBank: 2,
    inverseWaitTime: 6,
    reviewCount: 8,
    is24x7: 8,
    traumaCenter: 5,
  },
  low: {
    specialtyMatch: 10,
    inverseDistance: 25,
    rating: 18,
    doctorAvailability: 8,
    icuBeds: 2,
    emergencyDept: 3,
    ventilator: 1,
    bloodBank: 1,
    inverseWaitTime: 8,
    reviewCount: 12,
    is24x7: 7,
    traumaCenter: 5,
  },
};

/**
 * Rank hospitals using the AI-powered weighted scoring algorithm.
 * Returns sorted array with AI scores, confidence, and ranking reason.
 */
export function rankHospitals(
  hospitals: DiscoveredHospital[],
  requiredSpecialty: string,
  severity: "critical" | "high" | "moderate" | "low"
): RankedHospital[] {
  const weights = WEIGHT_PROFILES[severity] || WEIGHT_PROFILES.moderate;

  // Find max values for normalization
  const maxDistance = Math.max(...hospitals.map((h) => h.distanceKm), 1);
  const maxRating = 5.0;
  const maxReviews = Math.max(...hospitals.map((h) => h.reviewsCount), 1);
  const maxIcuBeds = Math.max(
    ...hospitals.map((h) => h.icuBedsAvailable || 0),
    1
  );
  const maxEmerBeds = Math.max(
    ...hospitals.map((h) => h.emergencyBedsAvailable || 0),
    1
  );

  const ranked: RankedHospital[] = hospitals.map((hospital) => {
    // ── Factor 1: Specialty Match (0 or 1) ──
    const specLower = requiredSpecialty.toLowerCase();
    const hasSpecialty = hospital.specialties.some(
      (s) =>
        s.toLowerCase().includes(specLower) ||
        specLower.includes(s.toLowerCase())
    );
    const specialtyScore = hasSpecialty ? 1.0 : 0.2;

    // ── Factor 2: Inverse Distance (closer = higher) ──
    const distanceScore = 1 - hospital.distanceKm / maxDistance;

    // ── Factor 3: Rating (normalized to 0–1) ──
    const ratingScore = hospital.rating / maxRating;

    // ── Factor 4: Doctor Availability (0 or 1) ──
    const doctorScore = hospital.doctorAvailable ? 1.0 : 0.0;

    // ── Factor 5: ICU Beds (normalized) ──
    const icuScore = (hospital.icuBedsAvailable || 0) / maxIcuBeds;

    // ── Factor 6: Emergency Dept (boolean) ──
    const emerScore = hospital.is24x7 ? 1.0 : 0.3;

    // ── Factor 7: Ventilator (boolean) ──
    const ventScore = hospital.ventilatorAvailable ? 1.0 : 0.0;

    // ── Factor 8: Blood Bank (boolean) ──
    const bloodScore = hospital.bloodBankAvailable ? 1.0 : 0.0;

    // ── Factor 9: Inverse Wait Time (simulated) ──
    const waitScore = 0.7 + Math.random() * 0.3; // Simulated until real API

    // ── Factor 10: Review Count (normalized) ──
    const reviewScore = hospital.reviewsCount / maxReviews;

    // ── Factor 11: 24x7 Availability ──
    const availScore = hospital.is24x7 ? 1.0 : 0.2;

    // ── Factor 12: Trauma Center ──
    const traumaScore = hospital.traumaCentre ? 1.0 : 0.0;

    // ── Compute Weighted Sum ──
    const rawScore =
      weights.specialtyMatch * specialtyScore +
      weights.inverseDistance * distanceScore +
      weights.rating * ratingScore +
      weights.doctorAvailability * doctorScore +
      weights.icuBeds * icuScore +
      weights.emergencyDept * emerScore +
      weights.ventilator * ventScore +
      weights.bloodBank * bloodScore +
      weights.inverseWaitTime * waitScore +
      weights.reviewCount * reviewScore +
      weights.is24x7 * availScore +
      weights.traumaCenter * traumaScore;

    // Normalize to 0–100
    const maxPossible = Object.values(weights).reduce((a, b) => a + b, 0);
    const aiScore = Math.round((rawScore / maxPossible) * 100);

    // Confidence based on data completeness
    let dataPoints = 0;
    let totalPoints = 12;
    if (hospital.specialties.length > 0) dataPoints++;
    if (hospital.distanceKm > 0) dataPoints++;
    if (hospital.rating > 0) dataPoints++;
    if (hospital.doctorAvailable !== null) dataPoints++;
    if (hospital.icuBedsAvailable !== null) dataPoints++;
    if (hospital.is24x7 !== null) dataPoints++;
    if (hospital.ventilatorAvailable !== null) dataPoints++;
    if (hospital.bloodBankAvailable !== null) dataPoints++;
    if (hospital.reviewsCount > 0) dataPoints++;
    if (hospital.traumaCentre !== null) dataPoints++;
    if (hospital.operationTheatre !== null) dataPoints++;
    if (hospital.emergencyBedsAvailable !== null) dataPoints++;
    const aiConfidence = Math.round((dataPoints / totalPoints) * 100);

    // Generate human-readable ranking reason
    const reasons: string[] = [];
    if (hasSpecialty) reasons.push(`${requiredSpecialty} specialist available`);
    if (hospital.distanceKm <= 5) reasons.push(`Only ${hospital.distanceKm} km away`);
    if (hospital.rating >= 4.5) reasons.push(`Highly rated (${hospital.rating}★)`);
    if (hospital.doctorAvailable) reasons.push("Doctor on duty now");
    if ((hospital.icuBedsAvailable || 0) >= 3) reasons.push(`${hospital.icuBedsAvailable} ICU beds free`);
    if (hospital.ventilatorAvailable) reasons.push("Ventilator available");
    if (hospital.bloodBankAvailable) reasons.push("Blood bank on-site");

    const rankReason =
      reasons.length > 0
        ? reasons.slice(0, 3).join(" • ")
        : "Emergency-capable healthcare facility";

    return {
      ...hospital,
      aiScore,
      aiConfidence,
      rankReason,
    };
  });

  // Sort by AI score descending
  ranked.sort((a, b) => b.aiScore - a.aiScore);

  return ranked;
}
