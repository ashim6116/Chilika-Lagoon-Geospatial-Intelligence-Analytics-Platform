import { useEffect, useRef, useState } from 'react';
import { fromArrayBuffer } from 'geotiff';
import L from 'leaflet';
import { GlassCard, SectionTitle } from '../components/Cards';
import { INDEX_LIBRARY, evaluateCustomExpression, stats as computeStats, type BandSet } from '../lib/indices';
import { LAGOON_CENTER, LAGOON_BOUNDS } from '../lib/sampleData';
import { useLocation } from 'react-router-dom';

const SATELLITES = [
  'Landsat 5 TM', 'Landsat 7 ETM+', 'Landsat 8 OLI', 'Landsat 9', 'Sentinel-1 SAR', 'Sentinel-2 MSI',
  'Sentinel-3', 'MODIS', 'Planet', 'WorldView', 'UAV / Drone',
];
const UPLOAD_FORMATS = ['TIFF', 'GeoTIFF', 'IMG*', 'JPEG2000*', 'HDF*', 'NetCDF*', 'ECW*', 'ASCII Grid*', 'DEM (GeoTIFF)', 'Shapefile', 'GeoJSON', 'KML/KMZ'];

interface RasterData { bands: Float32Array[]; width: number; height: number; bbox: [number, number, number, number]; fileName: string; }

const BASEMAPS: Record<string, string> = {
  'Carto Dark': 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
  'Carto Light': 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
  OpenStreetMap: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  'Esri Satellite': 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  'Esri Streets': 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
  'Esri Terrain': 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Terrain_Base/MapServer/tile/{z}/{y}/{x}',
};

