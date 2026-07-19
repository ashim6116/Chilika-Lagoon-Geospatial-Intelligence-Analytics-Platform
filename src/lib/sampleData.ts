export const LAGOON_BOUNDS = { latMin: 19.60, latMax: 19.90, lonMin: 85.08, lonMax: 85.62 };
export const LAGOON_CENTER: [number, number] = [19.72, 85.32];

export interface Station { id: string; lat: number; lon: number; }
export interface CtdRecord {
  date: string; station: string; lat: number; lon: number;
  salinity: number; do: number; temp: number; ph: number; turbidity: number; depth: number; chlorophyll: number; conductivity: number; density: number;
}

function genStations(): Station[] {
  const stations: Station[] = [];
  const rows = 6, cols = 6;
  let id = 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (stations.length >= 33) break;
      const lat = LAGOON_BOUNDS.latMin + (r / (rows - 1)) * (LAGOON_BOUNDS.latMax - LAGOON_BOUNDS.latMin) + (Math.random() - 0.5) * 0.01;
      const lon = LAGOON_BOUNDS.lonMin + (c / (cols - 1)) * (LAGOON_BOUNDS.lonMax - LAGOON_BOUNDS.lonMin) + (Math.random() - 0.5) * 0.01;
      stations.push({ id: 'CH-' + String(id).padStart(2, '0'), lat, lon });
      id++;
    }
  }
  while (stations.length < 33) {
    stations.push({
      id: 'CH-' + String(stations.length + 1).padStart(2, '0'),
      lat: LAGOON_BOUNDS.latMin + Math.random() * (LAGOON_BOUNDS.latMax - LAGOON_BOUNDS.latMin),
      lon: LAGOON_BOUNDS.lonMin + Math.random() * (LAGOON_BOUNDS.lonMax - LAGOON_BOUNDS.lonMin),
    });
  }
  return stations;
}
export const STATIONS = genStations();

export function genCtdRecords(days = 30): CtdRecord[] {
  const records: CtdRecord[] = [];
  const today = new Date('2026-07-19');
  for (let d = days - 1; d >= 0; d--) {
    const date = new Date(today); date.setDate(date.getDate() - d);
    const iso = date.toISOString().slice(0, 10);
    STATIONS.forEach((st) => {
      const gradient = (st.lat - LAGOON_BOUNDS.latMin) / (LAGOON_BOUNDS.latMax - LAGOON_BOUNDS.latMin);
      const salinity = +(4 + (1 - gradient) * 16 + (Math.random() - 0.5) * 2).toFixed(2);
      const temp = +(27 + Math.sin(d / 6) * 2 + (Math.random() - 0.5) * 1.2).toFixed(2);
      const doo = +(5.5 + (Math.random() - 0.5) * 1.8 - gradient * 0.3).toFixed(2);
      const ph = +(7.8 + (Math.random() - 0.5) * 0.5).toFixed(2);
      const turbidity = +(8 + Math.random() * 14).toFixed(2);
      const depth = +(1.2 + Math.random() * 3.6).toFixed(2);
      const chlorophyll = +(3 + Math.random() * 9).toFixed(2);
      const conductivity = +(salinity * 1.8 + Math.random()).toFixed(2);
      const density = +(1000 + salinity * 0.75 + (Math.random() - 0.5)).toFixed(2);
      records.push({ date: iso, station: st.id, lat: st.lat, lon: st.lon, salinity, do: doo, temp, ph, turbidity, depth, chlorophyll, conductivity, density });
    });
  }
  return records;
}

export interface CurrentMeterRecord { date: string; station: string; speed: number; direction: number; depth: number; }
export function genCurrentMeter(days = 30): CurrentMeterRecord[] {
  const out: CurrentMeterRecord[] = [];
  const today = new Date('2026-07-19');
  for (let d = days - 1; d >= 0; d--) {
    const date = new Date(today); date.setDate(date.getDate() - d);
    const iso = date.toISOString().slice(0, 10);
    STATIONS.slice(0, 12).forEach((st) => {
      out.push({ date: iso, station: st.id, speed: +(0.1 + Math.random() * 0.6).toFixed(2), direction: +(Math.random() * 360).toFixed(0), depth: +(1 + Math.random() * 4).toFixed(2) });
    });
  }
  return out;
}

export interface BathymetryPoint { station: string; lat: number; lon: number; depth: number; }
export function genBathymetry(): BathymetryPoint[] {
  return STATIONS.map((st) => ({ station: st.id, lat: st.lat, lon: st.lon, depth: +(0.5 + Math.random() * 4.5).toFixed(2) }));
}

export interface WaterQualityRecord { date: string; station: string; bod: number; nitrate: number; phosphate: number; tss: number; }
export function genWaterQuality(days = 30): WaterQualityRecord[] {
  const out: WaterQualityRecord[] = [];
  const today = new Date('2026-07-19');
  for (let d = days - 1; d >= 0; d--) {
    const date = new Date(today); date.setDate(date.getDate() - d);
    const iso = date.toISOString().slice(0, 10);
    STATIONS.slice(0, 15).forEach((st) => {
      out.push({ date: iso, station: st.id, bod: +(1 + Math.random() * 4).toFixed(2), nitrate: +(0.1 + Math.random() * 1.2).toFixed(2), phosphate: +(0.02 + Math.random() * 0.3).toFixed(2), tss: +(10 + Math.random() * 40).toFixed(2) });
    });
  }
  return out;
}
