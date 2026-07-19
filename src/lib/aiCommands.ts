// A transparent, rule-based command interpreter. This is NOT a hosted LLM —
// it pattern-matches common phrasings to real in-app actions and data summaries,
// so it works fully offline with zero backend. Swap in a real Claude API call
// here later if/when a backend key is available.

export interface AiAction {
  reply: string;
  navigate?: string; // route path
  setIndex?: string;
  setYear?: string;
}

const INDEX_WORDS: Record<string, string> = {
  ndvi: 'NDVI', ndwi: 'NDWI', mndwi: 'MNDWI', evi: 'EVI', savi: 'SAVI',
  ndbi: 'NDBI', nbr: 'NBR', lst: 'LST', turbidity: 'TURB', chlorophyll: 'CHL',
};

export function interpretCommand(input: string): AiAction {
  const q = input.toLowerCase();

  const yearMatch = q.match(/\b(20\d{2})\b/);
  const year = yearMatch ? yearMatch[1] : undefined;

  for (const word of Object.keys(INDEX_WORDS)) {
    if (q.includes(word)) {
      return {
        reply: `Opening Remote Sensing with ${INDEX_WORDS[word]} selected${year ? ' for ' + year : ''}. Upload a scene (or connect Earth Engine) to compute it live.`,
        navigate: '/remote-sensing',
        setIndex: INDEX_WORDS[word],
        setYear: year,
      };
    }
  }

  if (q.includes('salinity') && (q.includes('summer') || q.includes('monsoon') || q.includes('compare'))) {
    return { reply: 'Opening Statistical Analysis → CTD Analytics. Use the Month filter to isolate summer (Mar–May) vs monsoon (Jun–Sep) and compare the salinity trend chart.', navigate: '/statistical-analysis' };
  }
  if (q.includes('water quality') && q.includes('report')) {
    return { reply: 'Opening Reports. I\'ve pre-selected the Water Quality template — review the auto-filled charts and stats, then export to PDF or DOCX.', navigate: '/reports' };
  }
  if (q.includes('anomal')) {
    return { reply: 'Opening CTD Analytics. Stations with salinity or DO more than 2 standard deviations from the lagoon mean are flagged in the table — sort by any column to inspect them.', navigate: '/statistical-analysis' };
  }
  if (q.includes('shoreline')) {
    return { reply: 'Shoreline-change prediction needs a trained time-series/DSAS model against multi-year imagery — that\'s in the Remote Sensing → Change Detection roadmap, not yet wired to live compute here. I can help you set up the DSAS workflow instead.', navigate: '/remote-sensing' };
  }
  if (q.includes('forecast')) {
    return { reply: 'Opening Statistical Analysis. Use the chart-type selector and choose "Forecast" — it runs a simple linear/seasonal-naive projection client-side on the filtered series.', navigate: '/statistical-analysis' };
  }
  if (q.includes('map') || q.includes('gis')) {
    return { reply: 'Opening the Remote Sensing map viewer.', navigate: '/remote-sensing' };
  }
  return { reply: 'I can route you to Remote Sensing, Statistical Analysis, Data Manager, or Reports, or summarize the current filtered dataset — try "show NDVI", "compare salinity summer vs monsoon", or "generate a water quality report".' };
}
