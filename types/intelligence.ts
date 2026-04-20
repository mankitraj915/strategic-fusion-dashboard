export type SourceType = "OSINT" | "HUMINT" | "IMINT" | "LORA_TELEMETRY";

export interface IntelligenceNode {
  id: string;
  source: SourceType;
  lat: number;
  lng: number;
  timestamp: string; // ISO‑8601 string
  metadata: Record<string, any>; // flexible payload for report text, image URLs, etc.
}
