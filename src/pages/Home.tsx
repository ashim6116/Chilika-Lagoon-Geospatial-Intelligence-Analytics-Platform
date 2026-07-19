import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import L from 'leaflet';
import { GlassCard, KpiCard, SectionTitle } from '../components/Cards';
import { STATIONS, LAGOON_CENTER } from '../lib/sampleData';
import { useData } from '../lib/DataContext';

export default function Home() {
  const { ctdRecords: records, importLog, usingImportedData } = useData();
  const mapRef = useRef<HTMLDivElement>(null);
  const mapObj = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!mapRef.current || mapObj.current) return;
    const map = L.map(mapRef.current, { zoomControl: false, dragging: false, scrollWheelZoom: false }).setView(LAGOON_CENTER, 9.6);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', { subdomains: 'abcd', attribution: '&copy; OSM &copy; CARTO' }).addTo(map);
    STATIONS.forEach((s) => L.circleMarker([s.lat, s.lon], { radius: 3.5, color: '#22d3ee', weight: 1, fillOpacity: 0.8 }).addTo(map));
    mapObj.current = map;
    return () => { map.remove(); mapObj.current = null; };
  }, []);

  const avgSalinity = (records.reduce((s, r) => s + r.salinity, 0) / records.length).toFixed(2);
  const avgDo = (records.reduce((s, r) => s + r.do, 0) / records.length).toFixed(2);
  const avgTemp = (records.reduce((s, r) => s + r.temp, 0) / records.length).toFixed(2);

  const quickLinks = [
    { to: '/remote-sensing', title: 'Remote Sensing', desc: 'NDVI, NDWI, MNDWI, LST, custom band math and live GEE analysis.' },
    { to: '/statistical-analysis', title: 'Statistical Analysis', desc: 'CTD, current meter, bathymetry and water-quality analytics — 15+ chart types.' },
    { to: '/data-manager', title: 'Data Manager', desc: 'Import CSV/Excel/GeoJSON/Shapefile/KML, export to any of eight formats.' },
    { to: '/reports', title: 'Reports', desc: 'Auto-generate editable PDF/DOCX reports with maps, charts and stats.' },
  ];

  return (
    <div>
      <section className="relative rounded-3xl overflow-hidden glass-card p-10 md:p-14 mb-10">
        <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}
          className="font-display font-bold text-3xl md:text-5xl title-grad mb-4 max-w-3xl">
          Chilika Lagoon Geospatial Intelligence &amp; Analytics Platform
        </motion.h1>
        <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.1 }}
          className="text-[var(--text-dim)] max-w-2xl mb-8 leading-relaxed">
          A unified GIS, remote sensing, and statistical analytics workspace for Asia's largest brackish-water lagoon —
          built for scientific research, environmental monitoring and decision support at the Wetland Research &amp; Training Centre.
        </motion.p>
        <div className="flex gap-3 flex-wrap">
          <Link to="/remote-sensing" className="btn-primary">Open Remote Sensing →</Link>
          <Link to="/statistical-analysis" className="btn-ghost">View Analytics</Link>
        </div>
      </section>

      <SectionTitle sub="Live summary across the 33-station monitoring grid, last 30 days.">Live Statistics</SectionTitle>
      <div className="tag mb-3 inline-block">
        {usingImportedData ? `Showing imported data — last import: ${importLog[0].file} (${importLog[0].time})` : 'Showing sample data — import a CSV in Data Manager to replace it everywhere'}
      </div>
      <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))' }}>
        <KpiCard label="Monitoring Stations" value={STATIONS.length} decimals={0} />
        <KpiCard label="Records" value={records.length} decimals={0} />
        <KpiCard label="Avg Salinity" value={+avgSalinity} unit="ppt" />
        <KpiCard label="Avg Dissolved O₂" value={+avgDo} unit="mg/L" />
        <KpiCard label="Avg Temperature" value={+avgTemp} unit="°C" />
      </div>

      <SectionTitle sub="Jump straight into a module.">Quick Access</SectionTitle>
      <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))' }}>
        {quickLinks.map((q) => (
          <Link key={q.to} to={q.to}>
            <GlassCard className="h-full cursor-pointer">
              <div className="font-display font-semibold mb-2">{q.title}</div>
              <div className="text-[12px] text-[var(--text-dim)] leading-relaxed">{q.desc}</div>
            </GlassCard>
          </Link>
        ))}
      </div>

      <SectionTitle sub="Station grid across the lagoon — open Remote Sensing or Statistical Analysis for the full interactive viewer.">Quick Map Preview</SectionTitle>
      <GlassCard className="p-0 overflow-hidden">
        <div ref={mapRef} style={{ height: 320 }} />
      </GlassCard>
    </div>
  );
}
