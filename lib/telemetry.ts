import { IntelligenceNode } from "@/types/intelligence";

/** A raw telemetry node that might be missing coordinates */
export interface RawTelemetryNode {
  id: string;
  source: "LORA_TELEMETRY";
  lat: number | null;
  lng: number | null;
  timestamp: string;
  metadata: Record<string, any>;
}

export function reconstructPath(points: RawTelemetryNode[]): IntelligenceNode[] {
  // We expect chronologically ordered points. Let's make sure they are sorted.
  const sorted = [...points].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  
  const reconstructed: IntelligenceNode[] = [];
  
  for (let i = 0; i < sorted.length; i++) {
    const pt = sorted[i];
    
    if (pt.lat != null && pt.lng != null) {
      // Valid point
      reconstructed.push({
        id: pt.id || crypto.randomUUID(),
        source: "LORA_TELEMETRY",
        lat: pt.lat,
        lng: pt.lng,
        timestamp: pt.timestamp,
        metadata: { ...pt.metadata, predicted: false }
      });
    } else {
      // Missing point - Interpolate
      // Find previous valid point
      let prevValid: IntelligenceNode | null = null;
      for (let j = i - 1; j >= 0; j--) {
        if (reconstructed[j].lat != null && reconstructed[j].lng != null) {
          prevValid = reconstructed[j];
          break;
        }
      }
      
      // Find next valid point
      let nextValid: RawTelemetryNode | null = null;
      for (let j = i + 1; j < sorted.length; j++) {
        if (sorted[j].lat != null && sorted[j].lng != null) {
          nextValid = sorted[j];
          break;
        }
      }
      
      if (prevValid && nextValid && nextValid.lat != null && nextValid.lng != null) {
        // Interpolate time and coordinates
        const t0 = new Date(prevValid.timestamp).getTime();
        const t1 = new Date(nextValid.timestamp).getTime();
        const t = new Date(pt.timestamp).getTime();
        
        const ratio = (t1 === t0) ? 0.5 : (t - t0) / (t1 - t0);
        
        const interpLat = prevValid.lat + (nextValid.lat - prevValid.lat) * ratio;
        const interpLng = prevValid.lng + (nextValid.lng - prevValid.lng) * ratio;
        
        reconstructed.push({
          id: pt.id || crypto.randomUUID(),
          source: "LORA_TELEMETRY",
          lat: interpLat,
          lng: interpLng,
          timestamp: pt.timestamp,
          metadata: { ...pt.metadata, predicted: true, strategy: "Linear Interpolation" }
        });
      } else if (prevValid) {
        // If no next point, just carry over the last point. Extrapolation via Zero-Order Hold. 
        // Or we could extrapolate linearly if we had 2 previous points... hold is safer.
        reconstructed.push({
          id: pt.id || crypto.randomUUID(),
          source: "LORA_TELEMETRY",
          lat: prevValid.lat,
          lng: prevValid.lng,
          timestamp: pt.timestamp,
          metadata: { ...pt.metadata, predicted: true, strategy: "Zero-Order Hold Extrapolation" }
        });
      }
    }
  }
  
  return reconstructed;
}
