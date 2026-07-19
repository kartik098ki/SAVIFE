// ─── SAVIFE /api/emergency/history — Emergency Records Endpoint ──────

import { NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET: Retrieve past emergency sessions
export async function GET() {
  try {
    const sessions = await db.emergencySession.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return NextResponse.json({ sessions });
  } catch (err) {
    console.error("[EmergencyHistory] Fetch error:", err);
    return NextResponse.json(
      { error: "Failed to fetch emergency history" },
      { status: 500 }
    );
  }
}

// POST: Manually create/update an emergency session record
export async function POST(request: Request) {
  try {
    const body = await request.json();

    const session = await db.emergencySession.create({
      data: {
        patientLat: body.patientLat || 0,
        patientLng: body.patientLng || 0,
        patientAddress: body.patientAddress || null,
        voiceTranscript: body.voiceTranscript || null,
        detectedCondition: body.detectedCondition || null,
        severity: body.severity || null,
        requiredSpecialty: body.requiredSpecialty || null,
        aiConfidenceScore: body.aiConfidenceScore || null,
        hospitalName: body.hospitalName || null,
        hospitalLat: body.hospitalLat || null,
        hospitalLng: body.hospitalLng || null,
        hospitalPhone: body.hospitalPhone || null,
        distanceKm: body.distanceKm || null,
        etaMins: body.etaMins || null,
        ambulanceBookingId: body.ambulanceBookingId || null,
      },
    });

    return NextResponse.json({ success: true, session });
  } catch (err) {
    console.error("[EmergencyHistory] Create error:", err);
    return NextResponse.json(
      { error: "Failed to create emergency record" },
      { status: 500 }
    );
  }
}
