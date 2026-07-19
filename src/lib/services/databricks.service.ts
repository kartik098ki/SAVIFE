// ─── SAVIFE Databricks Service ──────────────────────────────────────
// Isolated connector for Databricks SQL Serverless Warehouse.
// All Databricks queries are routed through this module.

import { config } from "@/lib/config";

export interface DatabricksFacility {
  name: string;
  description: string | null;
  phone: string | null;
  specialties: string | null;
  latitude: number | null;
  longitude: number | null;
  capacity: number | null;
  numberDoctors: number | null;
  address: string | null;
}

/**
 * Execute a SQL statement against the Databricks SQL warehouse.
 * Returns raw rows and column schema, or null on failure.
 */
async function executeSql(
  statement: string
): Promise<{ rows: any[][]; columns: any[] } | null> {
  if (!config.databricks.enabled) {
    console.log("[DatabricksService] Databricks not configured, skipping.");
    return null;
  }

  try {
    const res = await fetch(
      `https://${config.databricks.host}/api/2.0/sql/statements`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.databricks.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          statement,
          warehouse_id: config.databricks.warehouseId,
        }),
        signal: AbortSignal.timeout(15000),
      }
    );

    if (!res.ok) {
      console.error(
        "[DatabricksService] SQL execution failed:",
        res.status,
        await res.text()
      );
      return null;
    }

    const data = await res.json();
    const rows = data.result?.data_array || [];
    const columns = data.result?.schema?.columns || [];
    return { rows, columns };
  } catch (err) {
    console.error("[DatabricksService] Connection error:", err);
    return null;
  }
}

/**
 * Query the facilities table for hospitals matching a specialty.
 * Returns parsed facility objects.
 */
export async function queryFacilities(
  specialtyDbKey?: string,
  limit: number = 100
): Promise<DatabricksFacility[]> {
  let sql = `
    SELECT name, description, officialPhone, specialties, latitude, longitude, capacity, numberDoctors,
           address_line1, address_city, address_stateOrRegion
    FROM ${config.databricks.facilitiesTable}
  `;

  if (specialtyDbKey) {
    sql += ` WHERE specialties LIKE '%${specialtyDbKey}%'`;
  }
  sql += ` LIMIT ${limit}`;

  const result = await executeSql(sql);
  if (!result || result.rows.length === 0) return [];

  const getColIdx = (name: string) =>
    result.columns.findIndex(
      (c: any) => c.name.toLowerCase() === name.toLowerCase()
    );

  return result.rows.map((row) => {
    const getVal = (colName: string) => {
      const idx = getColIdx(colName);
      return idx !== -1 ? row[idx] : null;
    };

    const lat = parseFloat(getVal("latitude"));
    const lng = parseFloat(getVal("longitude"));

    const addr1 = getVal("address_line1") || "";
    const city = getVal("address_city") || "";
    const state = getVal("address_stateOrRegion") || "";
    const address = [addr1, city, state].filter(Boolean).join(", ");

    return {
      name: getVal("name") || "Healthcare Facility",
      description: getVal("description"),
      phone: getVal("officialPhone"),
      specialties: getVal("specialties"),
      latitude: isNaN(lat) ? null : lat,
      longitude: isNaN(lng) ? null : lng,
      capacity: parseInt(getVal("capacity")) || null,
      numberDoctors: parseInt(getVal("numberDoctors")) || null,
      address,
    };
  });
}

/**
 * Generic query method for custom datasets.
 * Designed for future extensibility — connect any Databricks table.
 */
export async function queryCustomDataset(
  tableName: string,
  filters?: Record<string, string>,
  limit: number = 50
): Promise<any[] | null> {
  let sql = `SELECT * FROM ${tableName}`;
  if (filters && Object.keys(filters).length > 0) {
    const conditions = Object.entries(filters)
      .map(([k, v]) => `${k} = '${v}'`)
      .join(" AND ");
    sql += ` WHERE ${conditions}`;
  }
  sql += ` LIMIT ${limit}`;

  const result = await executeSql(sql);
  if (!result) return null;

  // Convert rows to objects using column names
  return result.rows.map((row) => {
    const obj: Record<string, any> = {};
    result.columns.forEach((col: any, idx: number) => {
      obj[col.name] = row[idx];
    });
    return obj;
  });
}
