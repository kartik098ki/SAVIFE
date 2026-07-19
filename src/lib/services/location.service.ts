// ─── SAVIFE Location Service ────────────────────────────────────────
// All geolocation utilities: Haversine distance, pincode geocoding,
// reverse geocoding, and ETA calculation.

import { config } from "@/lib/config";

/**
 * Haversine formula — accurate great-circle distance between two GPS coordinates.
 * Returns distance in kilometers.
 */
export function haversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth's radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return parseFloat((R * c).toFixed(2));
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Estimate travel time in minutes based on distance.
 * Uses average urban driving speed with optional traffic multiplier.
 */
export function calculateETA(
  distanceKm: number,
  trafficFactor: number = 1.0
): number {
  // Average urban speed ~30 km/h in Indian cities + 2 min buffer
  const baseMinutes = (distanceKm / 30) * 60;
  return Math.max(1, Math.ceil(baseMinutes * trafficFactor + 2));
}

/**
 * Geocode a 6-digit Indian pincode to coordinates using api.data.gov.in.
 * Returns { lat, lng, address } or null if not found.
 */
export async function geocodePincode(
  pincode: string
): Promise<{ lat: number; lng: number; address: string } | null> {
  try {
    const url = `${config.pincode.baseUrl}?api-key=${config.pincode.apiKey}&format=json&filters[pincode]=${pincode}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;

    const data = await res.json();
    const record = data.records?.[0];
    if (!record) return null;

    const lat = parseFloat(record.latitude);
    const lng = parseFloat(record.longitude);
    if (isNaN(lat) || isNaN(lng) || record.latitude === "NA") return null;

    const office = record.officename || `Pincode ${pincode}`;
    const district = record.district || "";
    const state = record.statename || "";
    const address = [office, district, state].filter(Boolean).join(", ");

    return { lat, lng, address };
  } catch (err) {
    console.error("[LocationService] Pincode geocoding failed:", err);
    return null;
  }
}

/**
 * Reverse geocode coordinates to a human-readable address via Nominatim.
 */
export async function reverseGeocode(
  lat: number,
  lng: number
): Promise<string> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (!res.ok) return "Unknown Location";

    const data = await res.json();
    const addr = data.address || {};
    const street =
      addr.road || addr.suburb || addr.neighbourhood || addr.hamlet || "";
    const city =
      addr.city || addr.town || addr.county || addr.state_district || "";
    return [street, city].filter(Boolean).join(", ") || "Unknown Location";
  } catch {
    return "Unknown Location";
  }
}

/**
 * Extract a 6-digit pincode from freeform text.
 */
export function extractPincode(text: string): string | null {
  const match = text.match(/\b\d{6}\b/);
  return match ? match[0] : null;
}
