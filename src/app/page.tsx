"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  Navigation, Clock, Phone, AlertTriangle, Send, X, Star, Heart,
  Activity, Check, MapPin, Volume2, VolumeX, Mic, MicOff,
  RefreshCw, Sparkles, HelpCircle, Map, Copy, Share2, Shield, HeartPulse, ExternalLink,
  ChevronRight, ChevronDown, MessageSquare, AlertCircle, Info, Compass,
  Stethoscope, Syringe, Droplets, Zap, Brain, Wind, Baby, Flame, Bug,
  Thermometer, ShieldAlert, Truck
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";

// ─── Types ──────────────────────────────────────────────────────────
interface Hospital {
  id: string;
  name: string;
  address: string;
  phone: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
  etaMins: number;
  rating: number;
  reviewsCount: number;
  specialty: string;
  specialties: string[];
  source: string;
  doctorAvailable: boolean | null;
  doctorName: string | null;
  icuBedsAvailable: number | null;
  emergencyBedsAvailable: number | null;
  ventilatorAvailable: boolean | null;
  bloodBankAvailable: boolean | null;
  traumaCentre: boolean | null;
  operationTheatre: boolean | null;
  is24x7: boolean | null;
  aiScore: number;
  aiConfidence: number;
  rankReason: string;
  description: string;
  capacity: number | null;
  imageUrl: string;
  directionsUrl: string;
  mapsUrl: string;
}

interface AmbulanceBooking {
  bookingId: string;
  driverName: string;
  driverPhone: string;
  vehicleNumber: string;
  vehicleType: string;
  etaMinutes: number;
  distanceKm: number;
  currentLat: number;
  currentLng: number;
  status: string;
}

