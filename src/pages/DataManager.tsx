import { useState } from 'react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import shp from 'shpjs';
import { kml as kmlToGeoJson, gpx as gpxToGeoJson } from '@tmcw/togeojson';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { GlassCard, SectionTitle } from '../components/Cards';
import { genCtdRecords } from '../lib/sampleData';
import { useData, looksLikeCtdRows } from '../lib/DataContext';

const IMPORT_FORMATS = ['CSV', 'Excel (.xlsx)', 'GeoJSON', 'Shapefile (.zip)', 'KML', 'KMZ', 'GPX', 'TXT', 'NetCDF*', 'HDF*', 'DXF*', 'DWG*'];
const EXPORT_FORMATS = ['CSV', 'Excel (.xlsx)', 'GeoJSON', 'KML', 'PDF (table)', 'JSON', 'PNG (raster overlay)*', 'Shapefile*'];

interface Meta { name: string; format: string; features: number; fields: string[]; crs: string; }

export default function DataManager() {
  const { mergeCtdRows, importLog: ctdImportLog, resetToSampleData, usingImportedData } = useData();
  const [rows, setRows] = useState<any[]>(() => genCtdRecords(30));
  const [meta, setMeta] = useState<Meta>({ name: 'sample_ctd_dataset', format: 'generated', features: rows.length, fields: Object.keys(rows[0] || {}), crs: 'EPSG:4326 (assumed)' });
  const [log, setLog] = useState<{ time: string; file: string; rows: number; linked: boolean }[]>([]);
  const [status, setStatus] = useState('');

  function ingestTabular(data: any[], name: string, format: string) {
    const clean = data.filter((r) => r && Object.keys(r).length);
    setRows(clean);
    setMeta({ name, format, features: clean.length, fields: Object.keys(clean[0] || {}), crs: 'n/a (tabular)' });
    let linked = false;
    if (looksLikeCtdRows(clean)) {
      const { added, updated } = mergeCtdRows(clean, name);
      linked = true;
      setStatus(`Imported ${clean.length} rows from ${name} — linked into Live Statistics & CTD Analytics (+${added} new, ${updated} updated).`);
    } else {
      setStatus(`Imported ${clean.length} rows from ${name} (preview/export only — doesn't match the date+station+parameter shape needed to link into CTD Analytics).`);
    }
    setLog((l) => [{ time: new Date().toLocaleTimeString(), file: name, rows: clean.length, linked }, ...l]);
  }

  function ingestGeo(geojson: any, name: string, format: string) {
    const feats = geojson.features || [];
    const flat = feats.map((f: any) => ({ ...f.properties, lon: f.geometry?.coordinates?.[0], lat: f.geometry?.coordinates?.[1] }));
    setRows(flat.length ? flat : feats);
    setMeta({ name, format, features: feats.length, fields: flat[0] ? Object.keys(flat[0]) : ['geometry'], crs: 'EPSG:4326 (assumed)' });
    setLog((l) => [{ time: new Date().toLocaleTimeString(), file: name, rows: feats.length, linked: false }, ...l]);
    setStatus(`Imported ${feats.length} feature(s) from ${name}`);
  }

  async function handleFile(file: File) {
    const ext = file.name.split('.').pop()?.toLowerCase();
    setStatus(`Reading ${file.name}…`);
    try {
      if (ext === 'csv' || ext === 'txt') {
        Papa.parse(file, { header: true, dynamicTyping: true, skipEmptyLines: true, complete: (res: Papa.ParseResult<any>) => ingestTabular(res.data as any[], file.name, 'CSV') });
      } else if (ext === 'xlsx' || ext === 'xls') {
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array' });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const data = XLSX.utils.sheet_to_json(sheet);
        ingestTabular(data, file.name, 'Excel');
      } else if (ext === 'geojson' || ext === 'json') {
        const text = await file.text();
        ingestGeo(JSON.parse(text), file.name, 'GeoJSON');
      } else if (ext === 'zip') {
        const buf = await file.arrayBuffer();
        const geojson: any = await shp(buf);
        ingestGeo(Array.isArray(geojson) ? geojson[0] : geojson, file.name, 'Shapefile');
      } else if (ext === 'kml') {
        const text = await file.text();
        const dom = new DOMParser().parseFromString(text, 'text/xml');
        ingestGeo(kmlToGeoJson(dom), file.name, 'KML');
      } else if (ext === 'kmz') {
        const buf = await file.arrayBuffer();
        const zip = await JSZip.loadAsync(buf);
        const kmlFile = Object.values(zip.files).find((f) => f.name.toLowerCase().endsWith('.kml'));
        if (!kmlFile) throw new Error('No .kml inside .kmz');
        const text = await kmlFile.async('text');
        const dom = new DOMParser().parseFromString(text, 'text/xml');
        ingestGeo(kmlToGeoJson(dom), file.name, 'KMZ');
      } else if (ext === 'gpx') {
        const text = await file.text();
        const dom = new DOMParser().parseFromString(text, 'text/xml');
        ingestGeo(gpxToGeoJson(dom), file.name, 'GPX');
      } else {
        throw new Error(`.${ext} needs a native library (GDAL/OGR for NetCDF/HDF/DXF/DWG) not available client-side. Convert to CSV/GeoJSON first.`);
      }
    } catch (e: any) {
      setStatus('Error: ' + e.message);
    }
  }

  function exportCsv() { saveAs(new Blob([Papa.unparse(rows)], { type: 'text/csv' }), meta.name + '.csv'); }
  function exportExcel() { const ws = XLSX.utils.json_to_sheet(rows); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Data'); XLSX.writeFile(wb, meta.name + '.xlsx'); }
  function exportJson() { saveAs(new Blob([JSON.stringify(rows, null, 2)], { type: 'application/json' }), meta.name + '.json'); }
  function exportGeoJson() {
    const features = rows.filter((r) => r.lat !== undefined && r.lon !== undefined).map((r) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [r.lon, r.lat] }, properties: r }));
    saveAs(new Blob([JSON.stringify({ type: 'FeatureCollection', features }, null, 2)], { type: 'application/geo+json' }), meta.name + '.geojson');
  }
  function exportKml() {
    const places = rows.filter((r) => r.lat !== undefined && r.lon !== undefined).map((r) =>
      `<Placemark><name>${r.station || ''}</name><Point><coordinates>${r.lon},${r.lat},0</coordinates></Point></Placemark>`).join('\n');
    const kmlStr = `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document>${places}</Document></kml>`;
    saveAs(new Blob([kmlStr], { type: 'application/vnd.google-earth.kml+xml' }), meta.name + '.kml');
  }
  async function exportPdf() {
    const { jsPDF } = await import('jspdf');
    await import('jspdf-autotable');
    const doc = new jsPDF();
    doc.setFontSize(14); doc.text(meta.name, 14, 16);
    (doc as any).autoTable({ startY: 22, head: [meta.fields], body: rows.slice(0, 200).map((r) => meta.fields.map((f) => r[f])), styles: { fontSize: 7 }, headStyles: { fillColor: [15, 28, 75] } });
    doc.save(meta.name + '.pdf');
  }

  return (
    <div>
      <SectionTitle sub="Import daily field data or GIS layers, preview metadata, then export to whichever format your next step needs.">
        Data Manager
      </SectionTitle>

      <div className="grid gap-5" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <GlassCard title="Import">
          <div className="flex flex-wrap gap-2 mb-3">{IMPORT_FORMATS.map((f) => <span key={f} className="tag">{f}</span>)}</div>
          <input type="file" accept=".csv,.txt,.xlsx,.xls,.geojson,.json,.zip,.kml,.kmz,.gpx" onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />
          {status && <div className="tag mt-3 inline-block">{status}</div>}
          <p className="text-[11px] text-[var(--text-faint)] mt-3">*NetCDF/HDF/DXF/DWG need GDAL/OGR conversion — export to CSV or GeoJSON first (e.g. `ogr2ogr out.geojson in.dwg` in QGIS/GDAL).</p>
        </GlassCard>

        <GlassCard title="Metadata preview">
          <div className="grid gap-2 text-[12px]">
            <div className="tag !block">Name: <b className="text-white">{meta.name}</b></div>
            <div className="tag !block">Format: <b className="text-white">{meta.format}</b></div>
            <div className="tag !block">Features / rows: <b className="text-white">{meta.features.toLocaleString()}</b></div>
            <div className="tag !block">CRS: <b className="text-white">{meta.crs}</b></div>
            <div className="tag !block">Fields: <b className="text-white">{meta.fields.join(', ')}</b></div>
          </div>
        </GlassCard>
      </div>

      <SectionTitle sub="Exports operate on the currently loaded dataset shown above.">Export</SectionTitle>
      <GlassCard>
        <div className="flex flex-wrap gap-2 mb-4">{EXPORT_FORMATS.map((f) => <span key={f} className="tag">{f}</span>)}</div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-primary" onClick={exportCsv}>Export CSV</button>
          <button className="btn-ghost" onClick={exportExcel}>Export Excel</button>
          <button className="btn-ghost" onClick={exportJson}>Export JSON</button>
          <button className="btn-ghost" onClick={exportGeoJson}>Export GeoJSON</button>
          <button className="btn-ghost" onClick={exportKml}>Export KML</button>
          <button className="btn-magenta" onClick={exportPdf}>Export PDF table</button>
        </div>
        <p className="text-[11px] text-[var(--text-faint)] mt-3">Shapefile export and true GeoTIFF raster export need a binary writer library not yet wired in — PNG snapshot of a rendered layer is available from the Remote Sensing map viewer instead.</p>
      </GlassCard>

      <SectionTitle sub="CSV/Excel imports shaped like date + station + a CTD parameter (salinity, do, temp, ph, turbidity, or depth) automatically flow into Home's Live Statistics, Statistical Analysis → CTD Analytics, and Reports.">Import Log</SectionTitle>
      <GlassCard>
        <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
          <span className="tag">{usingImportedData ? `Live dataset: imported data (${ctdImportLog.length} import${ctdImportLog.length === 1 ? '' : 's'} merged)` : 'Live dataset: sample data'}</span>
          <button className="btn-ghost text-xs" onClick={resetToSampleData}>↺ Reset linked dataset to sample data</button>
        </div>
        <table>
          <thead><tr><th>Time</th><th>File</th><th>Rows / Features</th><th>Linked to CTD Analytics?</th></tr></thead>
          <tbody>{log.map((l, i) => <tr key={i}><td>{l.time}</td><td>{l.file}</td><td>{l.rows}</td><td>{l.linked ? '✓ yes' : '— no'}</td></tr>)}</tbody>
        </table>
        {!log.length && <div className="p-4 text-[12px] text-[var(--text-faint)]">No imports yet this session — sample CTD data is loaded by default.</div>}
      </GlassCard>
    </div>
  );
}
