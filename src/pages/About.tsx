import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import * as turf from '@turf/turf';
import shp from 'shpjs';
import { kml } from '@tmcw/togeojson';
import JSZip from 'jszip';
import { GlassCard, SectionTitle } from '../components/Cards';
import { LAGOON_CENTER } from '../lib/sampleData';

const FACTS = [
  { k: 'Designation', v: 'Ramsar Site (designated 1981) — one of the first in India' },
  { k: 'Type', v: 'Largest brackish-water lagoon in Asia, second largest coastal lagoon in the world' },
  { k: 'Location', v: 'East coast of India, Odisha state, along the Bay of Bengal' },
  { k: 'Ecological role', v: 'Wintering ground for over a million migratory birds; Irrawaddy dolphin habitat' },
  { k: 'Biodiversity', v: '225+ fish species, 350+ bird species, extensive seagrass and mangrove patches' },
];

export default function About() {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapObj = useRef<L.Map | null>(null);
  const boundaryLayer = useRef<L.GeoJSON | null>(null);
  const scaleAdded = useRef(false);
  const [stats, setStats] = useState<{ area: string; perimeter: string; lat: string; lon: string } | null>(null);
  const [status, setStatus] = useState<string>('');

  useEffect(() => {
    if (!mapRef.current || mapObj.current) return;
    const map = L.map(mapRef.current).setView(LAGOON_CENTER, 10);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', { subdomains: 'abcd', attribution: '&copy; OSM &copy; CARTO' }).addTo(map);
    L.control.scale({ position: 'bottomleft', metric: true, imperial: false }).addTo(map);
    scaleAdded.current = true;
    mapObj.current = map;
    return () => { map.remove(); mapObj.current = null; };
  }, []);

  function addGeoJsonToMap(geojson: any) {
    if (!mapObj.current) return;
    if (boundaryLayer.current) mapObj.current.removeLayer(boundaryLayer.current);
    const layer = L.geoJSON(geojson, { style: { color: '#22d3ee', weight: 2, fillOpacity: 0.08, dashArray: '4 6' } }).addTo(mapObj.current);
    boundaryLayer.current = layer;
    const bounds = layer.getBounds();
    mapObj.current.fitBounds(bounds, { padding: [30, 30] });
    const center = bounds.getCenter();

    try {
      const area = turf.area(geojson); // m²
      let perimeter = 0;
      turf.flattenEach(geojson, (f) => { perimeter += turf.length(turf.polygonToLine(f as any) as any, { units: 'kilometers' }); });
      setStats({
        area: (area / 1e6).toFixed(3) + ' km²',
        perimeter: perimeter.toFixed(2) + ' km',
        lat: center.lat.toFixed(5),
        lon: center.lng.toFixed(5),
      });
    } catch {
      setStats({ area: 'n/a (non-polygon geometry)', perimeter: 'n/a', lat: center.lat.toFixed(5), lon: center.lng.toFixed(5) });
    }
  }

  async function handleFile(file: File) {
    setStatus(`Reading ${file.name}…`);
    const ext = file.name.split('.').pop()?.toLowerCase();
    try {
      if (ext === 'geojson' || ext === 'json') {
        const text = await file.text();
        addGeoJsonToMap(JSON.parse(text));
      } else if (ext === 'kml') {
        const text = await file.text();
        const dom = new DOMParser().parseFromString(text, 'text/xml');
        addGeoJsonToMap(kml(dom));
      } else if (ext === 'kmz') {
        const buf = await file.arrayBuffer();
        const zip = await JSZip.loadAsync(buf);
        const kmlFile = Object.values(zip.files).find((f) => f.name.toLowerCase().endsWith('.kml'));
        if (!kmlFile) throw new Error('No .kml found inside .kmz');
        const text = await kmlFile.async('text');
        const dom = new DOMParser().parseFromString(text, 'text/xml');
        addGeoJsonToMap(kml(dom));
      } else if (ext === 'zip' || ext === 'shp') {
        const buf = await file.arrayBuffer();
        const geojson = await shp(buf);
        addGeoJsonToMap(geojson);
      } else {
        throw new Error('Unsupported format — use GeoJSON, KML, KMZ, or a zipped Shapefile (.zip)');
      }
      setStatus(`Loaded ${file.name}`);
    } catch (e: any) {
      setStatus('Error: ' + e.message);
    }
  }

  return (
    <div>
      <SectionTitle sub="Introduction, historical background, ecological importance, and Ramsar Site information.">Chilika Lagoon Overview</SectionTitle>
      <div className="grid gap-4 mb-8" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))' }}>
        {FACTS.map((f) => (
          <GlassCard key={f.k}>
            <div className="text-[11px] uppercase tracking-wide text-[var(--cyan)] font-mono mb-1.5">{f.k}</div>
            <div className="text-[13px] text-[var(--text-dim)] leading-relaxed">{f.v}</div>
          </GlassCard>
        ))}
      </div>
      <GlassCard className="mb-10">
        <p className="text-[13px] text-[var(--text-dim)] leading-relaxed">
          Chilika Lagoon is a shallow, estuarine lagoon at the mouth of the Daya, Bhargavi and other distributaries of the
          Mahanadi river system, connected to the Bay of Bengal by a narrow outer channel. Salinity varies seasonally from
          near-fresh in the monsoon to brackish-marine in summer, driving one of the richest estuarine ecosystems in South
          Asia. It has been protected under the Ramsar Convention since 1981, was removed from the Montreux Record in 2002
          after a successful hydrological restoration of the sea mouth, and continues to be monitored for shoreline change,
          water quality, and biodiversity by the Chilika Development Authority.
        </p>
      </GlassCard>

      <SectionTitle sub="Upload a boundary (Shapefile as .zip, GeoJSON, KML, or KMZ) — the map auto-zooms and computes area, perimeter and centroid.">Study Area</SectionTitle>
      <GlassCard>
        <div className="flex flex-wrap gap-3 items-center mb-4">
          <label className="btn-ghost cursor-pointer !inline-flex !items-center !gap-2 !w-auto">
            Upload boundary file
            <input type="file" accept=".geojson,.json,.kml,.kmz,.zip,.shp" className="hidden"
              onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />
          </label>
          {status && <span className="tag">{status}</span>}
        </div>
        <div className="relative">
          <div ref={mapRef} style={{ height: 480, borderRadius: 14, overflow: 'hidden', border: '1px solid var(--border)' }} />
          {/* North arrow overlay */}
          <div className="absolute top-3 right-3 z-[500] w-9 h-9 rounded-full flex items-center justify-center"
            style={{ background: 'rgba(10,14,35,.75)', border: '1px solid var(--border)' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M12 2L18 20L12 16L6 20L12 2Z" fill="#22d3ee" /></svg>
          </div>
        </div>
        {stats && (
          <div className="grid gap-3 mt-4" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
            <div className="tag !block !text-center py-2">Area<br /><b className="text-white">{stats.area}</b></div>
            <div className="tag !block !text-center py-2">Perimeter<br /><b className="text-white">{stats.perimeter}</b></div>
            <div className="tag !block !text-center py-2">Centroid Lat<br /><b className="text-white">{stats.lat}</b></div>
            <div className="tag !block !text-center py-2">Centroid Lon<br /><b className="text-white">{stats.lon}</b></div>
          </div>
        )}
      </GlassCard>

      <SectionTitle sub="Reference maps.">Location Context</SectionTitle>
      <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))' }}>
        {[
          { title: 'India', center: [22.9, 79.0] as [number, number], zoom: 4 },
          { title: 'Odisha', center: [20.9, 85.1] as [number, number], zoom: 6.3 },
          { title: 'Chilika Lagoon', center: LAGOON_CENTER, zoom: 9.6 },
        ].map((m) => (
          <MiniMap key={m.title} title={m.title} center={m.center} zoom={m.zoom} />
        ))}
      </div>
    </div>
  );
}

function MiniMap({ title, center, zoom }: { title: string; center: [number, number]; zoom: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return undefined;
    const map = L.map(ref.current, { zoomControl: false, dragging: false, scrollWheelZoom: false }).setView(center, zoom);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', { subdomains: 'abcd' }).addTo(map);
    L.circleMarker(LAGOON_CENTER, { radius: 5, color: '#d946ef', fillOpacity: 1 }).addTo(map);
    return () => { map.remove(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <GlassCard className="p-0 overflow-hidden">
      <div className="px-4 py-2.5 text-[12px] font-mono text-[var(--text-dim)] border-b border-[var(--border)]">{title}</div>
      <div ref={ref} style={{ height: 200 }} />
    </GlassCard>
  );
}