// ─── Main Component ─────────────────────────────────────────────────
export default function HomePage() {
  // ── Splash & Permissions ──
  const [showSplash, setShowSplash] = useState(true);
  const [showPermissions, setShowPermissions] = useState(false);
  const [permMic, setPermMic] = useState<"pending" | "granted" | "denied">("pending");
  const [permLoc, setPermLoc] = useState<"pending" | "granted" | "denied">("pending");
  const [permNotif, setPermNotif] = useState<"pending" | "granted" | "denied">("pending");

  // ── Screen Navigation ──
  const [activeScreen, setActiveScreen] = useState<"dashboard" | "tracking">("dashboard");
  const [trackingTab, setTrackingTab] = useState<"vector" | "satellite">("satellite");

  // ── Orb State ──
  const [orbState, setOrbState] = useState<"idle" | "listening" | "processing" | "success">("idle");
  const [speechText, setSpeechText] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const recognitionRef = useRef<any>(null);

  // ── Text Input Fallback ──
  const [textMode, setTextMode] = useState(false);
  const [manualInput, setManualInput] = useState("");

  // ── Patient Location ──
  const [patientLat, setPatientLat] = useState(28.4593);
  const [patientLng, setPatientLng] = useState(77.0726);
  const [patientAddress, setPatientAddress] = useState("Locating...");

  // ── Triage Results ──
  const [triageText, setTriageText] = useState("");
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [emergencyDept, setEmergencyDept] = useState("");
  const [severity, setSeverity] = useState("");
  const [condition, setCondition] = useState("");
  const [isEmergencyDetected, setIsEmergencyDetected] = useState(false);

  // ── Ambulance Tracking ──
  const [selectedHospital, setSelectedHospital] = useState<Hospital | null>(null);
  const [ambulanceBooking, setAmbulanceBooking] = useState<AmbulanceBooking | null>(null);
  const [bookingState, setBookingState] = useState<"idle" | "requesting" | "dispatched" | "arrived">("idle");
  const [driveProgress, setDriveProgress] = useState(0);
  const [sirenMuted, setSirenMuted] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const trackingIntervalRef = useRef<any>(null);

  // ── Siren Audio ──
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sirenRef = useRef<any>(null);

  // ── Geocoding / Location Changer ──
  const [showLocationSearch, setShowLocationSearch] = useState(false);
  const [locationQuery, setLocationQuery] = useState("");
  const [locationResults, setLocationResults] = useState<any[]>([]);
  const [locationSearching, setLocationSearching] = useState(false);

  const handleLocationSearch = async (val: string) => {
    setLocationQuery(val);
    if (val.trim().length < 3) {
      setLocationResults([]);
      return;
    }
    setLocationSearching(true);
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(val)}&countrycodes=in&limit=5`);
      if (res.ok) {
        const data = await res.json();
        setLocationResults(data || []);
      }
    } catch (err) {
      console.error(err);
    }
    setLocationSearching(false);
  };

  const handleSelectLocation = async (item: any) => {
    const lat = parseFloat(item.lat);
    const lon = parseFloat(item.lon);
    if (!isNaN(lat) && !isNaN(lon)) {
      setPatientLat(lat);
      setPatientLng(lon);
      const name = item.display_name.split(",")[0] + ", " + (item.display_name.split(",")[1] || "").trim();
      setPatientAddress(name);
      setShowLocationSearch(false);
      setLocationQuery("");
      setLocationResults([]);
      showToast("Location updated successfully!");

      if (hospitals.length > 0) {
        setOrbState("processing");
        try {
          const spec = emergencyDept || "Emergency Medicine";
          const sev = severity || "high";
          const res = await fetch(`/api/hospitals/search?lat=${lat}&lng=${lon}&specialty=${spec}&severity=${sev}&radius=30`);
          if (res.ok) {
            const data = await res.json();
            setHospitals(data.hospitals || []);
            setOrbState("success");
          }
        } catch (err) {
          console.error("Failed to update hospital coordinates:", err);
          setOrbState("success");
        }
      }
    }
  };

  // ═══════════════════════════════════════════════════════════════════
  // LIFECYCLE: Splash → Permissions → Dashboard
  // ═══════════════════════════════════════════════════════════════════

  useEffect(() => {
    const t = setTimeout(() => {
      setShowSplash(false);
      setShowPermissions(true);
    }, 3200);
    return () => clearTimeout(t);
  }, []);

  // Viewport lock
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "viewport";
    meta.content = "width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no";
    document.getElementsByTagName("head")[0].appendChild(meta);
  }, []);

  // Auto-fetch location if permission is already granted
  useEffect(() => {
    if (typeof window !== "undefined" && navigator.geolocation) {
      if (navigator.permissions && navigator.permissions.query) {
        navigator.permissions.query({ name: "geolocation" }).then((res) => {
          if (res.state === "granted") {
            setPermLoc("granted");
            requestLocPermission();
          }
        }).catch(() => {});
      } else {
        requestLocPermission();
      }
    }
  }, []);

  // ═══════════════════════════════════════════════════════════════════
  // PERMISSIONS
  // ═══════════════════════════════════════════════════════════════════

  const requestMicPermission = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setPermMic("granted");
    } catch {
      setPermMic("denied");
    }
  };

  const requestLocPermission = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          setPermLoc("granted");
          setPatientLat(pos.coords.latitude);
          setPatientLng(pos.coords.longitude);
          // Reverse geocode
          try {
            const res = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${pos.coords.latitude}&lon=${pos.coords.longitude}&zoom=18&addressdetails=1`
            );
            if (res.ok) {
              const data = await res.json();
              const a = data.address || {};
              const street = a.road || a.suburb || a.neighbourhood || "";
              const city = a.city || a.town || a.county || "";
              setPatientAddress([street, city].filter(Boolean).join(", ") || "Current Location");
            }
          } catch {
            setPatientAddress("Current Location");
          }
        },
        () => setPermLoc("denied"),
        { enableHighAccuracy: true, timeout: 10000 }
      );
    } else {
      setPermLoc("denied");
    }
  };

  const requestNotifPermission = async () => {
    if ("Notification" in window) {
      const result = await Notification.requestPermission();
      setPermNotif(result === "granted" ? "granted" : "denied");
    } else {
      setPermNotif("denied");
    }
  };

  const handleGrantAll = async () => {
    await requestMicPermission();
    requestLocPermission();
    await requestNotifPermission();
  };

  const dismissPermissions = () => {
    setShowPermissions(false);
    // If location wasn't granted yet, try fetching with defaults
    if (permLoc !== "granted") {
      requestLocPermission();
    }
  };

  const allPermissionsHandled = permMic !== "pending" && permLoc !== "pending" && permNotif !== "pending";

  // ═══════════════════════════════════════════════════════════════════
  // SPEECH RECOGNITION
  // ═══════════════════════════════════════════════════════════════════

  useEffect(() => {
    if (typeof window !== "undefined") {
      const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SR) {
        const rec = new SR();
        rec.continuous = false;
        rec.interimResults = true;
        rec.lang = "en-IN";
        rec.onstart = () => setOrbState("listening");
        rec.onresult = (ev: any) => {
          let transcript = "";
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            transcript += ev.results[i][0].transcript;
          }
          setSpeechText(transcript);
          if (ev.results[ev.results.length - 1].isFinal) {
            rec.stop();
            submitToApi(transcript);
          }
        };
        rec.onerror = () => setOrbState("idle");
        recognitionRef.current = rec;
      }
    }
    return () => {
      stopSiren();
      if (trackingIntervalRef.current) clearInterval(trackingIntervalRef.current);
    };
  }, [patientLat, patientLng]);

  // ═══════════════════════════════════════════════════════════════════
  // TOAST
  // ═══════════════════════════════════════════════════════════════════

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 2500);
  };

  // ═══════════════════════════════════════════════════════════════════
  // SIREN
  // ═══════════════════════════════════════════════════════════════════

  const playSiren = () => {
    if (sirenMuted) return;
    try {
      if (!audioCtxRef.current) audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.type = "sine"; gain.gain.setValueAtTime(0.03, ctx.currentTime);
      osc.frequency.setValueAtTime(700, ctx.currentTime); osc.start();
      let toggle = false;
      sirenRef.current = setInterval(() => { toggle = !toggle; osc.frequency.setValueAtTime(toggle ? 950 : 700, ctx.currentTime); }, 450);
      setTimeout(() => { clearInterval(sirenRef.current); osc.stop(); }, 5000);
    } catch {}
  };

  const stopSiren = () => { if (sirenRef.current) clearInterval(sirenRef.current); };

  // ═══════════════════════════════════════════════════════════════════
  // SPEECH OUTPUT
  // ═══════════════════════════════════════════════════════════════════

  const speak = (text: string) => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      const clean = text.replace(/🚨|🆘|🏥|⭐|✦|❌/g, "").replace(/\*\*/g, "").replace(/\n/g, ". ");
      const u = new SpeechSynthesisUtterance(clean);
      u.rate = 1.05; u.pitch = 1.0;
      window.speechSynthesis.speak(u);
    }
  };

  // ═══════════════════════════════════════════════════════════════════
  // ORB CLICK HANDLER
  // ═══════════════════════════════════════════════════════════════════

  const handleOrbClick = () => {
    if (orbState === "listening") {
      recognitionRef.current?.stop();
      setOrbState("idle");
      if (speechText.trim()) submitToApi(speechText);
    } else {
      window.speechSynthesis?.cancel();
      setSpeechText(""); setHospitals([]); setTriageText("");
      setIsEmergencyDetected(false); setOrbState("listening");
      try { recognitionRef.current?.start(); } catch {}
    }
  };

  // ═══════════════════════════════════════════════════════════════════
  // API CALL: /api/chat
  // ═══════════════════════════════════════════════════════════════════

  const submitToApi = async (text: string) => {
    if (!text.trim() || chatLoading) return;
    setChatLoading(true); setOrbState("processing");
    let success = false;

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, latitude: patientLat, longitude: patientLng }),
        signal: AbortSignal.timeout(5000),
      });

      if (res.ok) {
        const data = await res.json();
        setTriageText(data.reply || "");
        setHospitals(data.recommendations || []);
        setEmergencyDept(data.requiredSpecialty || "");
        setSeverity(data.severity || "");
        setCondition(data.condition || "");
        
        const showResults = data.isEmergency || (data.recommendations && data.recommendations.length > 0);
        setIsEmergencyDetected(showResults);
        if (data.resolvedLat) { setPatientLat(data.resolvedLat); setPatientLng(data.resolvedLng); }
        if (data.resolvedAddress) setPatientAddress(data.resolvedAddress);
        setOrbState(showResults ? "success" : "idle");
        speak(data.reply || "");
        success = true;
      }
    } catch (err) {
      console.error("Primary chat route failed, attempting direct search fallback:", err);
    }

    if (!success) {
      // Direct database discovery fallback (bypasses Gemini if timed out)
      try {
        const lower = text.toLowerCase();
        let spec = "Emergency Medicine";
        let sev = "moderate";
        let cond = "General Medical Emergency";

        if (lower.includes("heart") || lower.includes("chest") || lower.includes("cardiac") || lower.includes("sweat")) {
          spec = "Cardiology"; sev = "critical"; cond = "Cardiac Emergency";
        } else if (lower.includes("stroke") || lower.includes("paralysis") || lower.includes("droop") || lower.includes("speech")) {
          spec = "Neurology"; sev = "critical"; cond = "Neurological Emergency";
        } else if (lower.includes("accident") || lower.includes("fracture") || lower.includes("broken") || lower.includes("trauma") || lower.includes("bleeding")) {
          spec = "Trauma Center"; sev = "critical"; cond = "Trauma Emergency";
        } else if (lower.includes("breathe") || lower.includes("breathing") || lower.includes("asthma") || lower.includes("saas")) {
          spec = "Pulmonology"; sev = "critical"; cond = "Respiratory Emergency";
        } else if (lower.includes("baby") || lower.includes("child") || lower.includes("infant") || lower.includes("kid")) {
          spec = "Pediatrics"; sev = "high"; cond = "Pediatric Emergency";
        } else if (lower.includes("pregnan") || lower.includes("deliver") || lower.includes("labor")) {
          spec = "Obstetrics & Gynecology"; sev = "high"; cond = "Obstetric Emergency";
        }

        const res = await fetch(`/api/hospitals/search?lat=${patientLat}&lng=${patientLng}&specialty=${spec}&severity=${sev}&radius=30`);
        if (res.ok) {
          const data = await res.json();
          const list = data.hospitals || [];
          setHospitals(list);
          setEmergencyDept(spec);
          setSeverity(sev);
          setCondition(cond);
          
          let triageMsg = `🆘 **Emergency Fallback Activated**\n\nI have matched **${list.length} nearby hospitals** specializing in **${spec}**.\n\n🏥 **Nearest Match**: **${list[0]?.name || "Hospital"}** is located **${list[0]?.distanceKm || 3} km** away (approx. **${list[0]?.etaMins || 8} mins** travel time).`;
          setTriageText(triageMsg);
          setIsEmergencyDetected(true);
          setOrbState("success");
          speak(triageMsg);
          success = true;
        }
      } catch (fallbackErr) {
        console.error("Direct fallback search failed:", fallbackErr);
      }
    }

    if (!success) {
      setOrbState("idle");
      showToast("Unable to process request. Please try typing.");
    }
    setChatLoading(false);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    setSpeechText(manualInput);
    submitToApi(manualInput);
    setManualInput(""); setTextMode(false);
  };

  const resetAll = () => {
    recognitionRef.current?.stop();
    window.speechSynthesis?.cancel();
    setOrbState("idle"); setSpeechText(""); setHospitals([]);
    setEmergencyDept(""); setTriageText(""); setManualInput("");
    setTextMode(false); setIsEmergencyDetected(false);
    setCondition(""); setSeverity("");
  };

  // ═══════════════════════════════════════════════════════════════════
  // AMBULANCE BOOKING via /api/ambulance/book
  // ═══════════════════════════════════════════════════════════════════

  const startAmbulanceTracking = (hosp: Hospital) => {
    window.speechSynthesis?.cancel();
    setSelectedHospital(hosp);
    setBookingState("idle");
    setAmbulanceBooking(null);
    setDriveProgress(0);
    setTrackingTab("satellite");
    setActiveScreen("tracking");
  };

  const handleConfirmAmbulance = async () => {
    if (!selectedHospital) return;
    setBookingState("requesting");
    playSiren();

    try {
      const res = await fetch("/api/ambulance/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pickupLat: patientLat, pickupLng: patientLng,
          pickupAddress: patientAddress,
          hospitalName: selectedHospital.name,
          hospitalLat: selectedHospital.latitude,
          hospitalLng: selectedHospital.longitude,
          severity: severity || "high",
          requiredType: "als",
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setAmbulanceBooking(data.booking);
        setBookingState("dispatched");

        // Poll tracking API
        const bookingId = data.booking.bookingId;
        trackingIntervalRef.current = setInterval(async () => {
          try {
            const trackRes = await fetch(`/api/ambulance/track?bookingId=${bookingId}`);
            if (trackRes.ok) {
              const trackData = await trackRes.json();
              const t = trackData.tracking;
              setAmbulanceBooking((prev) => prev ? { ...prev, ...t } : prev);
              const progress = t.status === "arrived" ? 100 : Math.min(95, 100 - (t.distanceRemaining / (selectedHospital.distanceKm || 5)) * 100);
              setDriveProgress(Math.max(0, progress));
              if (t.status === "arrived") {
                clearInterval(trackingIntervalRef.current);
                setBookingState("arrived");
              }
            }
          } catch {}
        }, 3000);
      } else {
        setBookingState("idle");
        showToast("Booking failed. Please try again.");
      }
    } catch {
      setBookingState("idle");
      showToast("Connection error. Please try again.");
    }
  };

  const cancelAmbulance = async () => {
    if (ambulanceBooking?.bookingId) {
      await fetch(`/api/ambulance/track?bookingId=${ambulanceBooking.bookingId}`, { method: "DELETE" }).catch(() => {});
    }
    if (trackingIntervalRef.current) clearInterval(trackingIntervalRef.current);
    setBookingState("idle"); setActiveScreen("dashboard"); stopSiren();
  };

  // ── SVG Map coordinates ──
  const pX = 70, pY = 230, hX = 280, hY = 70;
  const aX = pX + (hX - pX) * (driveProgress / 100);
  const aY = pY + (hY - pY) * (driveProgress / 100);

  // ── Severity badge color ──
  const sevColor = severity === "critical" ? "bg-red-600" : severity === "high" ? "bg-orange-500" : severity === "moderate" ? "bg-yellow-500" : "bg-blue-500";

  // ═══════════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════════

  return (
    <div className="w-full h-screen h-[100dvh] bg-[#F3F4F6] flex items-center justify-center text-slate-800 font-sans overflow-hidden select-none relative">

      {/* Toast */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
            className="absolute top-6 z-[60] bg-[#0C831F] text-white px-4 py-2 rounded-xl text-xs font-black shadow-lg">{toastMessage}</motion.div>
        )}
      </AnimatePresence>

      {/* ═════ SPLASH ═════ */}
      <AnimatePresence>
        {showSplash && (
          <motion.div exit={{ opacity: 0 }} transition={{ duration: 0.6 }}
            className="absolute inset-0 bg-[#FFE043] z-[60] flex flex-col items-center justify-center text-slate-900">
            <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: [0.8, 1.1, 1], opacity: 1 }}
              transition={{ duration: 1.2, repeat: Infinity, repeatType: "reverse" }}
              className="w-20 h-20 bg-white rounded-full shadow-lg flex items-center justify-center border-4 border-[#0C831F]">
              <HeartPulse className="w-10 h-10 text-[#0C831F]" />
            </motion.div>
            <motion.h1 initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.6 }}
              className="text-3xl font-black tracking-tight text-slate-950 mt-5">SAVIFE</motion.h1>
            <motion.div initial={{ width: 0 }} animate={{ width: 50 }} transition={{ delay: 0.8, duration: 0.6 }}
              className="h-1 bg-[#0C831F] rounded-full mt-2.5" />
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 0.8 }} transition={{ delay: 1.2, duration: 0.6 }}
              className="text-[10px] font-black uppercase tracking-widest text-slate-800 mt-2.5">Every Second Saves a Life</motion.p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═════ PERMISSION MODAL ═════ */}
      <AnimatePresence>
        {showPermissions && !showSplash && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/50 z-[55] flex items-center justify-center p-6">
            <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }}
              className="bg-white rounded-3xl p-6 w-full max-w-sm shadow-2xl">
              <div className="text-center mb-5">
                <div className="w-14 h-14 bg-[#FFE043] rounded-full flex items-center justify-center mx-auto mb-3">
                  <Shield className="w-7 h-7 text-[#0C831F]" />
                </div>
                <h2 className="text-lg font-black text-slate-900">Permissions Required</h2>
                <p className="text-xs text-slate-500 mt-1">SAVIFE needs these permissions to save lives.</p>
              </div>

              <div className="flex flex-col gap-3 mb-5">
                {[
                  { icon: Mic, label: "Microphone", desc: "Voice symptom detection", state: permMic },
                  { icon: MapPin, label: "Location", desc: "Find nearby hospitals", state: permLoc },
                  { icon: AlertCircle, label: "Notifications", desc: "Emergency alerts", state: permNotif },
                ].map(({ icon: Icon, label, desc, state }) => (
                  <div key={label} className="flex items-center gap-3 bg-slate-50 rounded-xl p-3 border border-slate-100">
                    <div className={`w-9 h-9 rounded-full flex items-center justify-center ${state === "granted" ? "bg-[#0C831F]/10" : state === "denied" ? "bg-red-50" : "bg-slate-200"}`}>
                      <Icon className={`w-4.5 h-4.5 ${state === "granted" ? "text-[#0C831F]" : state === "denied" ? "text-red-500" : "text-slate-500"}`} />
                    </div>
                    <div className="flex-1">
                      <span className="text-xs font-bold text-slate-800 block">{label}</span>
                      <span className="text-[10px] text-slate-400">{desc}</span>
                    </div>
                    {state === "granted" && <Check className="w-4 h-4 text-[#0C831F]" />}
                    {state === "denied" && <X className="w-4 h-4 text-red-400" />}
                    {state === "pending" && <div className="w-2 h-2 rounded-full bg-slate-300" />}
                  </div>
                ))}
              </div>

              {!allPermissionsHandled ? (
                <Button onClick={handleGrantAll} className="w-full bg-[#0C831F] hover:bg-green-700 text-white font-bold text-sm rounded-xl py-3">
                  Grant All Permissions
                </Button>
              ) : (
                <Button onClick={dismissPermissions} className="w-full bg-[#0C831F] hover:bg-green-700 text-white font-bold text-sm rounded-xl py-3">
                  Continue to SAVIFE
                </Button>
              )}

              {!allPermissionsHandled && (
                <button onClick={dismissPermissions} className="w-full text-center text-xs text-slate-400 mt-3 hover:text-slate-600">
                  Skip for now
                </button>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═════ MOBILE APP SHELL ═════ */}
      <div className="w-full h-full max-w-md bg-[#F8F9FA] flex flex-col justify-between relative shadow-2xl overflow-hidden border-x border-slate-200">

        {/* ═════ SCREEN 1: DASHBOARD ═════ */}
        {activeScreen === "dashboard" && (
          <div className="flex-1 flex flex-col overflow-hidden relative bg-[#F4F6F8]">

            {/* Header / Interactive Location Changer */}
            <div className="bg-white/80 backdrop-blur-md px-5 py-3.5 border-b border-slate-200/60 flex items-center justify-between shrink-0 shadow-3xs z-50">
              {showLocationSearch ? (
                <div className="flex-1 flex flex-col relative">
                  <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 shadow-3xs">
                    <MapPin className="w-4 h-4 text-[#0C831F] shrink-0" />
                    <input
                      type="text"
                      placeholder="Search city, sector, or pincode..."
                      value={locationQuery}
                      onChange={(e) => handleLocationSearch(e.target.value)}
                      className="flex-1 text-xs font-bold text-slate-800 bg-transparent outline-none"
                      autoFocus
                    />
                    <button onClick={() => { setShowLocationSearch(false); setLocationQuery(""); setLocationResults([]); }} 
                      className="text-slate-400 hover:text-slate-600 font-extrabold text-[10px] uppercase tracking-wider pl-1 shrink-0">Cancel</button>
                  </div>
                  {/* Search Results Dropdown */}
                  {locationResults.length > 0 && (
                    <div className="absolute top-11 left-0 right-0 bg-white border border-slate-200 rounded-2xl shadow-xl z-[90] max-h-48 overflow-y-auto divide-y divide-slate-100">
                      {locationResults.map((item, idx) => (
                        <button key={idx} onClick={() => handleSelectLocation(item)} 
                          className="w-full text-left px-4 py-3 hover:bg-slate-50 text-[11px] font-extrabold text-slate-700 block truncate">
                          {item.display_name}
                        </button>
                      ))}
                    </div>
                  )}
                  {locationSearching && (
                    <div className="absolute top-12 right-14 text-[9px] font-bold text-slate-400 animate-pulse">Searching...</div>
                  )}
                </div>
              ) : (
                <button onClick={() => setShowLocationSearch(true)} className="flex items-center gap-2.5 text-left focus:outline-none cursor-pointer group">
                  <div className="w-8 h-8 rounded-full bg-[#0C831F]/10 flex items-center justify-center group-hover:bg-[#0C831F]/20 transition-all shrink-0">
                    <MapPin className="w-4.5 h-4.5 text-[#0C831F]" />
                  </div>
                  <div>
                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block leading-none">Your Location (Tap to change)</span>
                    <span className="text-xs font-black text-slate-800 group-hover:text-[#0C831F] transition-all truncate max-w-[220px] block mt-0.5">{patientAddress}</span>
                  </div>
                </button>
              )}
              {!showLocationSearch && (
                <div className="w-8 h-8 rounded-full bg-[#0C831F]/10 flex items-center justify-center border border-slate-200 shrink-0">
                  <Shield className="w-4 h-4 text-[#0C831F]" />
                </div>
              )}
            </div>

            {/* ── HERO: Free-floating Mic Orb (NO card/box) ── */}
            <div className="flex flex-col items-center justify-center pt-6 pb-3 px-4 shrink-0">
              <div className="relative flex items-center justify-center">
                {/* Outer glow rings on idle */}
                {orbState === "idle" && (
                  <>
                    <div className="absolute w-44 h-44 rounded-full border-2 border-[#0C831F]/10 animate-[ping_3s_infinite]" />
                    <div className="absolute w-52 h-52 rounded-full border border-[#0C831F]/5 animate-[ping_4s_infinite]" />
                  </>
                )}
                {/* Sound waves on listening */}
                {orbState === "listening" && (
                  <div className="absolute inset-0 flex items-center justify-center gap-1.5 z-10 pointer-events-none" style={{ width: 220, height: 220, marginLeft: -46, marginTop: -46 }}>
                    {Array.from({ length: 16 }).map((_, i) => (
                      <motion.div key={i} animate={{ height: [8, Math.random() * 90 + 10, 8] }}
                        transition={{ repeat: Infinity, duration: 0.3 + Math.random() * 0.3 }}
                        className="w-1.5 rounded-full bg-[#0C831F]/70" />
                    ))}
                  </div>
                )}
                {/* Processing ring */}
                {orbState === "processing" && (
                  <div className="absolute w-40 h-40 rounded-full border-[3px] border-[#0C831F] animate-[ping_1.2s_infinite] opacity-50" />
                )}

                {/* THE BUTTON — no card, no box, just the circle */}
                <motion.button onClick={handleOrbClick}
                  animate={orbState === "idle" ? { scale: [1, 1.05, 1] } : orbState === "listening" ? { scale: [0.92, 0.88, 0.92] } : orbState === "processing" ? { scale: [1, 1.08, 1] } : { scale: 0.7 }}
                  transition={orbState === "idle" ? { repeat: Infinity, duration: 2.8, ease: "easeInOut" } : orbState === "listening" ? { repeat: Infinity, duration: 1.5 } : orbState === "processing" ? { repeat: Infinity, duration: 1.0 } : { duration: 0.4 }}
                  className="rounded-full relative flex items-center justify-center cursor-pointer focus:outline-none w-36 h-36 z-20"
                  style={{
                    background: orbState === "listening"
                      ? "radial-gradient(circle at 35% 35%, rgba(255,255,255,0.3) 0%, rgba(0,0,0,0.1) 85%), linear-gradient(135deg, #065F14, #0C831F)"
                      : "radial-gradient(circle at 35% 35%, rgba(255,255,255,0.45) 0%, rgba(0,0,0,0.05) 85%), linear-gradient(135deg, #0C831F, #10A32E)",
                    boxShadow: orbState === "listening"
                      ? "0 0 60px rgba(12,131,31,0.5), 0 0 120px rgba(12,131,31,0.2), inset 0 4px 8px rgba(255,255,255,0.3)"
                      : "0 12px 40px rgba(12,131,31,0.35), 0 0 80px rgba(12,131,31,0.1), inset 0 4px 10px rgba(255,255,255,0.5)",
                  }}>
                  <Mic className="w-14 h-14 text-white stroke-[2]" />
                </motion.button>
              </div>

              {/* Label text — directly below orb, no card */}
              <h3 className="text-base font-black text-slate-900 tracking-tight mt-4">
                {orbState === "idle" ? "Tap to Speak" : orbState === "listening" ? "Listening..." : orbState === "processing" ? "Finding hospitals..." : "Done"}
              </h3>
              <p className="text-slate-400 text-[11px] leading-normal max-w-[240px] text-center mt-1">
                {orbState === "idle" ? "Describe symptoms like \"chest pain\" or \"accident\"" : orbState === "listening" ? "Speak now — silence auto-submits" : "Scanning 100+ nearby hospitals..."}
              </p>

              {/* Live transcript bubble */}
              {speechText && (
                <div className="bg-white/80 backdrop-blur-sm border border-slate-200 rounded-2xl px-4 py-2 text-[11px] text-slate-700 font-bold italic mt-3 max-w-[85%] shadow-sm text-center">
                  &ldquo;{speechText}&rdquo;
                </div>
              )}
            </div>

            {/* ── Scrollable bottom cards ── */}
            <div className="flex-1 overflow-y-auto flex flex-col gap-3 px-4 pb-4 scrollbar-none min-h-0">

              {/* Quick Symptoms Triage Selector */}
              <div className="bg-white border border-slate-200/60 rounded-3xl p-4 shadow-2xs shrink-0 text-left">
                <div className="text-[10px] font-black uppercase text-slate-400 tracking-wider mb-3 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#0C831F]" />
                  <span>Quick Emergency Triage</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { icon: HeartPulse, label: "Chest Pain", query: "my father has chest pain", color: "text-rose-600 bg-rose-50 border-rose-100" },
                    { icon: Brain, label: "Stroke / Lakwa", query: "possible stroke slurred speech face droop", color: "text-purple-600 bg-purple-50 border-purple-100" },
                    { icon: AlertTriangle, label: "Accident / Chot", query: "road accident heavy bleeding injury", color: "text-amber-600 bg-amber-50 border-amber-100" },
                    { icon: Wind, label: "Saas Problem", query: "difficulty breathing saas nahi aa rahi oxygen low", color: "text-blue-600 bg-blue-50 border-blue-100" },
                    { icon: Baby, label: "Baccha Crisis", query: "child high fever fits baby not breathing", color: "text-teal-600 bg-teal-50 border-teal-100" },
                    { icon: Truck, label: "Labour Pain", query: "pregnant lady labour delivery pain water broke", color: "text-pink-600 bg-pink-50 border-pink-100" }
                  ].map(({ icon: Icon, label, query, color }) => (
                    <button key={label} onClick={() => { setSpeechText(label); submitToApi(query); }}
                      className={`flex flex-col items-center justify-center p-3 rounded-2xl border text-center transition-all cursor-pointer hover:scale-[1.03] active:scale-[0.97] shadow-3xs ${color}`}>
                      <Icon className="w-5.5 h-5.5 stroke-[2.2] mb-1.5 animate-pulse" />
                      <span className="text-[9px] font-black leading-tight">{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Book Ambulance Quick Action */}
              <button onClick={() => { setSpeechText("SOS Emergency Dispatch"); submitToApi("emergency ambulance booking"); }}
                className="bg-[#0C831F] text-white rounded-2xl p-4 text-left shadow-md hover:bg-green-800 transition-all flex items-center justify-between border-b-2 border-green-800 active:scale-[0.99] shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center"><Truck className="w-5 h-5 text-white" /></div>
                  <div><h4 className="text-[10px] font-black uppercase tracking-wider leading-none text-green-200">SOS Direct</h4><h3 className="text-sm font-black mt-1">Book Emergency Ambulance</h3></div>
                </div>
                <ChevronRight className="w-5 h-5 text-green-200" />
              </button>

              {/* How It Works — compact horizontal steps */}
              <div className="bg-white border border-slate-200/60 rounded-2xl p-3.5 shadow-2xs shrink-0">
                <div className="text-[9px] font-black uppercase text-slate-400 tracking-wider mb-2.5 flex items-center gap-1"><HelpCircle className="w-3 h-3 text-[#0C831F]" /> How It Works</div>
                <div className="grid grid-cols-4 gap-2 text-center">
                  {[
                    { icon: Mic, label: "Speak" },
                    { icon: Brain, label: "AI Detects" },
                    { icon: Stethoscope, label: "Ranks" },
                    { icon: Truck, label: "Dispatch" },
                  ].map(({ icon: Icon, label }, i) => (
                    <div key={i} className="flex flex-col items-center gap-1">
                      <div className="w-8 h-8 rounded-full bg-[#FFE043]/50 flex items-center justify-center"><Icon className="w-3.5 h-3.5 text-[#0C831F]" /></div>
                      <span className="text-[9px] font-bold text-slate-500">{label}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Emergency Helplines — compact */}
              <div className="bg-white border border-slate-200/60 rounded-2xl p-3.5 shadow-2xs shrink-0">
                <div className="text-[9px] font-black uppercase text-slate-400 tracking-wider mb-2">Helplines</div>
                <div className="flex gap-2">
                  {[{ num: "112", label: "Emergency", color: "bg-red-50 text-red-600 border-red-100" }, { num: "102", label: "Ambulance", color: "bg-green-50 text-[#0C831F] border-green-100" }, { num: "181", label: "Women", color: "bg-purple-50 text-purple-600 border-purple-100" }].map(({ num, label, color }) => (
                    <a key={num} href={`tel:${num}`} className={`flex-1 flex flex-col items-center py-2 rounded-xl border text-center ${color}`}>
                      <span className="text-sm font-black">{num}</span>
                      <span className="text-[8px] font-bold uppercase">{label}</span>
                    </a>
                  ))}
                </div>
              </div>
            </div>

            {/* Input bar */}
            <div className="p-4 bg-white shrink-0 flex flex-col gap-3.5 border-t border-slate-100">
              {textMode ? (
                <form onSubmit={handleManualSubmit} className="flex gap-2 items-center">
                  <input type="text" placeholder="e.g. chest pain, road accident, pincode 504273..." value={manualInput} onChange={(e) => setManualInput(e.target.value)}
                    className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#0C831F] text-slate-800" />
                  <Button type="submit" className="bg-[#0C831F] p-3 rounded-xl w-10 h-10 flex items-center justify-center shadow-md"><Send className="w-4 h-4 text-white" /></Button>
                </form>
              ) : (
                <div className="flex justify-around items-center max-w-[120px] mx-auto w-full">
                  <button onClick={() => setTextMode(true)} className="w-9 h-9 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-800 shadow-2xs"><Sparkles className="w-4 h-4" /></button>
                  <button onClick={resetAll} className="w-9 h-9 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500 hover:text-red-500 shadow-2xs"><X className="w-4 h-4" /></button>
                </div>
              )}
            </div>

            {/* ═════ HOSPITAL RESULTS OVERLAY ═════ */}
            <AnimatePresence>
              {orbState === "success" && isEmergencyDetected && (
                <motion.div initial={{ opacity: 0, y: "100%" }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: "100%" }}
                  transition={{ type: "spring", damping: 25, stiffness: 220 }}
                  className="absolute inset-0 bg-[#F4F5F7] z-30 flex flex-col overflow-hidden">

                  {/* Overlay Header */}
                  <div className="bg-[#FFE043] px-5 py-3.5 border-b border-yellow-400 flex items-center justify-between shrink-0 shadow-xs">
                    <button onClick={resetAll} className="w-9 h-9 rounded-full bg-white flex items-center justify-center border border-slate-200/50"><X className="w-4 h-4 text-slate-700" /></button>
                    <div className="text-center">
                      <span className="text-xs font-black text-slate-900 block">Nearby Hospitals</span>
                      {severity && <span className={`text-[9px] font-black text-white uppercase px-2 py-0.5 rounded-full ${sevColor} mt-0.5 inline-block`}>{severity} — {condition}</span>}
                    </div>
                    <div className="w-9 h-9" />
                  </div>

                  <div className="flex-1 flex flex-col overflow-hidden p-4 gap-3.5 min-h-0">

                    {/* Triage Card */}
                    <div className="shrink-0 text-left text-slate-700 text-xs leading-normal bg-white border border-slate-200 rounded-2xl p-4 flex flex-col gap-2 shadow-xs border-l-4 border-rose-500 font-medium">
                      <div className="flex justify-between items-center border-b border-slate-100 pb-1.5">
                        <span className="text-[10px] font-black text-rose-600 uppercase tracking-widest flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" /> {emergencyDept}
                        </span>
                        <button onClick={() => speak(triageText)} className="bg-slate-100 border border-slate-200 text-slate-700 rounded-lg px-2 py-0.5 text-[9px] font-bold flex items-center gap-1 shadow-2xs hover:bg-slate-200">
                          <Volume2 className="w-3 h-3 text-[#0C831F]" /> Listen
                        </button>
                      </div>
                      <div className="overflow-y-auto max-h-[85px] pr-1 text-[11px] text-slate-600">
                        {triageText.split("\n").map((line, i) => {
                          if (!line.trim()) return null;
                          let content: React.ReactNode = line;
                          const bolds = line.match(/\*\*(.*?)\*\*/g);
                          if (bolds) {
                            content = line.split(/\*\*(.*?)\*\*/g).map((part, j) =>
                              j % 2 === 1 ? <strong key={j} className="font-black text-slate-900">{part}</strong> : part
                            );
                          }
                          return <p key={i} className="mb-0.5">{content}</p>;
                        })}
                      </div>
                    </div>

                    {/* Hospital List */}
                    <div className="flex-grow overflow-y-auto pr-1 flex flex-col gap-4 scrollbar-thin">
                      <div className="text-[9px] font-black text-slate-400 uppercase tracking-wider px-1 shrink-0">
                        {hospitals.length} hospitals sorted by AI Score
                      </div>

                      {hospitals.map((hosp, idx) => (
                        <div key={hosp.id || idx} className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm hover:border-[#0C831F] transition-all shrink-0 flex flex-col">

                          {/* Image + Badges */}
                          <div className="h-32 w-full relative">
                            <img src={hosp.imageUrl || "https://images.unsplash.com/photo-1587351021759-3e566b6af7cc?auto=format&fit=crop&q=80&w=400"} alt={hosp.name} className="w-full h-full object-cover" />
                            <div className="absolute top-3 right-3 bg-white/95 backdrop-blur-xs rounded-xl px-2.5 py-1 text-[11px] font-black text-[#0C831F] shadow-md">{hosp.etaMins} mins</div>
                            <div className="absolute bottom-3 left-3 bg-[#0C831F] text-white rounded-lg px-2 py-0.5 text-[9px] font-black uppercase tracking-wider">{hosp.distanceKm} km</div>
                            <div className="absolute top-3 left-3 bg-slate-900/80 text-white rounded-lg px-2 py-0.5 text-[9px] font-bold">AI Score: {hosp.aiScore}/100</div>
                            {hosp.source === "google_places" && <div className="absolute bottom-3 right-3 bg-blue-600 text-white rounded-lg px-1.5 py-0.5 text-[8px] font-bold">Google</div>}
                          </div>

                          {/* Details */}
                          <div className="p-4 text-left flex flex-col gap-2.5">
                            <div className="flex justify-between items-start">
                              <div>
                                <h5 className="font-black text-sm text-slate-900 leading-tight">{hosp.name}</h5>
                                <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md font-bold uppercase mt-1 inline-block">{hosp.specialty}</span>
                              </div>
                              <div className="bg-yellow-50 rounded-lg px-1.5 py-0.5 flex items-center gap-0.5 text-[10px] text-yellow-600 font-bold border border-yellow-100 shrink-0">
                                <Star className="w-3 h-3 fill-yellow-500 text-yellow-500" /><span>{hosp.rating}</span><span className="text-slate-400">({hosp.reviewsCount})</span>
                              </div>
                            </div>

                            {/* AI Rank Reason */}
                            <p className="text-[10px] text-[#0C831F] leading-relaxed font-bold bg-green-50/50 border border-green-100/50 rounded-lg px-2.5 py-1.5 italic">
                              {hosp.rankReason}
                            </p>

                            {/* Availability Grid — only show fields that are NOT null */}
                            <div className="grid grid-cols-3 gap-1.5 text-[9px] text-center font-bold">
                              {hosp.icuBedsAvailable !== null && (
                                <div className="bg-slate-50 rounded-lg py-1.5 border border-slate-100"><span className="text-slate-400 block">ICU</span><span className="text-slate-900 font-black">{hosp.icuBedsAvailable} beds</span></div>
                              )}
                              {hosp.emergencyBedsAvailable !== null && (
                                <div className="bg-slate-50 rounded-lg py-1.5 border border-slate-100"><span className="text-slate-400 block">ER Beds</span><span className="text-slate-900 font-black">{hosp.emergencyBedsAvailable}</span></div>
                              )}
                              {hosp.ventilatorAvailable !== null && (
                                <div className="bg-slate-50 rounded-lg py-1.5 border border-slate-100"><span className="text-slate-400 block">Ventilator</span><span className={`font-black ${hosp.ventilatorAvailable ? "text-[#0C831F]" : "text-red-500"}`}>{hosp.ventilatorAvailable ? "Yes" : "No"}</span></div>
                              )}
                              {hosp.bloodBankAvailable !== null && (
                                <div className="bg-slate-50 rounded-lg py-1.5 border border-slate-100"><span className="text-slate-400 block">Blood Bank</span><span className={`font-black ${hosp.bloodBankAvailable ? "text-[#0C831F]" : "text-red-500"}`}>{hosp.bloodBankAvailable ? "Yes" : "No"}</span></div>
                              )}
                              {hosp.traumaCentre !== null && (
                                <div className="bg-slate-50 rounded-lg py-1.5 border border-slate-100"><span className="text-slate-400 block">Trauma</span><span className={`font-black ${hosp.traumaCentre ? "text-[#0C831F]" : "text-red-500"}`}>{hosp.traumaCentre ? "Yes" : "No"}</span></div>
                              )}
                              {hosp.operationTheatre !== null && (
                                <div className="bg-slate-50 rounded-lg py-1.5 border border-slate-100"><span className="text-slate-400 block">OT</span><span className={`font-black ${hosp.operationTheatre ? "text-[#0C831F]" : "text-red-500"}`}>{hosp.operationTheatre ? "Yes" : "No"}</span></div>
                              )}
                            </div>

                            {/* Doctor - only if available */}
                            {hosp.doctorName && (
                              <div className="text-[10px] font-bold text-slate-600 bg-green-50/50 border border-green-100/50 rounded-xl px-3 py-1.5 flex justify-between items-center">
                                <span>{hosp.doctorName}</span>
                                <span className="w-1.5 h-1.5 rounded-full bg-[#0C831F] animate-ping" />
                              </div>
                            )}

                            {/* Actions */}
                            <div className="grid grid-cols-2 gap-2 mt-2 pt-2.5 border-t border-slate-100">
                              <Button onClick={() => startAmbulanceTracking(hosp)} className="bg-[#0C831F] hover:bg-green-700 text-white font-extrabold text-[11px] rounded-xl py-2.5 shadow-sm flex items-center justify-center gap-1.5">
                                <Navigation className="w-3.5 h-3.5" /> Book Ambulance
                              </Button>
                              <a href={`tel:${hosp.phone}`} className="bg-slate-100 border border-slate-200 hover:bg-slate-200 text-slate-700 rounded-xl text-[11px] font-bold py-2.5 flex items-center justify-center gap-1.5 text-center">
                                <Phone className="w-3.5 h-3.5 text-[#0C831F]" /> Call
                              </a>
                              <a href={hosp.directionsUrl || `https://www.google.com/maps/dir/?api=1&origin=${patientLat},${patientLng}&destination=${hosp.latitude},${hosp.longitude}&travelmode=driving`} target="_blank" rel="noreferrer"
                                className="bg-slate-50 border border-slate-200 text-slate-700 rounded-xl text-[10px] font-bold py-2 flex items-center justify-center gap-1.5 hover:bg-slate-100 text-center">
                                <ExternalLink className="w-3 h-3 text-[#0C831F]" /> Maps
                              </a>
                              <div className="flex gap-2">
                                <button onClick={() => { navigator.clipboard.writeText(`${hosp.latitude.toFixed(6)}, ${hosp.longitude.toFixed(6)}`); showToast("Copied!"); }}
                                  className="flex-1 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-center text-slate-600 hover:bg-slate-100 py-2"><Copy className="w-3.5 h-3.5" /></button>
                                <button onClick={() => { const t = `🚨 Emergency: ${hosp.name} (${hosp.distanceKm}km). ETA: ${hosp.etaMins}min.`; if (navigator.share) navigator.share({ title: "SAVIFE", text: t }); else { navigator.clipboard.writeText(t); showToast("Copied!"); } }}
                                  className="flex-1 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-center text-slate-600 hover:bg-slate-100 py-2"><Share2 className="w-3.5 h-3.5 text-[#0C831F]" /></button>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* ═════ SCREEN 2: AMBULANCE TRACKER ═════ */}
        {activeScreen === "tracking" && selectedHospital && (
          <div className="flex-1 flex flex-col bg-[#F4F6F8] overflow-hidden">

            {/* Header */}
            <div className="bg-[#FFE043] border-b border-yellow-400 px-5 py-4 flex items-center justify-between shrink-0 z-20 shadow-xs relative">
              <div className="absolute inset-0 bg-red-600/10 animate-pulse pointer-events-none" />
              <div className="text-left">
                <span className="text-[9px] uppercase font-black text-rose-600 tracking-wider flex items-center gap-1.5 leading-none">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-ping" />
                  {bookingState === "idle" ? "Confirm Dispatch" : bookingState === "requesting" ? "Connecting..." : bookingState === "arrived" ? "Ambulance Arrived" : "En Route"}
                </span>
                <h3 className="font-black text-xl tracking-tight leading-none mt-1.5">
                  {bookingState === "idle" ? "Ready" : bookingState === "requesting" ? "..." : bookingState === "arrived" ? "Arrived" : `${ambulanceBooking?.etaRemaining ?? selectedHospital.etaMins} min`}
                </h3>
                {ambulanceBooking && bookingState === "dispatched" && (
                  <div className="flex items-center gap-2 mt-1.5 text-[10px] text-slate-700 font-bold">
                    <span>🚑 {ambulanceBooking.vehicleNumber}</span>
                    <span>• {ambulanceBooking.driverName}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Map Tabs */}
            <div className="bg-white border-b border-slate-100 flex p-1 shrink-0 z-10 gap-1.5 px-4 py-2">
              <button onClick={() => setTrackingTab("vector")} className={`flex-1 py-1.5 rounded-xl text-[10px] font-black uppercase flex items-center justify-center gap-1 shadow-2xs ${trackingTab === "vector" ? "bg-[#0C831F] text-white" : "bg-slate-100 text-slate-500"}`}>
                <Compass className="w-3.5 h-3.5" /> Vector Route
              </button>
              <button onClick={() => setTrackingTab("satellite")} className={`flex-1 py-1.5 rounded-xl text-[10px] font-black uppercase flex items-center justify-center gap-1 shadow-2xs ${trackingTab === "satellite" ? "bg-[#0C831F] text-white" : "bg-slate-100 text-slate-500"}`}>
                <Map className="w-3.5 h-3.5" /> Google Map
              </button>
            </div>

            {/* Map */}
            <div className="flex-1 bg-slate-200 relative overflow-hidden flex items-center justify-center min-h-0">
              {trackingTab === "satellite" ? (
                <iframe src={`https://maps.google.com/maps?saddr=${patientLat},${patientLng}&daddr=${selectedHospital.latitude},${selectedHospital.longitude}&t=m&z=14&output=embed`} className="w-full h-full border-0" loading="lazy" />
              ) : (
                <div className="w-full h-full bg-[#1E293B] relative flex flex-col overflow-hidden p-6">
                  <div className="absolute inset-0 opacity-15 pointer-events-none" style={{ backgroundImage: "radial-gradient(#94A3B8 1px, transparent 1px)", backgroundSize: "20px 20px" }} />
                  <svg className="absolute inset-0 w-full h-full pointer-events-none z-10">
                    <defs><linearGradient id="rg" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stopColor="#ef4444" stopOpacity="0.8" /><stop offset="100%" stopColor="#10b981" stopOpacity="0.8" /></linearGradient></defs>
                    <line x1={pX} y1={pY} x2={hX} y2={hY} stroke="url(#rg)" strokeWidth="4" strokeDasharray="6 6" />
                  </svg>
                  <div className="absolute z-20 flex flex-col items-center transform -translate-x-1/2 -translate-y-1/2" style={{ left: pX, top: pY }}>
                    <div className="w-8 h-8 rounded-full bg-emerald-500/20 border-2 border-emerald-500 flex items-center justify-center animate-pulse"><div className="w-3 h-3 rounded-full bg-emerald-500" /></div>
                    <span className="text-[8.5px] font-black text-emerald-400 uppercase tracking-widest mt-1 bg-slate-900/80 px-1 py-0.5 rounded-sm">You</span>
                  </div>
                  <div className="absolute z-20 flex flex-col items-center transform -translate-x-1/2 -translate-y-1/2" style={{ left: hX, top: hY }}>
                    <div className="w-10 h-10 rounded-full bg-rose-500/20 border-2 border-rose-500 flex items-center justify-center animate-pulse"><HeartPulse className="w-5 h-5 text-rose-500" /></div>
                    <span className="text-[8.5px] font-black text-rose-400 uppercase tracking-widest mt-1 bg-slate-900/80 px-1 py-0.5 rounded-sm truncate max-w-[100px]">{selectedHospital.name.substring(0, 15)}</span>
                  </div>
                  {bookingState === "dispatched" && (
                    <motion.div className="absolute z-30 flex items-center justify-center transform -translate-x-1/2 -translate-y-1/2 bg-rose-600 border border-white/60 p-2.5 rounded-2xl shadow-xl animate-pulse"
                      style={{ left: aX, top: aY }}>
                      <Truck className="w-5 h-5 text-white" />
                      <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-blue-500 rounded-full animate-ping" />
                    </motion.div>
                  )}
                  <div className="absolute top-4 left-4 right-4 bg-slate-900/90 border border-slate-700 p-3 rounded-2xl text-left text-white shadow-lg z-20 flex justify-between items-center">
                    <div>
                      <span className="text-[9px] uppercase font-black text-slate-400 tracking-wider">Telemetry</span>
                      <p className="text-[9px] text-slate-400 mt-0.5">Dist: {ambulanceBooking?.distanceRemaining ?? selectedHospital.distanceKm} km | ETA: {ambulanceBooking?.etaRemaining ?? selectedHospital.etaMins} min</p>
                    </div>
                    <span className="text-sm font-black text-emerald-400">42 km/h</span>
                  </div>
                </div>
              )}
              <button onClick={() => { if (bookingState === "idle" || bookingState === "arrived") { setActiveScreen("dashboard"); stopSiren(); } }}
                className="absolute left-4 top-4 bg-white border border-slate-200 text-slate-700 p-2.5 rounded-full shadow-lg z-20"><X className="w-4 h-4 stroke-[2.5]" /></button>

              {bookingState === "requesting" && (
                <div className="absolute inset-0 bg-white/95 flex flex-col items-center justify-center z-30">
                  <RefreshCw className="w-10 h-10 text-[#0C831F] animate-spin mb-4" />
                  <h3 className="text-base font-black">Dispatching Ambulance...</h3>
                  <p className="text-xs text-slate-500 mt-1">Connecting to {selectedHospital.name}</p>
                </div>
              )}
              {bookingState === "arrived" && (
                <div className="absolute inset-0 bg-[#0C831F] flex flex-col items-center justify-center text-white p-6 z-30">
                  <div className="bg-white text-[#0C831F] p-4 rounded-full mb-4 shadow-lg animate-bounce"><Check className="w-10 h-10 stroke-[3.5]" /></div>
                  <h3 className="text-lg font-black">Ambulance Arrived</h3>
                  <p className="text-xs text-slate-100 mt-1.5">At {patientAddress}</p>
                  <Button onClick={() => { setActiveScreen("dashboard"); setBookingState("idle"); }} className="bg-slate-900 text-white font-extrabold rounded-xl text-xs px-5 py-2.5 mt-5">Back to Dashboard</Button>
                </div>
              )}
            </div>

            {/* Bottom Panel */}
            <div className="bg-white border-t border-slate-200 p-5 shadow-md shrink-0 flex flex-col gap-4 z-20">
              {bookingState === "idle" && (
                <>
                  <div className="flex items-start justify-between gap-4 text-left">
                    <div><span className="text-[9px] uppercase font-black text-slate-400 tracking-wider">Destination</span><h4 className="font-black text-xs text-slate-900 leading-tight mt-0.5">{selectedHospital.name}</h4><p className="text-[10px] text-slate-500 mt-0.5">{selectedHospital.specialty}</p></div>
                    <div className="text-right"><span className="text-[9px] uppercase font-black text-[#0C831F] tracking-wider block">ETA</span><span className="text-lg font-black text-[#0C831F] leading-none">{selectedHospital.etaMins} min</span><span className="block text-[9px] text-slate-400 font-bold">({selectedHospital.distanceKm} km)</span></div>
                  </div>
                  <Button onClick={handleConfirmAmbulance} className="bg-[#0C831F] hover:bg-green-700 text-white font-extrabold text-sm rounded-xl py-3.5 shadow-md border-b-2 border-green-800 flex flex-col leading-none">
                    <span>Confirm Ambulance Booking</span><span className="text-[9px] text-green-200 font-medium mt-0.5">Real-time matching via API</span>
                  </Button>
                </>
              )}
              {bookingState === "dispatched" && (
                <>
                  <div className="flex items-center justify-between text-left">
                    <div className="flex items-center gap-3">
                      <div className="bg-yellow-50 text-[#0C831F] p-2.5 rounded-full animate-bounce border border-yellow-200"><Activity className="w-5 h-5 stroke-[2.5]" /></div>
                      <div><h4 className="font-extrabold text-xs text-slate-900">Dispatched</h4><p className="text-[10px] text-slate-500">{ambulanceBooking?.vehicleNumber} • {ambulanceBooking?.driverName}</p></div>
                    </div>
                    <div className="text-right"><span className="text-sm font-black text-slate-900 block">{ambulanceBooking?.distanceRemaining ?? "..."} km</span><span className="text-[9px] text-slate-400 font-bold">Remaining</span></div>
                  </div>
                  <div className="flex gap-2">
                    <a href={`tel:${ambulanceBooking?.driverPhone || selectedHospital.phone}`} className="flex-1 bg-slate-100 text-slate-800 font-extrabold text-xs rounded-xl py-3 flex items-center justify-center gap-1 border border-slate-200">
                      <Phone className="w-3.5 h-3.5 text-[#0C831F]" /> Call Driver
                    </a>
                    <Button onClick={cancelAmbulance} className="flex-1 bg-white border border-slate-200 text-red-600 font-extrabold text-xs rounded-xl py-3">Cancel</Button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
