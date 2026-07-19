// ─── SAVIFE Notification Service ────────────────────────────────────
// Notification dispatch stubs. Logs to console now, sends FCM/SMS
// when Firebase keys are configured. Designed to be pluggable.

import { config } from "@/lib/config";

export interface EmergencyNotification {
  hospitalName: string;
  hospitalPhone: string;
  patientCondition: string;
  severity: string;
  patientLat: number;
  patientLng: number;
  patientAddress: string;
  etaMins: number;
}

/**
 * Notify a hospital about an incoming emergency patient.
 * Currently logs to console. When Firebase is configured, sends push notification.
 */
export async function notifyHospital(
  notification: EmergencyNotification
): Promise<{ sent: boolean; method: string }> {
  const summary = `
[SAVIFE Emergency Alert]
Condition: ${notification.patientCondition}
Severity: ${notification.severity}
Patient Location: ${notification.patientLat}, ${notification.patientLng}
Address: ${notification.patientAddress}
ETA: ${notification.etaMins} minutes
Hospital: ${notification.hospitalName}
`.trim();

  if (config.firebase.enabled) {
    // Send via Firebase Cloud Messaging
    try {
      await fetch(
        `https://fcm.googleapis.com/v1/projects/${config.firebase.projectId}/messages:send`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${config.firebase.serverKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            message: {
              topic: "hospital-alerts",
              notification: {
                title: `🚨 Emergency: ${notification.patientCondition}`,
                body: `Patient arriving in ${notification.etaMins} mins. Severity: ${notification.severity}`,
              },
              data: {
                type: "emergency_alert",
                condition: notification.patientCondition,
                severity: notification.severity,
                lat: String(notification.patientLat),
                lng: String(notification.patientLng),
              },
            },
          }),
        }
      );
      console.log("[NotificationService] FCM notification sent to hospital");
      return { sent: true, method: "fcm" };
    } catch (err) {
      console.error("[NotificationService] FCM send failed:", err);
    }
  }

  // Fallback: log to console
  console.log("[NotificationService] Hospital notification (console):");
  console.log(summary);
  return { sent: true, method: "console" };
}

/**
 * Notify emergency contacts about an emergency.
 */
export async function notifyEmergencyContacts(
  contacts: { name: string; phone: string }[],
  emergencyData: {
    condition: string;
    severity: string;
    hospitalName: string;
    patientLat: number;
    patientLng: number;
  }
): Promise<{ notifiedCount: number; method: string }> {
  const mapsLink = `https://www.google.com/maps?q=${emergencyData.patientLat},${emergencyData.patientLng}`;
  const message = `🚨 SAVIFE Emergency Alert: ${emergencyData.condition} (${emergencyData.severity}). Hospital: ${emergencyData.hospitalName}. Live location: ${mapsLink}`;

  for (const contact of contacts) {
    console.log(
      `[NotificationService] Notifying ${contact.name} (${contact.phone}): ${message}`
    );
    // In production: send SMS via Twilio, Firebase, or Indian SMS gateway
  }

  return { notifiedCount: contacts.length, method: "console" };
}

/**
 * Generate a shareable emergency location link.
 */
export function generateShareableLink(
  patientLat: number,
  patientLng: number,
  hospitalName: string,
  hospitalLat: number,
  hospitalLng: number
): {
  mapsUrl: string;
  directionsUrl: string;
  shareText: string;
} {
  return {
    mapsUrl: `https://www.google.com/maps?q=${patientLat},${patientLng}`,
    directionsUrl: `https://www.google.com/maps/dir/?api=1&origin=${patientLat},${patientLng}&destination=${hospitalLat},${hospitalLng}&travelmode=driving`,
    shareText: `🚨 Emergency! Patient at ${patientLat.toFixed(6)}, ${patientLng.toFixed(6)}. Heading to ${hospitalName}. Track: https://www.google.com/maps/dir/?api=1&origin=${patientLat},${patientLng}&destination=${hospitalLat},${hospitalLng}`,
  };
}
