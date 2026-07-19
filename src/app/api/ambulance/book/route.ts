// ─── SAVIFE /api/ambulance/book — Ambulance Booking Endpoint ─────────

import { NextResponse } from "next/server";
import { requestAmbulance } from "@/lib/services/ambulance.service";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      pickupLat,
      pickupLng,
      pickupAddress,
      hospitalName,
      hospitalLat,
      hospitalLng,
      severity,
      requiredType,
    } = body;

    if (!pickupLat || !pickupLng || !hospitalLat || !hospitalLng) {
      return NextResponse.json(
        { error: "Pickup and hospital coordinates are required" },
        { status: 400 }
      );
    }

    const booking = await requestAmbulance({
      pickupLat,
      pickupLng,
      pickupAddress: pickupAddress || "GPS coordinates",
      hospitalName: hospitalName || "Nearest Hospital",
      hospitalLat,
      hospitalLng,
      severity: severity || "high",
      requiredType: requiredType || "als",
    });

    return NextResponse.json({
      success: true,
      booking,
    });
  } catch (err) {
    console.error("[AmbulanceBook] Booking error:", err);
    return NextResponse.json(
      { error: "Ambulance booking failed" },
      { status: 500 }
    );
  }
}