export default function RemoteSensing() {
  const location = useLocation() as any;
  const [raster, setRaster] = useState<RasterData | null>(null);
  const [bandMap, setBandMap] = useState<Record<string, number>>({});
  const [selectedIndex, setSelectedIndex] = useState(location.state?.setIndex || 'NDVI');
  const [customExpr, setCustomExpr] = useState('(Band4 - Band3) / (Band4 + Band3)');
  const [statusMsg, setStatusMsg] = useState('');
  const [resultStats, setResultStats] = useState<{ min: number; max: number; mean: number; std: number } | null>(null);
  const [basemap, setBasemap] = useState('Carto Dark');
  const [overlayOpacity, setOverlayOpacity] = useState(0.85);
  const [coords, setCoords] = useState('—');
  const [kClusters, setKClusters] = useState(4);

  const mapRef = useRef<HTMLDivElement>(null);
  const mapObj = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const overlayRef = useRef<L.ImageOverlay | null>(null);

  useEffect(() => {
    if (!mapRef.current || mapObj.current) return;
    const map = L.map(mapRef.current).setView(LAGOON_CENTER, 10);
    tileLayerRef.current = L.tileLayer(BASEMAPS[basemap], { subdomains: 'abcd', maxZoom: 19 }).addTo(map);
    L.control.scale({ position: 'bottomleft', metric: true, imperial: false }).addTo(map);
    map.on('mousemove', (e) => setCoords(`${e.latlng.lat.toFixed(4)}, ${e.latlng.lng.toFixed(4)}`));
    mapObj.current = map;
    return () => { map.remove(); mapObj.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mapObj.current || !tileLayerRef.current) return;
    mapObj.current.removeLayer(tileLayerRef.current);
    tileLayerRef.current = L.tileLayer(BASEMAPS[basemap], { subdomains: 'abcd', maxZoom: 19 }).addTo(mapObj.current);
    overlayRef.current?.bringToFront();
  }, [basemap]);

  async function handleRasterUpload(file: File) {
    setStatusMsg(`Reading ${file.name}…`);
    try {
      const buf = await file.arrayBuffer();
      const tiff = await fromArrayBuffer(buf);
      const image = await tiff.getImage();
      const rasters = await image.readRasters();
      const width = image.getWidth(), height = image.getHeight();
      const bbox = image.getBoundingBox() as [number, number, number, number];
      const bands: Float32Array[] = [];
      const count = (rasters as any).length;
      for (let i = 0; i < count; i++) bands.push(Float32Array.from((rasters as any)[i] as ArrayLike<number>));
      setRaster({ bands, width, height, bbox, fileName: file.name });
      const defaultMap: Record<string, number> = {};
      ['BLUE', 'GREEN', 'RED', 'NIR', 'SWIR1', 'SWIR2', 'THERMAL'].forEach((name, idx) => { if (idx < count) defaultMap[name] = idx; });
      setBandMap(defaultMap);
      setStatusMsg(`Loaded ${file.name} — ${width}×${height}px, ${count} band(s).`);
    } catch (e: any) {
      setStatusMsg('Error reading raster: ' + e.message);
    }
  }

  function paintOverlay(values: Float32Array, width: number, height: number, bbox: [number, number, number, number]) {
    const st = computeStats(values);
    setResultStats(st);
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    const img = ctx.createImageData(width, height);
    for (let i = 0; i < values.length; i++) {
      const t = st.max > st.min ? (values[i] - st.min) / (st.max - st.min) : 0.5;
      const [r, g, b] = rampWarm(t);
      img.data[i * 4] = r; img.data[i * 4 + 1] = g; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = Math.round(255 * overlayOpacity);
    }
    ctx.putImageData(img, 0, 0);
    const url = canvas.toDataURL();
    if (!mapObj.current) return;
    if (overlayRef.current) mapObj.current.removeLayer(overlayRef.current);
    const bounds: L.LatLngBoundsExpression = [[bbox[1], bbox[0]], [bbox[3], bbox[2]]];
    overlayRef.current = L.imageOverlay(url, bounds, { opacity: 1 }).addTo(mapObj.current);
    mapObj.current.fitBounds(bounds, { padding: [20, 20] });
  }

  function runIndex() {
    if (!raster) { setStatusMsg('Upload a GeoTIFF first.'); return; }
    const def = INDEX_LIBRARY.find((d) => d.key === selectedIndex)!;
    const missing = def.requiredBands.filter((b) => bandMap[b] === undefined);
    if (missing.length) { setStatusMsg(`Map these bands first: ${missing.join(', ')}`); return; }
    const bandSet: BandSet = {};
    def.requiredBands.forEach((b) => { bandSet[b] = raster.bands[bandMap[b]]; });
    const result = def.compute(bandSet);
    paintOverlay(result, raster.width, raster.height, raster.bbox);
    setStatusMsg(`${def.label} computed over ${raster.fileName}.`);
  }

  function runCustom() {
    if (!raster) { setStatusMsg('Upload a GeoTIFF first.'); return; }
    const bandSet: BandSet = {};
    raster.bands.forEach((b, i) => { bandSet['Band' + (i + 1)] = b; });
    try {
      const result = evaluateCustomExpression(customExpr, bandSet, raster.bands[0].length);
      paintOverlay(result, raster.width, raster.height, raster.bbox);
      setStatusMsg('Custom expression computed.');
    } catch (e: any) {
      setStatusMsg('Expression error: ' + e.message);
    }
  }

  function runKMeans() {
    if (!raster) { setStatusMsg('Upload a GeoTIFF first.'); return; }
    const n = raster.bands[0].length;
    const dims = raster.bands.length;
    // init centroids randomly from sample pixels
    let centroids = Array.from({ length: kClusters }, () => {
      const idx = Math.floor(Math.random() * n);
      return raster.bands.map((b) => b[idx]);
    });
    const labels = new Int32Array(n);
    const ITERS = 6;
    for (let iter = 0; iter < ITERS; iter++) {
      for (let p = 0; p < n; p++) {
        let best = 0, bestDist = Infinity;
        for (let c = 0; c < kClusters; c++) {
          let d = 0;
          for (let dm = 0; dm < dims; dm++) { const diff = raster.bands[dm][p] - centroids[c][dm]; d += diff * diff; }
          if (d < bestDist) { bestDist = d; best = c; }
        }
        labels[p] = best;
      }
      const sums = Array.from({ length: kClusters }, () => new Array(dims).fill(0));
      const counts = new Array(kClusters).fill(0);
      for (let p = 0; p < n; p++) { counts[labels[p]]++; for (let dm = 0; dm < dims; dm++) sums[labels[p]][dm] += raster.bands[dm][p]; }
      centroids = centroids.map((c, ci) => counts[ci] ? c.map((_, dm) => sums[ci][dm] / counts[ci]) : c);
    }
    const values = Float32Array.from(labels);
    paintOverlay(values, raster.width, raster.height, raster.bbox);
    setStatusMsg(`Unsupervised k-means classification (k=${kClusters}) rendered. Supervised RF/SVM/CART/KNN/Max-Likelihood need labeled training samples + a training backend — see roadmap below.`);
  }

  return (
    <div>
      <SectionTitle sub="A lightweight, in-browser Earth Engine-style workspace: upload imagery, compute real spectral indices, run unsupervised classification, or connect live Earth Engine compute.">
        Remote Sensing
      </SectionTitle>

      <GlassCard className="mb-5">
        <div className="text-[11px] uppercase tracking-wide text-[var(--text-dim)] font-semibold mb-2.5">Supported Satellite Datasets</div>
        <div className="flex flex-wrap gap-2 mb-4">{SATELLITES.map((s) => <span key={s} className="tag">{s}</span>)}</div>
        <div className="text-[11px] uppercase tracking-wide text-[var(--text-dim)] font-semibold mb-2.5">Upload Formats</div>
        <div className="flex flex-wrap gap-2">{UPLOAD_FORMATS.map((s) => <span key={s} className="tag">{s}</span>)}</div>
        <p className="text-[11px] text-[var(--text-faint)] mt-3">*Formats marked with an asterisk need a native conversion library (GDAL) that isn't available client-side — convert to GeoTIFF first (e.g. in QGIS: Raster → Conversion → Translate) and upload that.</p>
      </GlassCard>

      <div className="grid gap-5" style={{ gridTemplateColumns: '1.05fr .95fr' }}>
        <GlassCard title="1 · Upload imagery (GeoTIFF)">
          <input type="file" accept=".tif,.tiff" onChange={(e) => e.target.files?.[0] && handleRasterUpload(e.target.files[0])} />
          {raster && (
            <div className="flex flex-wrap gap-2 mt-3">
              <span className="tag">{raster.fileName}</span>
              <span className="tag">{raster.width}×{raster.height}px</span>
              <span className="tag">{raster.bands.length} band(s)</span>
            </div>
          )}
          {raster && (
            <div className="mt-4">
              <div className="text-[11px] text-[var(--text-dim)] mb-2">Map logical bands → file bands (defaults to sequential order):</div>
              <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(110px,1fr))' }}>
                {['BLUE', 'GREEN', 'RED', 'NIR', 'SWIR1', 'SWIR2', 'THERMAL'].map((name) => (
                  <div key={name}>
                    <label>{name}</label>
                    <select value={bandMap[name] ?? ''} onChange={(e) => setBandMap((m) => ({ ...m, [name]: +e.target.value }))}>
                      <option value="">—</option>
                      {raster.bands.map((_, i) => <option key={i} value={i}>Band {i + 1}</option>)}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}
        </GlassCard>

        <GlassCard title="2 · Compute an index">
          <label>Index</label>
          <select value={selectedIndex} onChange={(e) => setSelectedIndex(e.target.value)}>
            {['Vegetation', 'Water', 'Urban', 'Burn', 'Soil', 'Coastal', 'Temperature'].map((cat) => (
              <optgroup key={cat} label={cat}>
                {INDEX_LIBRARY.filter((d) => d.category === cat).map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
              </optgroup>
            ))}
          </select>
          <div className="text-[11px] text-[var(--text-faint)] mt-1.5 mb-3">Requires: {INDEX_LIBRARY.find((d) => d.key === selectedIndex)?.requiredBands.join(', ')}</div>
          <button className="btn-primary w-full" onClick={runIndex}>Compute index</button>

          <div className="mt-5 pt-4" style={{ borderTop: '1px solid var(--border)' }}>
            <label>Custom band math (e.g. (Band4-Band3)/(Band4+Band3))</label>
            <textarea rows={2} value={customExpr} onChange={(e) => setCustomExpr(e.target.value)} />
            <button className="btn-ghost w-full mt-2" onClick={runCustom}>Run custom expression</button>
          </div>

          <div className="mt-5 pt-4" style={{ borderTop: '1px solid var(--border)' }}>
            <label>Unsupervised classification — k-means (k = {kClusters})</label>
            <input type="range" min={2} max={8} value={kClusters} onChange={(e) => setKClusters(+e.target.value)} />
            <button className="btn-magenta w-full mt-2" onClick={runKMeans}>Run k-means classification</button>
          </div>
        </GlassCard>
      </div>

      {statusMsg && <div className="tag mt-4 inline-block">{statusMsg}</div>}

      <SectionTitle sub="Layer control, opacity, basemap switch, coordinates readout, scale bar. Click-to-identify pixel values coming with the raster picker upgrade.">Map Viewer</SectionTitle>
      <GlassCard>
        <div className="flex flex-wrap gap-3 items-center mb-3">
          <select value={basemap} onChange={(e) => setBasemap(e.target.value)} style={{ width: 'auto' }}>
            {Object.keys(BASEMAPS).map((b) => <option key={b}>{b}</option>)}
          </select>
          <div className="flex items-center gap-2 text-[11px] font-mono text-[var(--text-dim)]">
            Overlay opacity
            <input type="range" min={0.1} max={1} step={0.05} value={overlayOpacity} onChange={(e) => { setOverlayOpacity(+e.target.value); overlayRef.current?.setOpacity(+e.target.value); }} />
          </div>
          <span className="tag ml-auto">📍 {coords}</span>
        </div>
        <div ref={mapRef} style={{ height: 480, borderRadius: 14, overflow: 'hidden', border: '1px solid var(--border)' }} />
      </GlassCard>

      {resultStats && (
        <GlassCard className="mt-5" title="Result Statistics">
          <div className="flex flex-wrap gap-2">
            <span className="tag">min: {resultStats.min.toFixed(4)}</span>
            <span className="tag">max: {resultStats.max.toFixed(4)}</span>
            <span className="tag">mean: {resultStats.mean.toFixed(4)}</span>
            <span className="tag">std: {resultStats.std.toFixed(4)}</span>
          </div>
        </GlassCard>
      )}

      <PythonEditor />
      <GeeWorkspace />
      <ProcessingRoadmap />
    </div>
  );
}

function rampWarm(t: number): [number, number, number] {
  const stops: [number, number, number][] = [[120, 53, 15], [202, 138, 4], [132, 204, 22], [22, 163, 74], [2, 44, 34]];
  const seg = t * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(seg));
  const f = seg - i;
  const c1 = stops[i], c2 = stops[i + 1];
  return [Math.round(c1[0] + (c2[0] - c1[0]) * f), Math.round(c1[1] + (c2[1] - c1[1]) * f), Math.round(c1[2] + (c2[2] - c1[2]) * f)];
}

/* ---------------- Python (Pyodide) script editor ---------------- */
declare global { interface Window { loadPyodide?: any; pyodide?: any; } }

function PythonEditor() {
  const [code, setCode] = useState(`import numpy as np\nimport pandas as pd\n\narr = np.array([12.4, 15.1, 9.8, 20.3, 14.7])\nprint("mean:", arr.mean())\nprint("std:", arr.std())\ndf = pd.DataFrame({"salinity": arr})\nprint(df.describe())`);
  const [output, setOutput] = useState('Ready. numpy + pandas run fully in-browser via Pyodide (WebAssembly) — no server involved. First run downloads the runtime (~10MB) from jsdelivr.');
  const [loading, setLoading] = useState(false);

  async function run() {
    setLoading(true); setOutput('Loading Python runtime…');
    try {
      if (!window.pyodide) {
        if (!window.loadPyodide) {
          await new Promise<void>((resolve, reject) => {
            const s = document.createElement('script');
            s.src = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js';
            s.onload = () => resolve(); s.onerror = () => reject(new Error('Failed to load Pyodide from jsdelivr.'));
            document.head.appendChild(s);
          });
        }
        window.pyodide = await window.loadPyodide!();
        setOutput('Runtime loaded. Installing numpy + pandas…');
        await window.pyodide.loadPackage(['numpy', 'pandas']);
      }
      const wrapped = `import sys, io\n_buf = io.StringIO()\n_old = sys.stdout\nsys.stdout = _buf\ntry:\n${code.split('\n').map((l) => '    ' + l).join('\n')}\nfinally:\n    sys.stdout = _old\n_buf.getvalue()`;
      const result = await window.pyodide.runPythonAsync(wrapped);
      setOutput(result || '(no stdout output)');
    } catch (e: any) {
      setOutput('Error: ' + e.message);
    } finally { setLoading(false); }
  }

  return (
    <>
      <SectionTitle sub="Real Python execution in-browser via Pyodide (WebAssembly CPython + numpy/pandas). GDAL/rasterio-based raster I/O isn't available in this WASM runtime — use it for array/dataframe statistics on values you've already extracted.">
        Python Processing
      </SectionTitle>
      <GlassCard>
        <textarea rows={8} value={code} onChange={(e) => setCode(e.target.value)} style={{ fontFamily: 'JetBrains Mono, monospace' }} />
        <button className="btn-primary mt-3" onClick={run} disabled={loading}>{loading ? 'Running…' : 'Run script'}</button>
        <pre className="mt-3 text-[11.5px] font-mono p-3 rounded-lg overflow-auto" style={{ background: '#04081a', color: '#7ee6ff', maxHeight: 200, border: '1px solid var(--border)' }}>{output}</pre>
      </GlassCard>
    </>
  );
}

/* ---------------- Google Earth Engine workspace ---------------- */
declare global { interface Window { ee?: any; } }

function GeeWorkspace() {
  const [clientId, setClientId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState('Not connected');
  const [log, setLog] = useState<string[]>(['[system] Earth Engine module idle.']);
  const [embedUrl, setEmbedUrl] = useState('');
  const geeMapRef = useRef<HTMLDivElement>(null);
  const geeMapObj = useRef<L.Map | null>(null);
  const geeTileRef = useRef<L.TileLayer | null>(null);

  useEffect(() => {
    if (!geeMapRef.current || geeMapObj.current) return;
    const map = L.map(geeMapRef.current).setView(LAGOON_CENTER, 10);
    L.tileLayer(BASEMAPS['Carto Dark'], { subdomains: 'abcd' }).addTo(map);
    geeMapObj.current = map;
    return () => { map.remove(); geeMapObj.current = null; };
  }, []);

  function pushLog(msg: string) { setLog((l) => [...l, `[${new Date().toLocaleTimeString()}] ${msg}`]); }

  async function connect() {
    if (!clientId || !projectId) { pushLog('Enter both OAuth Client ID and Cloud Project ID.'); return; }
    setStatus('Loading library…');
    try {
      if (!window.ee) {
        await new Promise<void>((resolve, reject) => {
          const s = document.createElement('script');
          s.src = 'https://cdn.jsdelivr.net/npm/@google/earthengine/build/ee_api_js.js';
          s.onload = () => resolve(); s.onerror = () => reject(new Error('Failed to load ee.js'));
          document.head.appendChild(s);
        });
      }
      setStatus('Authenticating…');
      window.ee.data.authenticateViaOauth(clientId, () => {
        window.ee.initialize(null, null, () => {
          setReady(true); setStatus('Connected — ' + projectId); pushLog('Earth Engine initialized.');
        }, (err: any) => { setStatus('Init failed'); pushLog('ee.initialize error: ' + err); }, null, projectId);
      }, (err: any) => { setStatus('Auth failed'); pushLog('OAuth error: ' + err); }, null, { select_project: true });
    } catch (e: any) { setStatus('Connection failed'); pushLog(e.message); }
  }

  function runNdwi() {
    if (!ready || !window.ee) { pushLog('Connect Earth Engine first.'); return; }
    const ee = window.ee;
    const aoi = ee.Geometry.Rectangle([LAGOON_BOUNDS.lonMin, LAGOON_BOUNDS.latMin, LAGOON_BOUNDS.lonMax, LAGOON_BOUNDS.latMax]);
    const img = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED').filterDate('2026-06-01', '2026-07-15').filterBounds(aoi).median()
      .normalizedDifference(['B3', 'B8']).rename('NDWI').clip(aoi);
    img.getMap({ min: -0.3, max: 0.6, palette: ['78350f', 'ca8a04', '84cc16', '16a34a', '022c22'] }, (mapInfo: any, err: any) => {
      if (err) { pushLog('getMap error: ' + err); return; }
      if (geeTileRef.current) geeMapObj.current?.removeLayer(geeTileRef.current);
      geeTileRef.current = L.tileLayer(mapInfo.urlFormat || mapInfo.tile_fetcher.url_format, { attribution: 'Google Earth Engine' }).addTo(geeMapObj.current!);
      pushLog('NDWI tile layer rendered.');
    });
  }

  return (
    <>
      <SectionTitle sub="A dedicated Earth Engine section: open the full GEE Code Editor in a new tab, embed a public Earth Engine App by URL, or run live compute directly on this page (needs your own OAuth Client ID + Cloud Project).">
        Google Earth Engine Workspace
      </SectionTitle>
      <div className="grid gap-5" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <GlassCard title="Open / Embed">
          <a href="https://code.earthengine.google.com/" target="_blank" rel="noreferrer" className="btn-primary inline-block mb-4">Open Earth Engine Code Editor ↗</a>
          <label>Public Earth Engine App URL</label>
          <input placeholder="https://username.projects.earthengine.app/view/appname" value={embedUrl} onChange={(e) => setEmbedUrl(e.target.value)} />
          {embedUrl && <iframe src={embedUrl} className="w-full mt-3 rounded-lg border" style={{ height: 320, borderColor: 'var(--border)' }} />}
        </GlassCard>
        <GlassCard title="Live in-page analysis">
          <div className="grid gap-2 mb-2">
            <div><label>OAuth Client ID</label><input value={clientId} onChange={(e) => setClientId(e.target.value)} placeholder="xxxxx.apps.googleusercontent.com" /></div>
            <div><label>Cloud Project ID</label><input value={projectId} onChange={(e) => setProjectId(e.target.value)} placeholder="my-ee-project" /></div>
          </div>
          <div className="flex gap-2 items-center flex-wrap">
            <button className="btn-primary" onClick={connect}>Connect</button>
            <span className="tag">{status}</span>
          </div>
          <button className="btn-magenta w-full mt-3" onClick={runNdwi} disabled={!ready}>Run Sentinel-2 NDWI (Jun–Jul 2026)</button>
        </GlassCard>
      </div>
      <GlassCard className="mt-4">
        <div ref={geeMapRef} style={{ height: 380, borderRadius: 14, overflow: 'hidden', border: '1px solid var(--border)' }} />
        <pre className="mt-3 text-[11px] font-mono p-3 rounded-lg overflow-auto" style={{ background: '#04081a', color: '#7ee6ff', maxHeight: 130, border: '1px solid var(--border)' }}>{log.join('\n')}</pre>
      </GlassCard>
    </>
  );
}

function ProcessingRoadmap() {
  const items = [
    'Atmospheric correction', 'Cloud masking', 'Image mosaicking / compositing', 'Terrain analysis (slope/aspect/hillshade)',
    'Supervised classification: Random Forest, SVM, CART, KNN, Maximum Likelihood, Neural Network',
    'Change detection (multi-date)', 'Time-series compositing (daily/weekly/monthly/seasonal/yearly)',
  ];
  return (
    <>
      <SectionTitle sub="These need either server-side geoprocessing (GDAL/rasterio/scikit-learn on a backend) or labeled training data — flagged honestly rather than faked with static output.">
        Advanced Processing — Roadmap
      </SectionTitle>
      <GlassCard>
        <div className="flex flex-wrap gap-2">{items.map((i) => <span key={i} className="tag">{i}</span>)}</div>
      </GlassCard>
    </>
  );
}
