export const CHART_TYPES = [
  'Column', 'Bar', 'Line', 'Area', 'Pie', 'Doughnut', 'Scatter', 'Bubble', 'Histogram',
  'Box Plot', 'Radar', 'Heatmap', 'Treemap', 'Waterfall', 'Funnel', 'Gauge', 'Combo',
  'Correlation Matrix', 'Regression', 'Time Series', 'Forecast',
] as const;
export type ChartType = typeof CHART_TYPES[number];

const AXIS = { axisLine: { lineStyle: { color: 'rgba(255,255,255,.15)' } }, axisLabel: { color: '#93a0c9', fontFamily: 'JetBrains Mono' }, splitLine: { lineStyle: { color: 'rgba(255,255,255,.06)' } } };
const TOOLTIP = { backgroundColor: '#0a0f24', borderColor: 'rgba(255,255,255,.1)', textStyle: { color: '#eaf0ff' } };
const PALETTE = ['#22d3ee', '#d946ef', '#34d399', '#fbbf24', '#f472b6', '#a78bfa', '#fb7185'];

function agg(records: any[], xKey: string, yKey: string) {
  const byX: Record<string, number[]> = {};
  records.forEach((r) => { (byX[r[xKey]] = byX[r[xKey]] || []).push(r[yKey]); });
  const xs = Object.keys(byX).sort();
  const ys = xs.map((x) => +(byX[x].reduce((a, b) => a + b, 0) / byX[x].length).toFixed(3));
  return { xs, ys };
}

