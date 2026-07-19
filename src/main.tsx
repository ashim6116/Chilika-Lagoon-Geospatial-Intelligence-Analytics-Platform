import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import 'leaflet/dist/leaflet.css'
import './index.css'
import Layout from './components/Layout'
import { DataProvider } from './lib/DataContext'
import Home from './pages/Home'
import About from './pages/About'
import RemoteSensing from './pages/RemoteSensing'
import StatisticalAnalysis from './pages/StatisticalAnalysis'
import DataManager from './pages/DataManager'
import Reports from './pages/Reports'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DataProvider>
      <BrowserRouter basename="/Chilika-Lagoon-Geospatial-Intelligence-Analytics-Platform">
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
            <Route path="/remote-sensing" element={<RemoteSensing />} />
            <Route path="/statistical-analysis" element={<StatisticalAnalysis />} />
            <Route path="/data-manager" element={<DataManager />} />
            <Route path="/reports" element={<Reports />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </DataProvider>
  </StrictMode>,
)
