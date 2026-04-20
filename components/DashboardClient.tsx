"use client";

import { useState, useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap, Polyline } from "react-leaflet";
import L from "leaflet";
import { useIntelligenceNodes } from "@/lib/useIntelligenceNodes";
import type { IntelligenceNode } from "@/types/intelligence";

const createIcon = (color: string, isHollow: boolean = false) =>
  new L.DivIcon({
    html: `<div style="background:${isHollow ? 'transparent' : color};width:16px;height:16px;border-radius:50%;border:2px solid ${color};box-shadow: 0 0 10px ${color}"></div>`,
    className: "",
    iconSize: [20, 20],
    iconAnchor: [10, 10]
  });

function MapUpdater({ center, targetCenter }: { center: [number, number], targetCenter: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (targetCenter) {
      map.flyTo(targetCenter, 8, { duration: 1.5 });
    } else {
      map.setView(center, map.getZoom());
    }
  }, [center, targetCenter, map]);
  return null;
}

export default function DashboardClient() {
  const { nodes, refresh } = useIntelligenceNodes();
  const [filters, setFilters] = useState({ OSINT: true, HUMINT: true, IMINT: true, LORA_TELEMETRY: true });
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [targetCenter, setTargetCenter] = useState<[number, number] | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  const defaultCenter: [number, number] = [20, 0];
  const center = nodes[0]
    ? ([nodes[0].lat, nodes[0].lng] as [number, number])
    : defaultCenter;

  const handleFilterChange = (source: string) => {
    setFilters(prev => ({ ...prev, [source]: !prev[source as keyof typeof prev] }));
  };

  const uploadFile = async (file: File) => {
    setUploading(true);
    setMessage("Processing...");
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await fetch("/api/ingest", {
        method: "POST",
        body: formData
      });
      if (!res.ok) throw new Error("Upload failed");
      
      const data = await res.json();
      if (data.errors && data.errors.length > 0) {
        setMessage(`Rejections: ${data.errors.join(' | ')}`);
      } else {
        setMessage("Upload successful! All records anchored.");
      }
      refresh();
    } catch (err) {
      setMessage("Error uploading file.");
    } finally {
      setUploading(false);
      setTimeout(() => setMessage(null), 8000);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      uploadFile(e.dataTransfer.files[0]);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      uploadFile(e.target.files[0]);
    }
  };

  const filteredNodes = nodes.filter(node => 
    filters[node.source as keyof typeof filters] &&
    (searchTerm === "" || 
      node.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      node.source.toLowerCase().includes(searchTerm.toLowerCase()) ||
      JSON.stringify(node.metadata).toLowerCase().includes(searchTerm.toLowerCase())
    )
  );

  const recent = [...filteredNodes]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 10);

  const loraPositions: [number, number][] = [...nodes]
    .filter(n => n.source === "LORA_TELEMETRY" && filters["LORA_TELEMETRY"])
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
    .map(n => [n.lat, n.lng]);

  return (
    <main className="flex h-screen bg-gray-900 text-gray-100 overflow-hidden font-sans">
      <aside className="w-80 p-6 bg-[#0a0a0a] z-10 shadow-[5px_0_15px_rgba(0,0,0,0.5)] flex flex-col h-full border-r border-gray-800 absolute top-0 left-0">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-wider text-white mb-1">FUSION CENTER</h1>
          <p className="text-[10px] text-gray-400 uppercase tracking-widest">Global Intelligence</p>
        </div>

        <div className="mb-6">
          <input 
            type="text" 
            placeholder="Search nodes, sources, metadata..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-gray-900 border border-gray-700 rounded p-2 text-xs text-gray-200 focus:outline-none focus:border-blue-500"
          />
        </div>

        <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-3 border-b border-gray-800 pb-2">Source Toggle</h2>
        <div className="space-y-3 mb-6">
          {Object.keys(filters).map(src => {
            const color = src === "OSINT" ? "bg-blue-500" : src === "HUMINT" ? "bg-green-500" : src === "LORA_TELEMETRY" ? "bg-orange-500" : "bg-red-500";
            const displayName = src === "LORA_TELEMETRY" ? "Telemetry Reconstruction" : src;
            return (
              <label key={src} className="flex items-center cursor-pointer group">
                <input
                  type="checkbox"
                  checked={filters[src as keyof typeof filters]}
                  onChange={() => handleFilterChange(src)}
                  className="hidden"
                />
                <div className={`w-4 h-4 rounded-sm border mr-3 flex items-center justify-center transition-all duration-200 
                  ${filters[src as keyof typeof filters] ? color + ' border-transparent shadow-[0_0_8px_' + color.replace('bg-', '') + ']' : 'border-gray-600 bg-transparent'}`}>
                  {filters[src as keyof typeof filters] && <span className="text-white text-[10px] font-bold">✓</span>}
                </div>
                <span className="text-sm font-medium text-gray-300 group-hover:text-white transition-colors">
                  {displayName}
                  {src === "IMINT" && " (Red)"} 
                  {src === "OSINT" && " (Blue)"} 
                  {src === "HUMINT" && " (Green)"}
                  {src === "LORA_TELEMETRY" && " (Orange)"}
                </span>
              </label>
            );
          })}
        </div>

        <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-3 border-b border-gray-800 pb-2">Manual Ingestion</h2>
        <div 
          className={`relative flex flex-col items-center justify-center p-4 border border-dashed rounded-lg mb-4 transition-all duration-300
            ${dragActive ? 'border-blue-500 bg-blue-500/10 scale-[1.02]' : 'border-gray-700 bg-gray-900/50 hover:bg-gray-800 hover:border-gray-500'}`}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
        >
          <input 
            type="file" 
            accept=".csv,.json,.xls,.xlsx,image/*" 
            onChange={handleChange} 
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" 
            disabled={uploading}
          />
          <div className="text-center pointer-events-none">
            <svg className="mx-auto h-6 w-6 text-gray-500 mb-1" stroke="currentColor" fill="none" viewBox="0 0 48 48">
              <path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <p className="text-xs text-gray-300 font-medium">Drag files here</p>
            <p className="text-[9px] text-gray-500 uppercase mt-1 tracking-wider">CSV, JSON, EXCEL, JPEG</p>
          </div>
        </div>
        {message && <div className={`text-[10px] p-2 rounded font-medium overflow-y-auto max-h-24 ${message.includes('Rejections') || message.includes('Error') ? 'bg-red-900/30 text-red-400 border border-red-900/50' : 'bg-green-900/30 text-green-400 border border-green-900/50'}`}>{message}</div>}

        <div className="mt-auto pt-4 flex-1 overflow-hidden flex flex-col">
          <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-3 border-b border-gray-800 pb-2">Live Intelligence Feed</h2>
          <ul className="space-y-3 overflow-y-auto flex-1 pr-2 scrollbar-thin scrollbar-thumb-gray-800 scrollbar-track-transparent">
            {recent.map(node => (
              <li 
                key={node.id} 
                className="text-xs group cursor-pointer hover:bg-gray-800/50 p-1.5 -mx-1.5 rounded transition-colors"
                onClick={() => setTargetCenter([node.lat, node.lng])}
              >
                <div className="flex justify-between items-center mb-1">
                  <span className={`px-2 py-[2px] rounded text-[9px] font-bold tracking-widest uppercase
                    ${node.source === 'OSINT' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' : 
                      node.source === 'HUMINT' ? 'bg-green-500/20 text-green-400 border border-green-500/30' : 
                      node.source === 'LORA_TELEMETRY' ? 'bg-orange-500/20 text-orange-400 border border-orange-500/30' :
                      'bg-red-500/20 text-red-400 border border-red-500/30'}`}>
                    {node.source === 'LORA_TELEMETRY' && node.metadata?.predicted ? 'PREDICTED' : node.source}
                  </span>
                  <span className="text-[10px] text-gray-600 group-hover:text-gray-400 transition-colors">
                    {new Date(node.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                  </span>
                </div>
                <div className="text-gray-400 truncate mt-[2px] group-hover:text-gray-300 transition-colors">
                  {node.source === "IMINT" ? "Imagery payload ready (Click to Pan)" : node.metadata.report || node.metadata.description || (node.metadata.predicted ? 'Interpolated telemetry' : 'Verified telemetry anchored')}
                </div>
              </li>
            ))}
            {recent.length === 0 && <li className="text-gray-600 text-xs italic text-center mt-4">No data matches criteria.</li>}
          </ul>
        </div>
      </aside>
      
      <section className="flex-1 relative bg-[#050505] ml-80">
        <MapContainer
          center={center}
          zoom={4}
          style={{ height: '100%', width: '100%' }}
          scrollWheelZoom={true}
          zoomControl={false}
        >
          <MapUpdater center={center} targetCenter={targetCenter} />
          <TileLayer
            attribution='&copy; <a href="https://www.esri.com/">Esri</a>'
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
          />
          
          {filters["LORA_TELEMETRY"] && loraPositions.length > 1 && (
            <Polyline positions={loraPositions} pathOptions={{ color: '#f97316', dashArray: '5, 10', weight: 2 }} />
          )}

          {filteredNodes.map(node => {
            let color = "#3b82f6"; // OSINT (Blue)
            if (node.source === "HUMINT") color = "#10b981"; // Green
            if (node.source === "IMINT") color = "#ef4444"; // Red
            if (node.source === "LORA_TELEMETRY") color = node.metadata?.predicted ? "#f97316" : "#3b82f6"; // Orange if hollow, Blue if solid
            const isHollow = node.source === "LORA_TELEMETRY" && node.metadata?.predicted;

            return (
              <Marker
                key={node.id}
                position={[node.lat, node.lng]}
                icon={createIcon(color, isHollow)}
                eventHandlers={{
                  mouseover: (e) => e.target.openPopup(),
                  mouseout: (e) => e.target.closePopup(),
                }}
              >
                <Popup closeButton={false} autoPan={false}>
                  <div className="bg-[#111] text-gray-100 p-4 rounded-lg shadow-[0_10px_30px_rgba(0,0,0,0.8)] border border-gray-700 min-w-[240px] max-w-[280px]">
                    <div className="flex justify-between items-center mb-3">
                      <strong className={`px-2 py-[2px] rounded text-[10px] tracking-widest font-bold uppercase text-white ${isHollow ? 'text-orange-500 border border-orange-500 bg-transparent' : 'text-white'}`} style={!isHollow ? { backgroundColor: color } : {}}>
                        {node.source} {isHollow && '(PREDICTED)'}
                      </strong>
                      <span className="text-[10px] text-gray-500 uppercase tracking-wider">
                        {new Date(node.timestamp).toLocaleDateString()}
                      </span>
                    </div>
                    
                    {node.source === "IMINT" && node.metadata?.imageUrl ? (
                      <div className="mt-3">
                        <img src={node.metadata.imageUrl} alt="Satellite imagery" className="w-full h-36 object-cover rounded border border-gray-800 shadow-inner" />
                        {node.metadata.description && <p className="text-xs mt-3 text-gray-400 font-medium leading-relaxed">{node.metadata.description}</p>}
                      </div>
                    ) : (
                      <div className="mt-3">
                        <table className="w-full text-left text-xs border-collapse">
                          <tbody>
                            {Object.entries(node.metadata).map(([k, v]) => {
                              if (k === 'predicted') return null;
                              return (
                                <tr key={k} className="border-b border-gray-800/50 last:border-0 hover:bg-gray-800/30 transition-colors">
                                  <td className="py-1.5 pr-3 font-bold uppercase tracking-widest text-gray-500 w-1/3">{k.replace('_', ' ')}</td>
                                  <td className="py-1.5 text-gray-200 font-medium truncate max-w-[150px]">{String(v)}</td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </section>
    </main>
  );
}
