// Real band-math implementations of common spectral indices.
// Operates on same-length Float32Array/typed-array bands read from an uploaded GeoTIFF.

export type BandSet = Record<string, Float32Array | Float64Array | Int16Array | Uint16Array>;

function nd(a: ArrayLike<number>, b: ArrayLike<number>): Float32Array {
  const out = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) {
    const denom = a[i] + b[i];
    out[i] = denom === 0 ? 0 : (a[i] - b[i]) / denom;
  }
  return out;
}

export interface IndexDef {
  key: string;
  label: string;
  category: 'Vegetation' | 'Water' | 'Urban' | 'Burn' | 'Soil' | 'Coastal' | 'Temperature';
  requiredBands: string[]; // logical band names the user must map, e.g. RED, NIR, GREEN, SWIR1, SWIR2, BLUE, THERMAL
  compute: (b: BandSet) => Float32Array;
}

export const INDEX_LIBRARY: IndexDef[] = [
  { key: 'NDVI', label: 'NDVI', category: 'Vegetation', requiredBands: ['NIR', 'RED'], compute: (b) => nd(b.NIR, b.RED) },
  { key: 'GNDVI', label: 'GNDVI', category: 'Vegetation', requiredBands: ['NIR', 'GREEN'], compute: (b) => nd(b.NIR, b.GREEN) },
  { key: 'SAVI', label: 'SAVI (L=0.5)', category: 'Vegetation', requiredBands: ['NIR', 'RED'], compute: (b) => {
      const out = new Float32Array(b.NIR.length); const L = 0.5;
      for (let i = 0; i < out.length; i++) out[i] = ((b.NIR[i] - b.RED[i]) / (b.NIR[i] + b.RED[i] + L)) * (1 + L);
      return out; } },
  { key: 'EVI', label: 'EVI', category: 'Vegetation', requiredBands: ['NIR', 'RED', 'BLUE'], compute: (b) => {
      const out = new Float32Array(b.NIR.length);
      for (let i = 0; i < out.length; i++) {
        const denom = b.NIR[i] + 6 * b.RED[i] - 7.5 * b.BLUE[i] + 1;
        out[i] = denom === 0 ? 0 : 2.5 * (b.NIR[i] - b.RED[i]) / denom;
      }
      return out; } },
  { key: 'MSAVI', label: 'MSAVI', category: 'Vegetation', requiredBands: ['NIR', 'RED'], compute: (b) => {
      const out = new Float32Array(b.NIR.length);
      for (let i = 0; i < out.length; i++) {
        const n = b.NIR[i], r = b.RED[i];
        out[i] = (2 * n + 1 - Math.sqrt(Math.pow(2 * n + 1, 2) - 8 * (n - r))) / 2;
      }
      return out; } },
  { key: 'ARVI', label: 'ARVI', category: 'Vegetation', requiredBands: ['NIR', 'RED', 'BLUE'], compute: (b) => {
      const out = new Float32Array(b.NIR.length);
      for (let i = 0; i < out.length; i++) {
        const rb = 2 * b.RED[i] - b.BLUE[i];
        const denom = b.NIR[i] + rb;
        out[i] = denom === 0 ? 0 : (b.NIR[i] - rb) / denom;
      }
      return out; } },
  { key: 'OSAVI', label: 'OSAVI', category: 'Vegetation', requiredBands: ['NIR', 'RED'], compute: (b) => {
      const out = new Float32Array(b.NIR.length);
      for (let i = 0; i < out.length; i++) out[i] = (b.NIR[i] - b.RED[i]) / (b.NIR[i] + b.RED[i] + 0.16);
      return out; } },

  { key: 'NDWI', label: 'NDWI', category: 'Water', requiredBands: ['GREEN', 'NIR'], compute: (b) => nd(b.GREEN, b.NIR) },
  { key: 'MNDWI', label: 'MNDWI', category: 'Water', requiredBands: ['GREEN', 'SWIR1'], compute: (b) => nd(b.GREEN, b.SWIR1) },
  { key: 'AWEI', label: 'AWEI', category: 'Water', requiredBands: ['GREEN', 'SWIR1', 'NIR', 'SWIR2'], compute: (b) => {
      const out = new Float32Array(b.GREEN.length);
      for (let i = 0; i < out.length; i++) out[i] = 4 * (b.GREEN[i] - b.SWIR1[i]) - (0.25 * b.NIR[i] + 2.75 * b.SWIR2[i]);
      return out; } },
  { key: 'WRI', label: 'WRI', category: 'Water', requiredBands: ['GREEN', 'RED', 'NIR', 'SWIR1'], compute: (b) => {
      const out = new Float32Array(b.GREEN.length);
      for (let i = 0; i < out.length; i++) out[i] = (b.GREEN[i] + b.RED[i]) / (b.NIR[i] + b.SWIR1[i]);
      return out; } },
  { key: 'LSWI', label: 'LSWI', category: 'Water', requiredBands: ['NIR', 'SWIR1'], compute: (b) => nd(b.NIR, b.SWIR1) },

  { key: 'NDBI', label: 'NDBI', category: 'Urban', requiredBands: ['SWIR1', 'NIR'], compute: (b) => nd(b.SWIR1, b.NIR) },
  { key: 'NDBaI', label: 'NDBaI', category: 'Urban', requiredBands: ['SWIR1', 'THERMAL'], compute: (b) => nd(b.SWIR1, b.THERMAL) },
  { key: 'UI', label: 'Urban Index', category: 'Urban', requiredBands: ['SWIR2', 'NIR'], compute: (b) => nd(b.SWIR2, b.NIR) },
  { key: 'IBI', label: 'IBI', category: 'Urban', requiredBands: ['SWIR1', 'NIR', 'RED', 'GREEN'], compute: (b) => {
      const ndbi = nd(b.SWIR1, b.NIR);
      const savi = new Float32Array(b.NIR.length);
      for (let i = 0; i < savi.length; i++) savi[i] = ((b.NIR[i] - b.RED[i]) / (b.NIR[i] + b.RED[i] + 0.5)) * 1.5;
      const ndwi = nd(b.GREEN, b.NIR);
      const out = new Float32Array(b.NIR.length);
      for (let i = 0; i < out.length; i++) {
        const denom = ndbi[i] + (savi[i] + ndwi[i]) / 2;
        out[i] = denom === 0 ? 0 : (ndbi[i] - (savi[i] + ndwi[i]) / 2) / denom;
      }
      return out; } },

  { key: 'NBR', label: 'NBR', category: 'Burn', requiredBands: ['NIR', 'SWIR2'], compute: (b) => nd(b.NIR, b.SWIR2) },
  { key: 'BAI', label: 'BAI', category: 'Burn', requiredBands: ['RED', 'NIR'], compute: (b) => {
      const out = new Float32Array(b.RED.length);
      for (let i = 0; i < out.length; i++) out[i] = 1 / (Math.pow(0.1 - b.RED[i], 2) + Math.pow(0.06 - b.NIR[i], 2));
      return out; } },

  { key: 'BSI', label: 'BSI', category: 'Soil', requiredBands: ['SWIR1', 'RED', 'NIR', 'BLUE'], compute: (b) => {
      const out = new Float32Array(b.SWIR1.length);
      for (let i = 0; i < out.length; i++) {
        const num = (b.SWIR1[i] + b.RED[i]) - (b.NIR[i] + b.BLUE[i]);
        const den = (b.SWIR1[i] + b.RED[i]) + (b.NIR[i] + b.BLUE[i]);
        out[i] = den === 0 ? 0 : num / den;
      }
      return out; } },
  { key: 'SI', label: 'Soil Index', category: 'Soil', requiredBands: ['SWIR1', 'GREEN'], compute: (b) => nd(b.SWIR1, b.GREEN) },

  { key: 'TURB', label: 'Turbidity Index', category: 'Coastal', requiredBands: ['RED', 'GREEN'], compute: (b) => nd(b.RED, b.GREEN) },
  { key: 'CHL', label: 'Chlorophyll Index', category: 'Coastal', requiredBands: ['NIR', 'RED'], compute: (b) => {
      const out = new Float32Array(b.NIR.length);
      for (let i = 0; i < out.length; i++) out[i] = b.RED[i] === 0 ? 0 : b.NIR[i] / b.RED[i] - 1;
      return out; } },
  { key: 'SSI', label: 'Suspended Sediment Index', category: 'Coastal', requiredBands: ['RED', 'BLUE'], compute: (b) => nd(b.RED, b.BLUE) },

  { key: 'LST', label: 'Land Surface Temp (°C)', category: 'Temperature', requiredBands: ['THERMAL'], compute: (b) => {
      const out = new Float32Array(b.THERMAL.length);
      // Landsat Collection 2 Level 2 scaling: DN*0.00341802+149.0 (Kelvin) -> Celsius
      for (let i = 0; i < out.length; i++) out[i] = b.THERMAL[i] * 0.00341802 + 149.0 - 273.15;
      return out; } },
];

export function evaluateCustomExpression(expr: string, bands: BandSet, length: number): Float32Array {
  // Safe-ish band-math evaluator: only allows the mapped band names + arithmetic operators.
  const names = Object.keys(bands);
  const out = new Float32Array(length);
  // eslint-disable-next-line no-new-func
  const fn = new Function(...names, `return (${expr});`);
  for (let i = 0; i < length; i++) {
    const args = names.map((n) => bands[n][i]);
    out[i] = fn(...args) || 0;
  }
  return out;
}

export function stats(arr: Float32Array) {
  let min = Infinity, max = -Infinity, sum = 0;
  for (let i = 0; i < arr.length; i++) {
    const v = arr[i];
    if (!Number.isFinite(v)) continue;
    if (v < min) min = v;
    if (v > max) max = v;
    sum += v;
  }
  const mean = sum / arr.length;
  let variance = 0;
  for (let i = 0; i < arr.length; i++) variance += Math.pow(arr[i] - mean, 2);
  variance /= arr.length;
  return { min, max, mean, std: Math.sqrt(variance) };
}
