import { useMemo, useState } from 'react';
import ReactECharts from 'echarts-for-react';
import { GlassCard, SectionTitle } from '../components/Cards';
import { CHART_TYPES, buildOption, type ChartType } from '../lib/chartBuilder';
import { genCurrentMeter, genBathymetry, genWaterQuality } from '../lib/sampleData';
import { useData } from '../lib/DataContext';

const SUBMODULES = ['CTD Analytics', 'Current Meter Analytics', 'Bathymetry Analytics', 'Water Quality Analytics'] as const;

const FIELD_SETS: Record<typeof SUBMODULES[number], { fields: string[]; xDefault: string; yDefault: string }> = {
  'CTD Analytics': { fields: ['salinity', 'do', 'temp', 'ph', 'turbidity', 'depth', 'chlorophyll', 'conductivity', 'density'], xDefault: 'date', yDefault: 'salinity' },
  'Current Meter Analytics': { fields: ['speed', 'direction', 'depth'], xDefault: 'date', yDefault: 'speed' },
  'Bathymetry Analytics': { fields: ['depth'], xDefault: 'station', yDefault: 'depth' },
  'Water Quality Analytics': { fields: ['bod', 'nitrate', 'phosphate', 'tss'], xDefault: 'date', yDefault: 'bod' },
};

export default function StatisticalAnalysis() {
  const [tab, setTab] = useState<typeof SUBMODULES[number]>('CTD Analytics');
  const { ctdRecords: ctd, usingImportedData } = useData();
  const cm = useMemo(() => genCurrentMeter(30), []);
  const bathy = useMemo(() => genBathymetry(), []);
  const wq = useMemo(() => genWaterQuality(30), []);

  const dataMap: Record<typeof SUBMODULES[number], any[]> = { 'CTD Analytics': ctd, 'Current Meter Analytics': cm, 'Bathymetry Analytics': bathy, 'Water Quality Analytics': wq };
  const records = dataMap[tab];
  const cfg = FIELD_SETS[tab];

  const [chartType, setChartType] = useState<ChartType>('Line');
  const [xKey, setXKey] = useState(cfg.xDefault);
  const [yKey, setYKey] = useState(cfg.yDefault);
  const [yKey2, setYKey2] = useState(cfg.fields[1] || cfg.fields[0]);
  const [station, setStation] = useState('all');
  const [sortKey, setSortKey] = useState(cfg.xDefault);
  const [sortDir, setSortDir] = useState(-1);

  function switchTab(t: typeof SUBMODULES[number]) {
    setTab(t); setXKey(FIELD_SETS[t].xDefault); setYKey(FIELD_SETS[t].yDefault); setYKey2(FIELD_SETS[t].fields[1] || FIELD_SETS[t].fields[0]); setStation('all');
  }

  const filtered = useMemo(() => station === 'all' ? records : records.filter((r) => r.station === station), [records, station]);
  const stationsList = useMemo(() => [...new Set(records.map((r: any) => r.station))].sort(), [records]);
  const option = useMemo(() => buildOption(chartType, filtered, xKey, yKey, yKey2), [chartType, filtered, xKey, yKey, yKey2]);

  const sorted = useMemo(() => [...filtered].sort((a, b) => {
    const av = a[sortKey], bv = b[sortKey];
    if (typeof av === 'string') return av.localeCompare(bv) * sortDir;
    return (av - bv) * sortDir;
  }).slice(0, 300), [filtered, sortKey, sortDir]);

  const columns = Object.keys(records[0] || {});

  return (
    <div>
      <SectionTitle sub="Power BI–style analytics across four monitoring domains. Pick a chart type and fields — everything recomputes live.">
        Statistical Analysis
      </SectionTitle>

      <div className="flex gap-2 flex-wrap mb-3">
        {SUBMODULES.map((t) => (
          <button key={t} onClick={() => switchTab(t)}
            className={`text-[13px] font-medium px-4 py-2 rounded-[10px] transition-all ${tab === t ? 'text-[#04121a] font-semibold' : 'text-[var(--text-dim)] hover:text-white hover:bg-white/5'}`}
            style={tab === t ? { background: 'linear-gradient(120deg,var(--cyan),#8be9ff)', boxShadow: '0 0 18px rgba(34,211,238,.45)' } : {}}>
            {t}
          </button>
        ))}
      </div>
      {tab === 'CTD Analytics' && (
        <div className="tag mb-4 inline-block">{usingImportedData ? 'Using imported CTD data (linked from Data Manager)' : 'Using sample CTD data — import a CSV in Data Manager to replace it here too'}</div>
      )}

      <GlassCard className="mb-5">
        <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))' }}>
          <div><label>Chart type</label>
            <select value={chartType} onChange={(e) => setChartType(e.target.value as ChartType)}>
              {CHART_TYPES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div><label>X field</label>
            <select value={xKey} onChange={(e) => setXKey(e.target.value)}>
              <option value="date">date</option><option value="station">station</option>
              {cfg.fields.map((f) => <option key={f}>{f}</option>)}
            </select>
          </div>
          <div><label>Y field</label>
            <select value={yKey} onChange={(e) => setYKey(e.target.value)}>{cfg.fields.map((f) => <option key={f}>{f}</option>)}</select>
          </div>
          {(chartType === 'Bubble' || chartType === 'Combo') && (
            <div><label>2nd field (size / line)</label>
              <select value={yKey2} onChange={(e) => setYKey2(e.target.value)}>{cfg.fields.map((f) => <option key={f}>{f}</option>)}</select>
            </div>
          )}
          <div><label>Station</label>
            <select value={station} onChange={(e) => setStation(e.target.value)}>
              <option value="all">All stations</option>
              {stationsList.map((s: any) => <option key={s}>{s}</option>)}
            </select>
          </div>
        </div>
      </GlassCard>

      <GlassCard>
        <ReactECharts option={option} style={{ height: 400, width: '100%' }} theme="dark" notMerge />
      </GlassCard>

      <SectionTitle sub={`${sorted.length.toLocaleString()} of ${filtered.length.toLocaleString()} filtered records shown.`}>Records</SectionTitle>
      <GlassCard className="p-0 overflow-hidden">
        <div className="overflow-auto" style={{ maxHeight: 420 }}>
          <table>
            <thead><tr>{columns.map((c) => (
              <th key={c} onClick={() => { setSortDir(sortKey === c ? -sortDir : -1); setSortKey(c); }}>{c}{sortKey === c ? (sortDir === -1 ? ' ▾' : ' ▴') : ''}</th>
            ))}</tr></thead>
            <tbody>
              {sorted.map((r, i) => (
                <tr key={i}>{columns.map((c) => <td key={c}>{typeof r[c] === 'number' ? r[c] : String(r[c])}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  );
}
