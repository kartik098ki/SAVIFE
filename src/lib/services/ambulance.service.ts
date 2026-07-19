// ─── SAVIFE Ambulance Service ────────────────────────────────────────
// Ambulance booking and tracking state machine.
// Designed with an AmbulanceProvider interface so a real ambulance API
// can be plugged in later without changing the API routes.

import { db } from "@/lib/db";

export interface AmbulanceBookingRequest {
  pickupLat: number;
  pickupLng: number;
  pickupAddress: string;
  hospitalName: string;
  hospitalLat: number;
  hospitalLng: number;
  severity: string;
  requiredType: "icu_mobile" | "als" | "basic";
}

export interface AmbulanceBookingResponse {
  bookingId: string;
  status: string;
  driverName: string;
  driverPhone: string;
  vehicleNumber: string;
  vehicleType: string;
  etaMinutes: number;
  distanceKm: number;
  currentLat: number;
  currentLng: number;
}

export interface AmbulanceTrackingResponse {
  bookingId: string;
  status: string;
  currentLat: number;
  currentLng: number;
  distanceRemaining: number;
  etaRemaining: number;
  driverName: string;
  driverPhone: string;
  vehicleNumber: string;
  hospitalName: string;
}

// Simulated driver pool — replace with real API integration
const DRIVER_POOL = [
  { name: "Rajesh Kumar", phone: "+919876543210", vehicle: "DL01AB1234", type: "icu_mobile" },
  { name: "Sunil Sharma", phone: "+919876543211", vehicle: "HR26DK7890", type: "als" },
  { name: "Arun Verma", phone: "+919876543212", vehicle: "DL02CD5678", type: "basic" },
  { name: "Vijay Singh", phone: "+919876543213", vehicle: "HR55EF3456", type: "icu_mobile" },
  { name: "Manoj Yadav", phone: "+919876543214", vehicle: "DL03GH9012", type: "als" },
];

/**
 * Request an ambulance booking.
 * Creates a database record and returns simulated driver assignment.
 * In production, this would call a real ambulance dispatch API.
 */
export async function requestAmbulance(
  req: AmbulanceBookingRequest
): Promise<AmbulanceBookingResponse> {
  // Select a driver based on required vehicle type
  const matchedDrivers = DRIVER_POOL.filter((d) => d.type === req.requiredType);
  const driver =
    matchedDrivers.length > 0
      ? matchedDrivers[Math.floor(Math.random() * matchedDrivers.length)]
      : DRIVER_POOL[0];

  // Calculate simulated distance & ETA
  const distanceKm = parseFloat(
    (
      Math.sqrt(
        Math.pow((req.hospitalLat - req.pickupLat) * 111, 2) +
          Math.pow((req.hospitalLng - req.pickupLng) * 98, 2)
      )
    ).toFixed(1)
  );
  const etaMinutes = Math.max(3, Math.ceil(distanceKm * 1.8 + 2));

  // Simulate ambulance starting position (near pickup but offset slightly)
  const startLat = req.pickupLat + (Math.random() - 0.5) * 0.02;
  const startLng = req.pickupLng + (Math.random() - 0.5) * 0.02;

  // Save to database
  const booking = await db.ambulanceBooking.create({
    data: {
      pickupLat: req.pickupLat,
      pickupLng: req.pickupLng,
      pickupAddress: req.pickupAddress,
      hospitalName: req.hospitalName,
      hospitalLat: req.hospitalLat,
      hospitalLng: req.hospitalLng,
      driverName: driver.name,
      driverPhone: driver.phone,
      vehicleNumber: driver.vehicle,
      vehicleType: req.requiredType,
      status: "dispatched",
      currentLat: startLat,
      currentLng: startLng,
      distanceRemaining: distanceKm,
      etaRemaining: etaMinutes,
    },
  });

  return {
    bookingId: booking.id,
    status: "dispatched",
    driverName: driver.name,
    driverPhone: driver.phone,
    vehicleNumber: driver.vehicle,
    vehicleType: req.requiredType,
    etaMinutes,
    distanceKm,
    currentLat: startLat,
    currentLng: startLng,
  };
}

/**
 * Get real-time tracking status for an ambulance booking.
 * Simulates movement toward the pickup location.
 * In production, this would query a real GPS tracking API.
 */
export async function getTrackingStatus(
  bookingId: string
): Promise<AmbulanceTrackingResponse | null> {
  const booking = await db.ambulanceBooking.findUnique({
    where: { id: bookingId },
  });

  if (!booking) return null;

  // Simulate movement: reduce distance and ETA
  const elapsedSinceCreation =
    (Date.now() - booking.createdAt.getTime()) / 1000;
  const totalExpectedSeconds = (booking.etaRemaining || 10) * 60;
  const progress = Math.min(1, elapsedSinceCreation / totalExpectedSeconds);

  // Interpolate position toward pickup
  const currentLat =
    (booking.currentLat || booking.pickupLat) +
    (booking.pickupLat - (booking.currentLat || booking.pickupLat)) * progress;
  const currentLng =
    (booking.currentLng || booking.pickupLng) +
    (booking.pickupLng - (booking.currentLng || booking.pickupLng)) * progress;

  const distanceRemaining = parseFloat(
    ((booking.distanceRemaining || 5) * (1 - progress)).toFixed(1)
  );
  const etaRemaining = Math.max(
    0,
    Math.ceil((booking.etaRemaining || 10) * (1 - progress))
  );

  // Update status if arrived
  let status = booking.status;
  if (progress >= 0.95) {
    status = "arrived";
    await db.ambulanceBooking.update({
      where: { id: bookingId },
      data: { status: "arrived" },
    });
  } else if (progress > 0) {
    status = "en_route";
  }

  return {
    bookingId: booking.id,
    status,
    currentLat,
    currentLng,
    distanceRemaining,
    etaRemaining,
    driverName: booking.driverName || "Driver",
    driverPhone: booking.driverPhone || "",
    vehicleNumber: booking.vehicleNumber || "",
    hospitalName: booking.hospitalName || "",
  };
}

/**
 * Cancel an ambulance booking.
 */
export async function cancelBooking(bookingId: string): Promise<boolean> {
  try {
    await db.ambulanceBooking.update({
      where: { id: bookingId },
      data: { status: "cancelled" },
    });
    return true;
  } catch {
    return false;
  }
}
