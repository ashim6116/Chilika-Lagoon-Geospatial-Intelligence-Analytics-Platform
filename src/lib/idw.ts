export interface IdwPoint { lat: number; lon: number; value: number; id?: string; }
export interface Bounds { latMin: number; latMax: number; lonMin: number; lonMax: number; }

export function idwInterpolate(points: IdwPoint[], bounds: Bounds, resolution: number, power: number) {
  const { latMin, latMax, lonMin, lonMax } = bounds;
  const cols = resolution, rows = resolution;
  const grid = new Float32Array(cols * rows);
  let vmin = Infinity, vmax = -Infinity;
  for (let j = 0; j < rows; j++) {
    const lat = latMax - (j / (rows - 1)) * (latMax - latMin);
    for (let i = 0; i < cols; i++) {
      const lon = lonMin + (i / (cols - 1)) * (lonMax - lonMin);
      let wSum = 0, vSum = 0, exact: number | null = null;
      for (const p of points) {
        const dLat = lat - p.lat, dLon = lon - p.lon;
        const dx = dLon * 111320 * Math.cos((lat * Math.PI) / 180);
        const dy = dLat * 110540;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 1) { exact = p.value; break; }
        const w = 1 / Math.pow(dist, power);
        wSum += w; vSum += w * p.value;
      }
      const val = exact !== null ? exact : wSum > 0 ? vSum / wSum : 0;
      grid[j * cols + i] = val;
      if (val < vmin) vmin = val;
      if (val > vmax) vmax = val;
    }
  }
  return { grid, cols, rows, vmin, vmax };
}

export function colorRamp(t: number): [number, number, number] {
  const stops: [number, number, number][] = [
    [8, 145, 178], [34, 211, 238], [167, 139, 250], [217, 70, 239], [244, 114, 182],
  ];
  const seg = t * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(seg));
  const f = seg - i;
  const c1 = stops[i], c2 = stops[i + 1];
  return [
    Math.round(c1[0] + (c2[0] - c1[0]) * f),
    Math.round(c1[1] + (c2[1] - c1[1]) * f),
    Math.round(c1[2] + (c2[2] - c1[2]) * f),
  ];
}

export function idwGridToDataUrl(result: { grid: Float32Array; cols: number; rows: number; vmin: number; vmax: number }, opacity: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = result.cols; canvas.height = result.rows;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(result.cols, result.rows);
  for (let idx = 0; idx < result.grid.length; idx++) {
    const t = result.vmax > result.vmin ? (result.grid[idx] - result.vmin) / (result.vmax - result.vmin) : 0.5;
    const [r, g, b] = colorRamp(t);
    imgData.data[idx * 4] = r; imgData.data[idx * 4 + 1] = g; imgData.data[idx * 4 + 2] = b; imgData.data[idx * 4 + 3] = Math.round(255 * opacity);
  }
  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL();
}
