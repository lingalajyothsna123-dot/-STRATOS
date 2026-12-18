import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { Spinner } from './components/ui'

const pages = {
  Dashboard: lazy(() => import('./pages/Dashboard')), Studio: lazy(() => import('./pages/Studio')), Structural: lazy(() => import('./pages/Structural')),
  Materials: lazy(() => import('./pages/Materials')), Concrete: lazy(() => import('./pages/Concrete')), Geotech: lazy(() => import('./pages/Geotech')),
  Transport: lazy(() => import('./pages/Transport')), Water: lazy(() => import('./pages/Water')), Environment: lazy(() => import('./pages/Environment')),
  AI: lazy(() => import('./pages/AI')), Analytics: lazy(() => import('./pages/Analytics')),
}

export default function App() {
  return (
    <Suspense fallback={<Spinner label="Loading module..." />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<pages.Dashboard />} /><Route path="studio" element={<pages.Studio />} /><Route path="structural" element={<pages.Structural />} />
          <Route path="materials" element={<pages.Materials />} /><Route path="concrete" element={<pages.Concrete />} /><Route path="geotech" element={<pages.Geotech />} />
          <Route path="transport" element={<pages.Transport />} /><Route path="water" element={<pages.Water />} /><Route path="environment" element={<pages.Environment />} />
          <Route path="ai" element={<pages.AI />} /><Route path="analytics" element={<pages.Analytics />} />
          <Route path="*" element={<div className="p-8 text-slate-400">Page not found.</div>} />
        </Route>
      </Routes>
    </Suspense>
  )
}
