# Chilika Lagoon Geospatial Intelligence & Analytics Platform (GIAP)

React 18 + TypeScript + Vite + Tailwind CSS. Dark-navy glassmorphism theme.

## Run locally
```
npm install
npm run dev
```

## Build for production / GitHub Pages
```
npm run build
```
Output goes to `dist/`. `vite.config.ts` sets `base: '/Chilika-Lagoon-Geospatial-Intelligence-Analytics-Platform/'` to match
`ashim6116.github.io/Chilika-Lagoon-Geospatial-Intelligence-Analytics-Platform` — change this if you deploy under a different repo name.

## Deploy to GitHub Pages
```
npm run build
# push the contents of dist/ to the gh-pages branch, or use the gh-pages npm package:
npm install -D gh-pages
npx gh-pages -d dist
```

## Modules
- **Home** — hero, live KPI dashboard, quick access, quick map preview
- **About** — Chilika overview, boundary upload (GeoJSON/KML/KMZ/zipped Shapefile) with real turf.js area/perimeter, India/Odisha/Chilika reference maps
- **Remote Sensing** — upload a GeoTIFF, map its bands, compute 20+ real spectral indices (NDVI/NDWI/MNDWI/EVI/NBR/LST/etc.) or a custom band-math expression, run unsupervised k-means classification, run a Python (Pyodide/WASM) script in-browser, and connect live Google Earth Engine analysis (needs your own OAuth Client ID + Cloud Project — see in-app instructions) or embed a public EE App / link to the EE Code Editor
- **Statistical Analysis** — CTD / Current Meter / Bathymetry / Water Quality sub-modules, 20+ ECharts chart types, sortable table
- **Data Manager** — import CSV/Excel/GeoJSON/zipped-Shapefile/KML/KMZ/GPX, export CSV/Excel/GeoJSON/KML/PDF/JSON
- **Reports** — editable report builder (title/intro/interpretation/conclusions) auto-filled from live data, exports to PDF/DOCX/HTML with an embedded chart image and data table

## Known gaps (flagged deliberately, not silently faked)
- No backend server: SQL/PostgreSQL/Access connections, server-side ML training (Random Forest/SVM/CART/KNN/Max-Likelihood/Neural-Net), atmospheric correction, cloud masking, and NetCDF/HDF/DXF/DWG/ECW format conversion all need GDAL/OGR or a Python geoprocessing backend that does not exist in a static Pages deployment.
- The "AI assistant" is a transparent rule-based command router, not a hosted LLM — swap in a real API call in `src/lib/aiCommands.ts` if/when you wire a backend.
- Shapefile/GeoTIFF *export* and PowerPoint report export aren't wired yet.
