import type { IntelligenceNode } from "../types/intelligence";

export function validateCoordinate(lat: any, lng: any): { valid: boolean, error?: string } {
  const nLat = Number(lat);
  const nLng = Number(lng);
  
  if (lat == null || lng == null || lat === '' || lng === '') {
    return { valid: false, error: "Missing coordinates. Both latitude and longitude are required." };
  }
  
  if (isNaN(nLat) || isNaN(nLng)) {
    return { valid: false, error: "Non-numeric coordinates provided." };
  }
  
  // Inversion Check
  if ((nLat < -90 || nLat > 90) && (nLng >= -90 && nLng <= 90)) {
    return { valid: false, error: `Inverted coordinates detected (Lat: ${nLat}, Lng: ${nLng}). Please correct to Lat/Long format.` };
  }
  
  if (nLat < -90 || nLat > 90) return { valid: false, error: `Latitude out of bounds (${nLat}). Must be between -90 and 90.` };
  if (nLng < -180 || nLng > 180) return { valid: false, error: `Longitude out of bounds (${nLng}). Must be between -180 and 180.` };
  
  return { valid: true };
}

export function isValidCoordinate(lat: any, lng: any): boolean {
  return validateCoordinate(lat, lng).valid;
}

/**
 * Convert raw input data into the unified IntelligenceNode format.
 * Returns { node, error } structure.
 */
export function toIntelligenceNodeWithError(data: any): { node?: IntelligenceNode, error?: string } {
  const validation = validateCoordinate(data.lat, data.lng);
  if (!validation.valid) {
    return { error: `Row ${data.id || 'Unknown'}: ${validation.error}` };
  }

  const node: IntelligenceNode = {
    id: data.id ?? crypto.randomUUID(),
    source: data.source,
    lat: Number(data.lat),
    lng: Number(data.lng),
    timestamp: data.timestamp ?? new Date().toISOString(),
    metadata: data.metadata ?? {}
  };
  return { node };
}

/**
 * Legacy wrapper for mock connectors ensuring backward compatibility
 */
export function toIntelligenceNode(data: any): IntelligenceNode | null {
  return toIntelligenceNodeWithError(data).node || null;
}

/**
 * Parse CSV string into array of objects.
 * Very simple parser – assumes header row and comma delimiter.
 */
export function parseCSV(csv: string): any[] {
  const lines = csv.trim().split(/\r?\n/);
  const header = lines[0].split(",").map(h => h.trim());
  const rows = lines.slice(1);
  return rows.map(line => {
    const values = line.split(",").map(v => v.trim());
    const obj: any = {};
    header.forEach((key, i) => {
      obj[key] = values[i];
    });
    return obj;
  });
}