export function buildOption(type: ChartType, records: any[], xKey: string, yKey: string, yKey2?: string): any {
  switch (type) {
    case 'Column': {
      const { xs, ys } = agg(records, xKey, yKey);
      return { tooltip: TOOLTIP, xAxis: { type: 'category', data: xs, ...AXIS }, yAxis: { type: 'value', ...AXIS }, series: [{ type: 'bar', data: ys, itemStyle: { color: PALETTE[0], borderRadius: [4, 4, 0, 0] } }] };
    }
    case 'Bar': {
      const { xs, ys } = agg(records, xKey, yKey);
      return { tooltip: TOOLTIP, yAxis: { type: 'category', data: xs, ...AXIS }, xAxis: { type: 'value', ...AXIS }, series: [{ type: 'bar', data: ys, itemStyle: { color: PALETTE[1] } }] };
    }
    case 'Line':
    case 'Time Series': {
      const { xs, ys } = agg(records, xKey, yKey);
      return { tooltip: TOOLTIP, xAxis: { type: 'category', data: xs, ...AXIS }, yAxis: { type: 'value', ...AXIS }, series: [{ type: 'line', data: ys, smooth: true, lineStyle: { color: PALETTE[0] }, itemStyle: { color: PALETTE[0] } }] };
    }
    case 'Area': {
      const { xs, ys } = agg(records, xKey, yKey);
      return { tooltip: TOOLTIP, xAxis: { type: 'category', data: xs, ...AXIS }, yAxis: { type: 'value', ...AXIS }, series: [{ type: 'line', data: ys, smooth: true, areaStyle: { opacity: 0.25 }, lineStyle: { color: PALETTE[2] }, itemStyle: { color: PALETTE[2] } }] };
    }
    case 'Forecast': {
      const { xs, ys } = agg(records, xKey, yKey);
      const n = ys.length; const horizon = Math.max(3, Math.round(n * 0.25));
      const meanDelta = n > 1 ? (ys[n - 1] - ys[0]) / (n - 1) : 0;
      const future = Array.from({ length: horizon }, (_, i) => +(ys[n - 1] + meanDelta * (i + 1)).toFixed(3));
      const futureX = Array.from({ length: horizon }, (_, i) => 'f+' + (i + 1));
      return { tooltip: TOOLTIP, xAxis: { type: 'category', data: [...xs, ...futureX], ...AXIS }, yAxis: { type: 'value', ...AXIS }, series: [
        { type: 'line', data: [...ys, ...Array(horizon).fill(null)], smooth: true, lineStyle: { color: PALETTE[0] } },
        { type: 'line', data: [...Array(n - 1).fill(null), ys[n - 1], ...future], smooth: true, lineStyle: { color: PALETTE[3], type: 'dashed' } },
      ] };
    }
    case 'Pie':
    case 'Doughnut': {
      const byX: Record<string, number> = {};
      records.forEach((r) => { byX[r[xKey]] = (byX[r[xKey]] || 0) + r[yKey]; });
      const data = Object.entries(byX).map(([name, value]) => ({ name, value: +value.toFixed(2) }));
      return { tooltip: TOOLTIP, series: [{ type: 'pie', radius: type === 'Doughnut' ? ['45%', '72%'] : '70%', data, itemStyle: { borderColor: '#070b1f', borderWidth: 2 }, label: { color: '#93a0c9' } }], color: PALETTE };
    }
    case 'Scatter':
    case 'Regression': {
      const pts = records.map((r) => [r[xKey], r[yKey]]);
      const series: any[] = [{ type: 'scatter', data: pts, symbolSize: 6, itemStyle: { color: PALETTE[4] } }];
      if (type === 'Regression' && pts.length > 1) {
        const n = pts.length; const sx = pts.reduce((s, p) => s + p[0], 0), sy = pts.reduce((s, p) => s + p[1], 0);
        const sxy = pts.reduce((s, p) => s + p[0] * p[1], 0), sxx = pts.reduce((s, p) => s + p[0] * p[0], 0);
        const slope = (n * sxy - sx * sy) / (n * sxx - sx * sx || 1); const intercept = (sy - slope * sx) / n;
        const xsSorted = pts.map((p) => p[0]).sort((a, b) => a - b);
        const line = [[xsSorted[0], slope * xsSorted[0] + intercept], [xsSorted[n - 1], slope * xsSorted[n - 1] + intercept]];
        series.push({ type: 'line', data: line, lineStyle: { color: PALETTE[3] }, symbol: 'none' });
      }
      return { tooltip: TOOLTIP, xAxis: { type: 'value', name: xKey, ...AXIS }, yAxis: { type: 'value', name: yKey, ...AXIS }, series };
    }
    case 'Bubble': {
      const data = records.map((r) => [r[xKey], r[yKey], r[yKey2 || yKey]]);
      const maxZ = Math.max(...data.map((d) => d[2]), 1);
      return { tooltip: TOOLTIP, xAxis: { type: 'value', ...AXIS }, yAxis: { type: 'value', ...AXIS }, series: [{ type: 'scatter', data, symbolSize: (v: number[]) => 8 + (v[2] / maxZ) * 24, itemStyle: { color: PALETTE[1], opacity: 0.7 } }] };
    }
    case 'Histogram': {
      const vals = records.map((r) => r[yKey]);
      const min = Math.min(...vals), max = Math.max(...vals); const bins = 10; const width = (max - min) / bins || 1;
      const counts = Array(bins).fill(0);
      vals.forEach((v) => { const idx = Math.min(bins - 1, Math.max(0, Math.floor((v - min) / width))); counts[idx]++; });
      const labels = counts.map((_, i) => (min + i * width).toFixed(1));
      return { tooltip: TOOLTIP, xAxis: { type: 'category', data: labels, ...AXIS }, yAxis: { type: 'value', ...AXIS }, series: [{ type: 'bar', data: counts, itemStyle: { color: PALETTE[2], borderRadius: [4, 4, 0, 0] } }] };
    }
    case 'Box Plot': {
      const byX: Record<string, number[]> = {};
      records.forEach((r) => { (byX[r[xKey]] = byX[r[xKey]] || []).push(r[yKey]); });
      const xs = Object.keys(byX).sort();
      const data = xs.map((x) => {
        const v = byX[x].slice().sort((a, b) => a - b); const q = (p: number) => v[Math.floor(p * (v.length - 1))];
        return [q(0), q(0.25), q(0.5), q(0.75), q(1)];
      });
      return { tooltip: TOOLTIP, xAxis: { type: 'category', data: xs, ...AXIS }, yAxis: { type: 'value', ...AXIS }, series: [{ type: 'boxplot', data, itemStyle: { color: PALETTE[0], borderColor: '#fff' } }] };
    }
    case 'Radar': {
      const fields = [...new Set(records.map((r) => r[xKey]))].slice(0, 8);
      const indicator = fields.map((f) => ({ name: String(f), max: Math.max(...records.filter((r) => r[xKey] === f).map((r) => r[yKey])) * 1.2 || 10 }));
      const values = fields.map((f) => { const rs = records.filter((r) => r[xKey] === f); return +(rs.reduce((s, r) => s + r[yKey], 0) / rs.length).toFixed(2); });
      return { tooltip: TOOLTIP, radar: { indicator, axisName: { color: '#93a0c9' }, splitLine: { lineStyle: { color: 'rgba(255,255,255,.08)' } } }, series: [{ type: 'radar', data: [{ value: values, areaStyle: { opacity: 0.25 }, lineStyle: { color: PALETTE[0] }, itemStyle: { color: PALETTE[1] } }] }] };
    }
    case 'Heatmap':
    case 'Correlation Matrix': {
      if (type === 'Correlation Matrix') {
        const numericKeys = Object.keys(records[0] || {}).filter((k) => typeof records[0][k] === 'number');
        const corr = (a: number[], b: number[]) => {
          const ma = a.reduce((s, v) => s + v, 0) / a.length, mb = b.reduce((s, v) => s + v, 0) / b.length;
          let num = 0, da = 0, db = 0;
          for (let i = 0; i < a.length; i++) { num += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; }
          return da && db ? num / Math.sqrt(da * db) : 0;
        };
        const data: [number, number, number][] = [];
        numericKeys.forEach((k1, i) => numericKeys.forEach((k2, j) => {
          data.push([i, j, +corr(records.map((r) => r[k1]), records.map((r) => r[k2])).toFixed(2)]);
        }));
        return { tooltip: TOOLTIP, xAxis: { type: 'category', data: numericKeys, ...AXIS }, yAxis: { type: 'category', data: numericKeys, ...AXIS },
          visualMap: { min: -1, max: 1, calculable: true, orient: 'horizontal', bottom: 0, inRange: { color: ['#d946ef', '#0a0f24', '#22d3ee'] }, textStyle: { color: '#93a0c9' } },
          series: [{ type: 'heatmap', data, label: { show: true, color: '#fff', fontSize: 9 } }] };
      }
      const byXY: Record<string, number> = {};
      records.forEach((r) => { const key = `${r[xKey]}|${r.station}`; byXY[key] = r[yKey]; });
      const xs = [...new Set(records.map((r) => r[xKey]))]; const stationsArr = [...new Set(records.map((r) => r.station))];
      const data: [number, number, number][] = [];
      xs.forEach((x, xi) => stationsArr.forEach((s, si) => { const v = byXY[`${x}|${s}`]; if (v !== undefined) data.push([xi, si, +v.toFixed(2)]); }));
      return { tooltip: TOOLTIP, xAxis: { type: 'category', data: xs, ...AXIS }, yAxis: { type: 'category', data: stationsArr, ...AXIS },
        visualMap: { min: 0, max: Math.max(...data.map((d) => d[2]), 1), calculable: true, orient: 'horizontal', bottom: 0, inRange: { color: ['#0891b2', '#22d3ee', '#d946ef'] }, textStyle: { color: '#93a0c9' } },
        series: [{ type: 'heatmap', data }] };
    }
    case 'Treemap': {
      const byX: Record<string, number> = {};
      records.forEach((r) => { byX[r[xKey]] = (byX[r[xKey]] || 0) + r[yKey]; });
      const data = Object.entries(byX).map(([name, value]) => ({ name, value: +value.toFixed(2) }));
      return { tooltip: TOOLTIP, series: [{ type: 'treemap', data, breadcrumb: { show: false }, label: { color: '#04121a' } }], color: PALETTE };
    }
    case 'Waterfall': {
      const { xs, ys } = agg(records, xKey, yKey);
      let running = 0; const base: number[] = []; const delta: number[] = [];
      ys.forEach((v) => { base.push(running); delta.push(v); running += v; });
      return { tooltip: TOOLTIP, xAxis: { type: 'category', data: xs, ...AXIS }, yAxis: { type: 'value', ...AXIS }, series: [
        { type: 'bar', stack: 'wf', data: base, itemStyle: { color: 'transparent' } },
        { type: 'bar', stack: 'wf', data: delta, itemStyle: { color: PALETTE[0] } },
      ] };
    }
    case 'Funnel': {
      const byX: Record<string, number> = {};
      records.forEach((r) => { byX[r[xKey]] = (byX[r[xKey]] || 0) + r[yKey]; });
      const data = Object.entries(byX).map(([name, value]) => ({ name, value: +value.toFixed(2) })).sort((a, b) => b.value - a.value);
      return { tooltip: TOOLTIP, series: [{ type: 'funnel', data, label: { color: '#93a0c9' } }], color: PALETTE };
    }
    case 'Gauge': {
      const val = records.length ? records.reduce((s, r) => s + r[yKey], 0) / records.length : 0;
      const max = Math.max(...records.map((r) => r[yKey]), val * 1.5, 1);
      return { series: [{ type: 'gauge', max: +max.toFixed(1), data: [{ value: +val.toFixed(2), name: yKey }], axisLine: { lineStyle: { color: [[0.5, PALETTE[2]], [0.8, PALETTE[3]], [1, PALETTE[6]]] } }, detail: { color: '#eaf0ff' } }] };
    }
    case 'Combo': {
      const { xs, ys } = agg(records, xKey, yKey);
      const ys2 = yKey2 ? agg(records, xKey, yKey2).ys : ys.map((v) => v * 0.8);
      return { tooltip: TOOLTIP, legend: { textStyle: { color: '#93a0c9' } }, xAxis: { type: 'category', data: xs, ...AXIS }, yAxis: [{ type: 'value', ...AXIS }, { type: 'value', ...AXIS }],
        series: [{ name: yKey, type: 'bar', data: ys, itemStyle: { color: PALETTE[0] } }, { name: yKey2 || 'trend', type: 'line', yAxisIndex: 1, data: ys2, lineStyle: { color: PALETTE[3] } }] };
    }
    default:
      return {};
  }
}
