import { NextResponse } from 'next/server';
import type { IntelligenceNode } from '@/types/intelligence';
import { toIntelligenceNode, parseCSV } from '@/lib/transform';
import { reconstructPath, RawTelemetryNode } from '@/lib/telemetry';
import * as xlsx from 'xlsx';

/** Mock OSINT data fetching from MongoDB */
async function fetchMockOSINT() {
  const data = [
    {
      id: 'osint-1',
      source: 'OSINT' as const,
      lat: 12.9716,
      lng: 77.5946,
      timestamp: new Date().toISOString(),
      metadata: { threat_level: 'high', report: 'Sample OSINT report' }
    },
    {
      id: 'osint-2',
      source: 'OSINT' as const,
      lat: 34.0522,
      lng: -118.2437,
      timestamp: new Date().toISOString(),
      metadata: { threat_level: 'medium', report: 'Another OSINT entry' }
    }
  ];
  return data.map(toIntelligenceNode).filter(Boolean) as IntelligenceNode[];
}

/** Mock IMINT data fetching from AWS S3 */
async function fetchMockIMINT() {
  const data = [
    {
      id: 'imint-1',
      source: 'IMINT' as const,
      lat: 48.8566,
      lng: 2.3522,
      timestamp: new Date().toISOString(),
      metadata: {
        imageUrl: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=2072&auto=format&fit=crop',
        description: 'High-res satellite capture'
      }
    }
  ];
  return data.map(toIntelligenceNode).filter(Boolean) as IntelligenceNode[];
}

/** Mock LORA_TELEMETRY Fragmented Stream */
async function fetchMockTelemetry() {
  const now = Date.now();
  const rawStream: RawTelemetryNode[] = [
    {
      id: 'lora-1',
      source: 'LORA_TELEMETRY',
      lat: 51.5074,
      lng: -0.1278,
      timestamp: new Date(now - 100000).toISOString(),
      metadata: { device: 'TRK-90A', signal: -70 }
    },
    {
      id: 'lora-2',
      source: 'LORA_TELEMETRY',
      lat: null,
      lng: null,
      timestamp: new Date(now - 50000).toISOString(),
      metadata: { device: 'TRK-90A', signal: -85 }
    },
    {
      id: 'lora-3',
      source: 'LORA_TELEMETRY',
      lat: 51.5200,
      lng: -0.0900,
      timestamp: new Date(now).toISOString(),
      metadata: { device: 'TRK-90A', signal: -65 }
    }
  ];
  return reconstructPath(rawStream);
}

/** Handle manual file uploads (CSV/JSON/EXCEL/IMG) */
async function handleManualUpload(formData: FormData) {
  const file = formData.get('file') as File | null;
  if (!file) return { nodes: [], errors: ["No file provided"] };
  
  let parsed: any[] = [];
  
  if (file.name.endsWith('.csv')) {
    const content = await file.text();
    parsed = parseCSV(content);
  } else if (file.name.endsWith('.json')) {
    const content = await file.text();
    try {
      parsed = JSON.parse(content);
      if (!Array.isArray(parsed)) parsed = [parsed];
    } catch {
      return { nodes: [], errors: ["Invalid JSON format"] };
    }
  } else if (file.type.startsWith('image/') || file.name.endsWith('.jpg') || file.name.endsWith('.jpeg')) {
    const imageUrl = URL.createObjectURL(new Blob([await file.arrayBuffer()]));
    const nodeObj = {
      id: crypto.randomUUID(),
      source: 'IMINT' as const,
      lat: 25.0 + Math.random() * 20,
      lng: 50.0 + Math.random() * 20,
      timestamp: new Date().toISOString(),
      metadata: { imageUrl, description: file.name }
    };
    const node = toIntelligenceNode(nodeObj);
    return { nodes: node ? [node] : [], errors: [] };
  } else if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
    const buffer = await file.arrayBuffer();
    const workbook = xlsx.read(buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    if (sheetName) {
      parsed = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName]);
    }
  }

  const errors: string[] = [];
  const nodes = parsed.map((item, idx) => {
    item.id = item.id || `Row-${idx + 1}`;
    const { validateCoordinate } = require('@/lib/transform');
    const validation = validateCoordinate(item.lat, item.lng);
    if (!validation.valid) {
      errors.push(`Row ${item.id}: ${validation.error}`);
      return null;
    }
    return toIntelligenceNode({
      id: item.id,
      source: item.source || 'HUMINT',
      lat: item.lat,
      lng: item.lng,
      timestamp: item.timestamp,
      metadata: item
    });
  }).filter(Boolean) as IntelligenceNode[];
  
  return { nodes, errors };
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  const type = url.searchParams.get('type'); 

  if (type === 'osint') return NextResponse.json(await fetchMockOSINT());
  if (type === 'imint') return NextResponse.json(await fetchMockIMINT());
  if (type === 'lora') return NextResponse.json(await fetchMockTelemetry());

  const contentType = request.headers.get('content-type') ?? '';
  if (contentType.includes('multipart/form-data')) {
    const formData = await request.formData();
    const result = await handleManualUpload(formData);
    return NextResponse.json(result);
  }

  return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
}

// GET endpoint to retrieve all nodes (OSINT + IMINT + LORA)
export async function GET() {
  const [osint, imint, lora] = await Promise.all([
    fetchMockOSINT(), 
    fetchMockIMINT(),
    fetchMockTelemetry()
  ]);
  const allNodes = [...osint, ...imint, ...lora];
  return NextResponse.json(allNodes);
}
