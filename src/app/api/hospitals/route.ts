import { NextResponse } from "next/server";

// Real-world mock data for Indian hospitals in NCR/Gurugram (closest to Pioneer Square Sector 62 Gurugram)
const fallbackHospitals = [
  {
    id: "hosp-1",
    name: "Fortis Memorial Research Institute",
    description: "Fortis Memorial Research Institute (FMRI) is a multi-speciality, tertiary care hospital with a faculty of reputed clinicians, including super-specialists, and supported by cutting-edge technology.",
    address_line1: "Sector 44, Opposite HUDA City Centre",
    address_city: "Gurugram",
    address_stateOrRegion: "Haryana",
    address_zipOrPostcode: "122002",
    officialPhone: "+911244962200",
    officialWebsite: "fortishealthcare.com",
    yearEstablished: 2001,
    numberDoctors: 140,
    capacity: 1000,
    rating: 4.7,
    latitude: 28.4593,
    longitude: 77.0726,
    distance_km: 4.8,
    eta_mins: 8,
    specialties: ["cardiology", "neurology", "emergencyMedicine", "generalSurgery", "pediatrics", "gynecologyAndObstetrics"],
    capability: ["Level I Trauma Center", "24/7 ICU & Cardiac Care", "Advanced Stroke Center", "NICU (Neonatal Intensive Care)"],
    procedure: ["Angioplasty & CABG", "Neurosurgery", "Organ Transplants", "Emergency Trauma Surgery", "MRI & CT Diagnostics"],
    equipment: ["3T MRI", "256 Slice CT Scanner", "Linear Accelerator", "Piped Oxygen Plant", "12 Advanced Operation Theaters"],
    doctors_available: [
      { name: "Dr. Ashok Seth", specialty: "Cardiology", status: "Available" },
      { name: "Dr. Sandeep Vaishya", specialty: "Neurosurgery", status: "In Surgery" }
    ]
  },
  {
    id: "hosp-2",
    name: "Medanta - The Medicity",
    description: "Medanta is one of India's largest multi-super specialty medical institutes. Founded by eminent cardiac surgeon Dr. Naresh Trehan, it brings together an outstanding pool of doctors and clinical researchers.",
    address_line1: "CH Baktawar Singh Road, Sector 38",
    address_city: "Gurugram",
    address_stateOrRegion: "Haryana",
    address_zipOrPostcode: "122001",
    officialPhone: "+911244141414",
    officialWebsite: "medanta.org",
    yearEstablished: 2009,
    numberDoctors: 350,
    capacity: 1250,
    rating: 4.8,
    latitude: 28.4285,
    longitude: 77.0425,
    distance_km: 7.2,
    eta_mins: 11,
    specialties: ["cardiology", "emergencyMedicine", "generalSurgery", "orthopedicSurgery", "oncology"],
    capability: ["Level I Trauma Center", "150+ ICU Beds", "Organ Transplant Unit", "Critical Care Specialist On Duty"],
    procedure: ["Robotic Heart Surgery", "Liver & Kidney Transplant", "Joint Replacement", "Emergency Trauma Life Support"],
    equipment: ["Da Vinci Robotic System", "CyberKnife Radiosurgery", "Dual Source CT", "Dedicated Cardiac Ambulance Unit"],
    doctors_available: [
      { name: "Dr. Naresh Trehan", specialty: "Cardiology", status: "Available" },
      { name: "Dr. Randhir Sud", specialty: "Gastroenterology", status: "Available" }
    ]
  },
  {
    id: "hosp-3",
    name: "Max Super Speciality Hospital",
    description: "Max Super Speciality Hospital, Shalimar Bagh & Saket, is a leading healthcare facility offering comprehensive tertiary care with highly qualified clinicians and advanced medical equipment.",
    address_line1: "Press Enclave Road, Saket",
    address_city: "New Delhi",
    address_stateOrRegion: "Delhi",
    address_zipOrPostcode: "110017",
    officialPhone: "+911126515050",
    officialWebsite: "maxhealthcare.in",
    yearEstablished: 2006,
    numberDoctors: 180,
    capacity: 500,
    rating: 4.6,
    latitude: 28.5276,
    longitude: 77.2104,
    distance_km: 15.4,
    eta_mins: 22,
    specialties: ["cardiology", "neurology", "emergencyMedicine", "oncology", "orthopedicSurgery"],
    capability: ["Level II Trauma Center", "24/7 Advanced Emergency Services", "NABH Accredited", "Comprehensive Cancer Wing"],
    procedure: ["Angiography & Angioplasty", "Brain Tumor Resection", "Knee Replacement", "Chemotherapy & Radiation"],
    equipment: ["TrueBeam STx LINAC", "1.5T MRI Scanner", "Cath Lab", "Advanced Ventilators & Life Support Systems"],
    doctors_available: [
      { name: "Dr. Balbir Singh", specialty: "Cardiology", status: "Available" },
      { name: "Dr. Harit Chaturvedi", specialty: "Oncology", status: "Available" }
    ]
  },
  {
    id: "hosp-4",
    name: "Artemis Hospital",
    description: "Artemis Hospital, established in 2007, is a state-of-the-art multi-specialty hospital in Gurugram, India. Artemis is the first JCI and NABH accredited hospital in Gurugram.",
    address_line1: "Sector 51",
    address_city: "Gurugram",
    address_stateOrRegion: "Haryana",
    address_zipOrPostcode: "122003",
    officialPhone: "+911244511111",
    officialWebsite: "artemishospitals.com",
    yearEstablished: 2007,
    numberDoctors: 110,
    capacity: 400,
    rating: 4.5,
    latitude: 28.4312,
    longitude: 77.0718,
    distance_km: 3.5,
    eta_mins: 7,
    specialties: ["cardiology", "emergencyMedicine", "pediatrics", "gynecologyAndObstetrics", "orthopedicSurgery"],
    capability: ["JCI Accredited", "Level II Trauma Center", "24/7 ICU & Neonatal Care", "Cardiac Emergency Unit"],
    procedure: ["Pediatric Cardiac Surgery", "Arthroscopy", "Maternity & Delivery Services", "Surgical Oncology"],
    equipment: ["3T MRI", "Dual Head Gamma Camera", "Cath Lab", "Level 3 NICU Units", "Oxygen Generator Hub"],
    doctors_available: [
      { name: "Dr. Manjinder Sandhu", specialty: "Cardiology", status: "Available" },
      { name: "Dr. IPS Oberoi", specialty: "Orthopedics", status: "In Surgery" }
    ]
  },
  {
    id: "hosp-5",
    name: "Paras Health",
    description: "Paras Health, Gurugram, is a leading tertiary care hospital providing high-quality healthcare services. It is the center of excellence for neurology, joint replacement, and cardiology.",
    address_line1: "C-1, Sushant Lok Phase I, Sector 43",
    address_city: "Gurugram",
    address_stateOrRegion: "Haryana",
    address_zipOrPostcode: "122002",
    officialPhone: "+911244585555",
    officialWebsite: "parashospitals.com",
    yearEstablished: 2006,
    numberDoctors: 85,
    capacity: 250,
    rating: 4.3,
    latitude: 28.4552,
    longitude: 77.0864,
    distance_km: 4.2,
    eta_mins: 9,
    specialties: ["neurology", "cardiology", "emergencyMedicine", "orthopedicSurgery"],
    capability: ["Stroke Rescue Unit", "Level III Emergency Department", "Comprehensive ICU Core", "NABH Accredited"],
    procedure: ["Endovascular Thrombectomy", "Angioplasty", "Spine Surgery", "Advanced Fracture Fixation"],
    equipment: ["CT Scan", "Cath Lab", "Advanced Neuro-microscope", "Dedicated Critical Care Ambulance"],
    doctors_available: [
      { name: "Dr. Amit Bhushan", specialty: "Cardiology", status: "Available" },
      { name: "Dr. VS Mehta", specialty: "Neurology", status: "Available" }
    ]
  }
];

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const specialty = searchParams.get("specialty")?.toLowerCase();
  const search = searchParams.get("search")?.toLowerCase();

  const token = process.env.DATABRICKS_TOKEN;
  const host = process.env.DATABRICKS_HOST;
  const warehouseId = process.env.DATABRICKS_WAREHOUSE_ID;

  let hospitals = [...fallbackHospitals];

  // If Databricks config is present, try to query Databricks SQL API
  if (token && host && warehouseId) {
    try {
      const response = await fetch(`https://${host}/api/2.0/sql/statements`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          statement: `
            SELECT name, description, capability, procedure, equipment, numberDoctors, capacity, yearEstablished, officialPhone, officialWebsite, address_line1, address_city, address_stateOrRegion, address_zipOrPostcode, specialties 
            FROM main.default.hospitals 
            WHERE address_city = 'Gurugram' OR address_city = 'New Delhi' OR address_city = 'Delhi'
            LIMIT 15
          `,
          warehouse_id: warehouseId,
        }),
      });

      if (response.ok) {
        const result = await response.json();
        const rows = result.result?.data_array || [];
        const columns = result.result?.schema?.columns || [];

        if (rows.length > 0) {
          // Map Databricks SQL response to frontend schema
          hospitals = rows.map((row: any[], index: number) => {
            const getVal = (colName: string) => {
              const colIdx = columns.findIndex((c: any) => c.name.toLowerCase() === colName.toLowerCase());
              return colIdx !== -1 ? row[colIdx] : null;
            };

            // Parse list arrays which may come as JSON strings
            const parseList = (val: any) => {
              if (!val) return [];
              if (Array.isArray(val)) return val;
              try { return JSON.parse(val); } catch { return [val]; }
            };

            const name = getVal("name") || `Hospital ${index + 1}`;
            
            // Assign dummy coordinates around Pioneer Square Sector 62 Gurugram for mock tracking
            const latOffsets = [0.015, -0.012, 0.035, -0.022, 0.008];
            const lngOffsets = [-0.011, 0.022, -0.008, 0.015, -0.018];
            const offsetIdx = index % 5;
            
            const latitude = 28.4215 + latOffsets[offsetIdx];
            const longitude = 77.0984 + lngOffsets[offsetIdx];
            const distance = Math.round((Math.sqrt(Math.pow(latOffsets[offsetIdx], 2) + Math.pow(lngOffsets[offsetIdx], 2)) * 111) * 10) / 10;
            const eta = Math.ceil(distance * 1.8 + 2);

            return {
              id: `db-hosp-${index}`,
              name: name,
              description: getVal("description") || "Healthcare facility providing emergency medical care.",
              address_line1: getVal("address_line1") || "Sector 62",
              address_city: getVal("address_city") || "Gurugram",
              address_stateOrRegion: getVal("address_stateOrRegion") || "Haryana",
              address_zipOrPostcode: getVal("address_zipOrPostcode") || "122002",
              officialPhone: getVal("officialPhone") || "+911244589999",
              officialWebsite: getVal("officialWebsite") || "hospital.in",
              yearEstablished: parseInt(getVal("yearEstablished")) || 2010,
              numberDoctors: parseInt(getVal("numberDoctors")) || 50,
              capacity: parseInt(getVal("capacity")) || 150,
              rating: parseFloat((4.0 + Math.random() * 0.9).toFixed(1)),
              latitude: latitude,
              longitude: longitude,
              distance_km: distance || 3.2,
              eta_mins: eta || 6,
              specialties: parseList(getVal("specialties")).map((s: string) => s.toLowerCase()),
              capability: parseList(getVal("capability")),
              procedure: parseList(getVal("procedure")),
              equipment: parseList(getVal("equipment")),
              doctors_available: [
                { name: "Dr. R. K. Gupta", specialty: "Emergency Medicine", status: "Available" },
                { name: "Dr. S. Sharma", specialty: "General Medicine", status: "Available" }
              ]
            };
          });
        }
      }
    } catch (e) {
      console.error("Databricks statement execution API failed, using fallback mock data:", e);
    }
  }

  // Apply filters
  if (specialty) {
    hospitals = hospitals.filter(h => 
      h.specialties.includes(specialty) || 
      h.capability.some(c => c.toLowerCase().includes(specialty)) ||
      h.description.toLowerCase().includes(specialty)
    );
  }

  if (search) {
    hospitals = hospitals.filter(h => 
      h.name.toLowerCase().includes(search) || 
      h.address_line1.toLowerCase().includes(search) ||
      h.address_city.toLowerCase().includes(search) ||
      h.specialties.some(s => s.toLowerCase().includes(search))
    );
  }

  return NextResponse.json({ hospitals });
}
