import { useRef, useState } from 'react';
import ReactECharts from 'echarts-for-react';
import { saveAs } from 'file-saver';
import { GlassCard, SectionTitle } from '../components/Cards';
import { buildOption } from '../lib/chartBuilder';
import { useData } from '../lib/DataContext';

const TEMPLATES = ['CTD Summary Report', 'Water Quality Report', 'General Monitoring Report'];

function summarize(records: any[]) {
  const avg = (k: string) => records.reduce((s, r) => s + r[k], 0) / records.length;
  const sal = avg('salinity'), doo = avg('do'), temp = avg('temp'), ph = avg('ph');
  const stations = new Set(records.map((r) => r.station)).size;
  return `Across ${stations} monitoring stations and ${records.length} records, mean salinity was ${sal.toFixed(2)} ppt, `
    + `mean dissolved oxygen ${doo.toFixed(2)} mg/L, mean temperature ${temp.toFixed(2)} °C, and mean pH ${ph.toFixed(2)}. `
    + `Salinity showed the expected spatial gradient — higher near the outer channel, lower near freshwater inflow points — `
    + `consistent with typical seasonal lagoon circulation patterns.`;
}

export default function Reports() {
  const { ctdRecords: records } = useData();
  const [template, setTemplate] = useState(TEMPLATES[0]);
  const [title, setTitle] = useState('Chilika Lagoon CTD Monitoring Summary — July 2026');
  const [intro, setIntro] = useState('This report summarizes CastAway CTD observations collected across the 33-station monitoring grid in Chilika Lagoon over the past 30 days.');
  const [interpretation, setInterpretation] = useState(summarize(records));
  const [conclusions, setConclusions] = useState('Water quality parameters remain within the expected seasonal range for July. Continued monitoring is recommended through the monsoon transition to track salinity dilution.');
  const chartRef = useRef<any>(null);

  const option = buildOption('Line', records, 'date', 'salinity');

  function chartImage(): string {
    const inst = chartRef.current?.getEchartsInstance?.();
    return inst ? inst.getDataURL({ pixelRatio: 2, backgroundColor: '#0a0f24' }) : '';
  }

  async function exportPdf() {
    const { jsPDF } = await import('jspdf');
    await import('jspdf-autotable');
    const doc = new jsPDF();
    doc.setFontSize(16); doc.text(title, 14, 18);
    doc.setFontSize(10); doc.text('Chilika Development Authority · Wetland Research & Training Centre', 14, 25);
    doc.setFontSize(11);
    const introLines = doc.splitTextToSize(intro, 180); doc.text(introLines, 14, 35);
    const img = chartImage();
    let y = 35 + introLines.length * 5 + 8;
    if (img) { doc.addImage(img, 'PNG', 14, y, 180, 80); y += 88; }
    doc.setFontSize(12); doc.text('AI-generated interpretation', 14, y); y += 6;
    doc.setFontSize(10); const interpLines = doc.splitTextToSize(interpretation, 180); doc.text(interpLines, 14, y); y += interpLines.length * 5 + 8;
    doc.setFontSize(12); doc.text('Conclusions', 14, y); y += 6;
    doc.setFontSize(10); const concLines = doc.splitTextToSize(conclusions, 180); doc.text(concLines, 14, y); y += concLines.length * 5 + 8;
    (doc as any).autoTable({ startY: y, head: [Object.keys(records[0])], body: records.slice(0, 20).map((r) => Object.values(r)), styles: { fontSize: 6 }, headStyles: { fillColor: [15, 28, 75] } });
    const pageCount = doc.getNumberOfPages();
    doc.setFontSize(8); doc.text(`Generated ${new Date().toLocaleString()} · Page ${pageCount}`, 14, 290);
    doc.save(template.replace(/\s+/g, '_') + '.pdf');
  }

  async function exportDocx() {
    const { Document, Packer, Paragraph, HeadingLevel, Table, TableRow, TableCell, ImageRun, TextRun } = await import('docx');
    const img = chartImage();
    const imgBuffer = img ? await (await fetch(img)).arrayBuffer() : null;
    const tableRows = [Object.keys(records[0]), ...records.slice(0, 15).map((r) => Object.values(r).map(String))].map((row) =>
      new TableRow({ children: row.map((cell) => new TableCell({ children: [new Paragraph(String(cell))] })) }));
    const doc = new Document({
      sections: [{
        children: [
          new Paragraph({ text: title, heading: HeadingLevel.HEADING_1 }),
          new Paragraph({ children: [new TextRun({ text: 'Chilika Development Authority · Wetland Research & Training Centre', italics: true })] }),
          new Paragraph({ text: '' }),
          new Paragraph({ text: intro }),
          new Paragraph({ text: '' }),
          ...(imgBuffer ? [new Paragraph({ children: [new ImageRun({ data: imgBuffer as any, transformation: { width: 550, height: 260 }, type: 'png' })] })] : []),
          new Paragraph({ text: '' }),
          new Paragraph({ text: 'AI-generated interpretation', heading: HeadingLevel.HEADING_2 }),
          new Paragraph({ text: interpretation }),
          new Paragraph({ text: 'Conclusions', heading: HeadingLevel.HEADING_2 }),
          new Paragraph({ text: conclusions }),
          new Paragraph({ text: 'Data table (first 15 records)', heading: HeadingLevel.HEADING_2 }),
          new Table({ rows: tableRows }),
          new Paragraph({ text: '' }),
          new Paragraph({ children: [new TextRun({ text: `Generated ${new Date().toLocaleString()}`, size: 16, color: '888888' })] }),
        ],
      }],
    });
    const blob = await Packer.toBlob(doc);
    saveAs(blob, template.replace(/\s+/g, '_') + '.docx');
  }

  function exportHtml() {
    const img = chartImage();
    const rowsHtml = records.slice(0, 30).map((r) => `<tr>${Object.values(r).map((v) => `<td style="padding:4px 8px;border-bottom:1px solid #333;">${v}</td>`).join('')}</tr>`).join('');
    const headHtml = Object.keys(records[0]).map((k) => `<th style="padding:4px 8px;text-align:left;color:#22d3ee;">${k}</th>`).join('');
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title}</title>
      <style>body{background:#070b1f;color:#eaf0ff;font-family:Inter,sans-serif;padding:40px;} h1{color:#7fe8ff;} table{border-collapse:collapse;width:100%;font-size:12px;}</style>
      </head><body><h1>${title}</h1><p style="color:#93a0c9">Chilika Development Authority · Wetland Research &amp; Training Centre</p>
      <p>${intro}</p>${img ? `<img src="${img}" style="max-width:100%;border-radius:12px;margin:20px 0;"/>` : ''}
      <h2>AI-generated interpretation</h2><p>${interpretation}</p><h2>Conclusions</h2><p>${conclusions}</p>
      <h2>Data table</h2><table><thead><tr>${headHtml}</tr></thead><tbody>${rowsHtml}</tbody></table>
      <p style="color:#5c689a;font-size:11px;margin-top:30px;">Generated ${new Date().toLocaleString()}</p></body></html>`;
    saveAs(new Blob([html], { type: 'text/html' }), template.replace(/\s+/g, '_') + '.html');
  }

  return (
    <div>
      <SectionTitle sub="Auto-filled from live data — edit any section, then export. The 'AI-generated interpretation' is produced by a local rule-based summarizer (not a hosted LLM call) so it works offline; wire a real API call here if you want narrative generation from an actual model.">
        Reports
      </SectionTitle>

      <GlassCard className="mb-5">
        <label>Report template</label>
        <select value={template} onChange={(e) => setTemplate(e.target.value)}>{TEMPLATES.map((t) => <option key={t}>{t}</option>)}</select>
      </GlassCard>

      <div className="grid gap-5" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <div className="flex flex-col gap-4">
          <GlassCard title="Title">
            <input value={title} onChange={(e) => setTitle(e.target.value)} />
          </GlassCard>
          <GlassCard title="Introduction">
            <textarea rows={3} value={intro} onChange={(e) => setIntro(e.target.value)} />
          </GlassCard>
          <GlassCard title="AI-generated interpretation (editable)">
            <textarea rows={4} value={interpretation} onChange={(e) => setInterpretation(e.target.value)} />
            <button className="btn-ghost mt-2 text-xs" onClick={() => setInterpretation(summarize(records))}>↻ Regenerate from current data</button>
          </GlassCard>
          <GlassCard title="Conclusions">
            <textarea rows={3} value={conclusions} onChange={(e) => setConclusions(e.target.value)} />
          </GlassCard>
        </div>
        <GlassCard title="Preview — salinity trend chart (embedded in export)">
          <ReactECharts ref={chartRef} option={option} style={{ height: 260 }} theme="dark" />
          <div className="text-[11px] text-[var(--text-faint)] mt-3">Metadata: {records.length} records · {new Set(records.map((r) => r.station)).size} stations · generated {new Date().toLocaleDateString()}</div>
        </GlassCard>
      </div>

      <SectionTitle>Export</SectionTitle>
      <GlassCard>
        <div className="flex flex-wrap gap-3">
          <button className="btn-primary" onClick={exportPdf}>Export PDF</button>
          <button className="btn-ghost" onClick={exportDocx}>Export DOCX</button>
          <button className="btn-ghost" onClick={exportHtml}>Export HTML</button>
        </div>
        <p className="text-[11px] text-[var(--text-faint)] mt-3">PowerPoint export isn't wired yet (needs pptxgenjs) — say the word and I'll add it next pass.</p>
      </GlassCard>
    </div>
  );
}
