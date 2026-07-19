import { createContext, useContext, useState, type ReactNode } from 'react';
import { genCtdRecords, STATIONS, type CtdRecord } from './sampleData';

export interface ImportLogEntry { time: string; file: string; added: number; updated: number; }

interface DataContextValue {
  ctdRecords: CtdRecord[];
  importLog: ImportLogEntry[];
  mergeCtdRows: (rows: any[], fileName: string) => { added: number; updated: number };
  resetToSampleData: () => void;
  usingImportedData: boolean;
}

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [ctdRecords, setCtdRecords] = useState<CtdRecord[]>(() => genCtdRecords(30));
  const [importLog, setImportLog] = useState<ImportLogEntry[]>([]);

  function mergeCtdRows(rows: any[], fileName: string) {
    let added = 0, updated = 0;
    const next = [...ctdRecords];
    rows.forEach((r) => {
      if (!r.date || !r.station) return;
      const idx = next.findIndex((d) => d.date === String(r.date) && d.station === String(r.station));
      const stMeta = STATIONS.find((s) => s.id === String(r.station));
      const clean: CtdRecord = {
        date: String(r.date), station: String(r.station),
        lat: +r.lat || stMeta?.lat || 19.72, lon: +r.lon || stMeta?.lon || 85.32,
        salinity: +r.salinity || 0, do: +r.do || 0, temp: +r.temp || 0, ph: +r.ph || 0,
        turbidity: +r.turbidity || 0, depth: +r.depth || 0,
        chlorophyll: +r.chlorophyll || 0, conductivity: +r.conductivity || 0, density: +r.density || 0,
      };
      if (idx >= 0) { next[idx] = clean; updated++; } else { next.push(clean); added++; }
    });
    setCtdRecords(next);
    setImportLog((l) => [{ time: new Date().toLocaleString(), file: fileName, added, updated }, ...l]);
    return { added, updated };
  }

  function resetToSampleData() { setCtdRecords(genCtdRecords(30)); setImportLog([]); }

  return (
    <DataContext.Provider value={{ ctdRecords, importLog, mergeCtdRows, resetToSampleData, usingImportedData: importLog.length > 0 }}>
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within a <DataProvider>');
  return ctx;
}

// Heuristic: does this parsed row-set look like CTD field data worth merging into the shared dataset?
export function looksLikeCtdRows(rows: any[]): boolean {
  if (!rows.length) return false;
  const keys = Object.keys(rows[0]).map((k) => k.toLowerCase());
  const hasKey = keys.includes('date') && keys.includes('station');
  const hasParam = ['salinity', 'do', 'temp', 'ph', 'turbidity', 'depth'].some((k) => keys.includes(k));
  return hasKey && hasParam;
}
