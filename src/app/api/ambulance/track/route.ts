// ─── SAVIFE /api/ambulance/track — Ambulance Tracking Endpoint ───────

import { NextResponse } from "next/server";
import { getTrackingStatus, cancelBooking } from "@/lib/services/ambulance.service";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const bookingId = searchParams.get("bookingId");

    if (!bookingId) {
      return NextResponse.json(
        { error: "bookingId query parameter is required" },
        { status: 400 }
      );
    }

    const tracking = await getTrackingStatus(bookingId);
    if (!tracking) {
      return NextResponse.json(
        { error: "Booking not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ tracking });
  } catch (err) {
    console.error("[AmbulanceTrack] Tracking error:", err);
    return NextResponse.json(
      { error: "Tracking failed" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const bookingId = searchParams.get("bookingId");

    if (!bookingId) {
      return NextResponse.json(
        { error: "bookingId query parameter is required" },
        { status: 400 }
      );
    }

    const cancelled = await cancelBooking(bookingId);
    return NextResponse.json({ success: cancelled });
  } catch (err) {
    console.error("[AmbulanceTrack] Cancellation error:", err);
    return NextResponse.json(
      { error: "Cancellation failed" },
      { status: 500 }
    );
  }
}
