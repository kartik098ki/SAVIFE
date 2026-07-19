// SAVIFE Central Configuration Module
// All services read from this instead of process.env directly.
// Every integration is optional and feature-flagged.

export const config = {
  gemini: {
    apiKey: process.env.GEMINI_API_KEY || "",
    model: "gemini-2.0-flash",
    liveModel: "gemini-2.0-flash-live-001",
    enabled: !!process.env.GEMINI_API_KEY,
  },

  databricks: {
    host: process.env.DATABRICKS_HOST || "",
    token: process.env.DATABRICKS_TOKEN || "",
    warehouseId: process.env.DATABRICKS_WAREHOUSE_ID || "",
    enabled:
      !!process.env.DATABRICKS_HOST &&
      !!process.env.DATABRICKS_TOKEN &&
      !!process.env.DATABRICKS_WAREHOUSE_ID,
    facilitiesTable:
      "databricks_virtue_foundation_dataset_dais_2026.virtue_foundation_dataset.facilities",
  },

  googleMaps: {
    apiKey: process.env.GOOGLE_MAPS_API_KEY || "",
    enabled: !!process.env.GOOGLE_MAPS_API_KEY,
    placesUrl: "https://places.googleapis.com/v1/places:searchNearby",
    routesUrl: "https://routes.googleapis.com/directions/v2:computeRoutes",
  },

  pincode: {
    apiKey:
      process.env.PINCODE_API_KEY ||
      "579b464db66ec23bdd000001cdd3946e44ce4aad7209ff7b23ac571b",
    baseUrl: "https://api.data.gov.in/resource/5c2f62fe-5afa-4119-a499-fec9d604d5bd",
  },

  jwt: {
    secret: process.env.JWT_SECRET || "savife-dev-secret",
  },

  firebase: {
    projectId: process.env.FIREBASE_PROJECT_ID || "",
    serverKey: process.env.FIREBASE_SERVER_KEY || "",
    enabled:
      !!process.env.FIREBASE_PROJECT_ID && !!process.env.FIREBASE_SERVER_KEY,
  },

  // Derived feature flags — services check these before making external calls
  features: {
    geminiEnabled: !!process.env.GEMINI_API_KEY,
    databricksEnabled:
      !!process.env.DATABRICKS_HOST &&
      !!process.env.DATABRICKS_TOKEN &&
      !!process.env.DATABRICKS_WAREHOUSE_ID,
    googleMapsEnabled: !!process.env.GOOGLE_MAPS_API_KEY,
    notificationsEnabled:
      !!process.env.FIREBASE_PROJECT_ID && !!process.env.FIREBASE_SERVER_KEY,
  },
};

export type AppConfig = typeof config;
