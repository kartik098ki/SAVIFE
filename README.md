# 🏥 SAVIFE — Every Second Saves a Life

SAVIFE is a premium, production-ready AI-powered emergency medical assistant. It analyzes patient symptoms, determines urgency, runs a 12-factor ranking algorithm, and instantly matches the patient with the top 100 nearby specialized hospitals. It also includes an integrated ambulance booking and live GPS routing engine.

---

## 🧭 System Flow Overview

```mermaid
sequenceDiagram
    autonumber
    actor Patient as User / Patient
    participant FE as Frontend (NextJS React)
    participant API as /api/chat (Triage API)
    participant NLP as Symptom Detection Service
    participant Gemini as Google Gemini Live API
    participant Map as Location Service
    participant DB as Databricks / Fallback Database
    participant Rank as 12-Factor Ranking Engine

    Patient->>FE: Tap Mic & Speak Symptoms
    Note over FE: E.g., "Father has chest pain"
    FE->>API: Send Transcript + GPS Coords (Lat/Lng)
    
    rect rgb(240, 248, 255)
        Note over API: Parallel Processing Pipeline
        API-->>NLP: Match keywords locally (fast detection)
        API-->>Gemini: Call Gemini REST for structured analysis
    end

    Note over API: Emergency Detected! specialty: Cardiology, severity: critical

    rect rgb(250, 240, 230)
        Note over API: Hospital Discovery & Weighting
        API-->>Map: Resolve starting point & calculate distances
        API-->>DB: Query nearby facilities
        API-->>Rank: Sort results using 12-factor weighting
    end

    API-->>FE: Return Triage Instructions + 100 Sorted Hospitals
    FE->>Patient: Speak Instructions + Display Hospital List
    Patient->>FE: Click "Book Ambulance"
    FE->>Patient: Render Real Google Maps Routing Iframe
```

---

## 🛠️ Deep Dive: The Core Services

### 1. Dynamic Geolocation Resolver (`location.service`)
- **Header search bar**: Built using Nominatim (OpenStreetMap geocoding). You can type any city, sector, or pincode. The map pin and active calculations immediately pivot to that new centre.
- **Haversine Distance**: Calculates the shortest distance between coordinates over the earth's surface:
  $$d = 2R \arcsin\left(\sqrt{\sin^2\left(\frac{\Delta \text{lat}}{2}\right) + \cos(\text{lat}_1)\cos(\text{lat}_2)\sin^2\left(\frac{\Delta \text{lon}}{2}\right)}\right)$$
- **ETA Calculator**: Uses average traffic delays depending on the urgency profile (speeds up to 55 km/h for critical sirens vs 35 km/h for standard traffic).

### 2. Parallel Triage Engine (`symptom-detection.service` & `gemini.service`)
- **Parallel processing**: When a medical symptom is mentioned, the system runs local NLP keyword searches *in parallel* with the Google Gemini API call to reduce latency.
- **Hindi/English Bilingual**: Captures local dialect terms (e.g. *saas*, *chot*, *dard*, *khoon*) as well as formal clinical terminology.
- **Failure tolerance**: If the Gemini API reaches rate limits or is slow, the client-side fallback maps the symptom locally and directly queries the database within **5 seconds**.

### 3. The 12-Factor Ranking Algorithm (`hospital-ranking.service`)
Hospitals are sorted using an **AI Score (out of 100)** using 12 weighted parameters, dynamically shifting priorities based on the emergency severity:

| Factor | Description | Critical Weight | Moderate Weight |
|--------|-------------|-----------------|-----------------|
| **Specialty Match** | Presence of specialized departments (e.g. Cath Lab for Cardiology) | **30%** | **15%** |
| **Distance** | Physical proximity calculated via Haversine | **20%** | **35%** |
| **Doctor Availability** | Active specialist schedules | **15%** | **10%** |
| **ICU Beds** | Empty critical care unit beds | **10%** | **5%** |
| **Ventilator Availability** | Operational respiratory support | **8%** | **2%** |
| **Trauma Center** | Active emergency trauma facility status | **7%** | **3%** |
| **Rating & Reviews** | Crowdsourced Google Maps ratings | **5%** | **25%** |
| **Operation Theatre** | Ready OT status | **5%** | **5%** |

### 4. Interactive Live Routing Map
- Shows your live location, the hospital location, and traces the **real blue navigation path** between them using:
  `https://maps.google.com/maps?saddr={UserLat},{UserLng}&daddr={HospLat},{HospLng}&t=m&z=14&output=embed`

---

## 📁 Project Structure

```
src/
├── app/                  # App Router & API Endpoints
│   ├── api/              # backend API controllers
│   │   ├── ambulance/    # booking & tracking endpoints
│   │   ├── chat/         # core triage endpoint orchestrator
│   │   └── hospitals/    # search & Discovery endpoint
│   └── page.tsx          # interactive NextJS mobile frontend
├── lib/
│   ├── db.ts             # Prisma SQLite client configuration
│   └── services/         # Modular service layer (8 modules)
│       ├── gemini.ts     # Gemini integration service
│       ├── location.ts   # Haversine & geocoding calculations
│       └── ranking.ts    # 12-factor weighting algorithm
```

---

## 🔌 How to Customize API Keys (`.env`)

To transition from the fallback system to your own live APIs, update the variables in your `.env` file:

```env
# 1. Google Gemini (Natural Language AI Triage)
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-1.5-flash

# 2. Google Maps Platform (Places Discovery & Geocoding)
GOOGLE_MAPS_API_KEY=your_google_maps_key

# 3. Databricks SQL Warehouse (Hospital Database Querying)
DATABRICKS_TOKEN=your_databricks_token
DATABRICKS_HOST=your_databricks_host
DATABRICKS_WAREHOUSE_ID=your_warehouse_id
```

---

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Push database schema
npx prisma db push

# Start dev server
npm run dev
```
