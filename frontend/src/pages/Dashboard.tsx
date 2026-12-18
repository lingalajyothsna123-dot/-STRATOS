import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Box, Ruler, Layers, FlaskConical, Mountain, Route, Droplets, Leaf, BrainCircuit, BarChart3 } from 'lucide-react'
import { api } from '../services/api'
import { Alert, Card, Empty, Spinner, Stat, chart } from '../components/ui'
import Viewer from '../three/Viewer'
import { buildingModel } from '../three/models'

const MODULES = [
  ['/studio', 'Infrastructure Studio', 'Explore buildings, bridges and roads in 3D', Box], ['/structural', 'Structural Lab', 'Beam and column analysis with diagrams', Ruler],
  ['/materials', 'Material Research', 'Compare construction materials', Layers], ['/concrete', 'Concrete Lab', 'Mix design and strength data', FlaskConical],
  ['/geotech', 'Geotechnical Lab', 'Soil tests and classification', Mountain], ['/transport', 'Transportation', 'Traffic and flexible pavement design', Route],
  ['/water', 'Water Resources', 'Harvesting, runoff and channel flow', Droplets], ['/environment', 'Environment', 'Embodied carbon comparison', Leaf],
  ['/ai', 'AI Research Lab', 'Soil, strength and road-image models', BrainCircuit], ['/analytics', 'Analytics & Reports', 'History, PDF and CSV export', BarChart3],
] as const

export default function Dashboard() {
  const [stats, setStats] = useState<any>(null)
  const [err, setErr] = useState('')
  const parts = useMemo(() => buildingModel(5, 3, 2), [])
  useEffect(() => { api('/stats').then(setStats).catch((e) => setErr(e.message)) }, [])
  const bars = stats ? Object.entries(stats.by_module).map(([module, runs]) => ({ module, runs })) : []
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="relative lg:col-span-3">
          <Viewer parts={parts} autoRotate height={380} camera={[26, 16, 26]} />
          <div className="pointer-events-none absolute left-4 top-4">
            <h1 className="text-3xl font-bold sm:text-4xl">STRATOS</h1>
            <p className="mt-1 max-w-xs text-sm text-slate-300">A virtual laboratory for structures, soils, materials, pavements and water. Drag the model to inspect it.</p>
          </div>
        </div>
        <div className="space-y-4 lg:col-span-2">
          {err && <Alert>{err}</Alert>}
          {!stats && !err && <Spinner label="Loading statistics..." />}
          {stats && (
            <div className="grid grid-cols-2 gap-3">
              <Stat label="Simulations run" value={stats.simulations} /><Stat label="Materials in library" value={stats.materials} />
              <Stat label="Concrete lab records" value={stats.experiments} /><Stat label="Active modules" value={10} />
            </div>
          )}
          <Card title="Simulations by module">
            {bars.length === 0 ? <Empty title="No simulations yet" hint="Run a calculation in any module and it will appear here." /> : (
              <div className="h-40"><ResponsiveContainer><BarChart data={bars}><CartesianGrid stroke={chart.grid} vertical={false} /><XAxis dataKey="module" stroke={chart.axis} fontSize={11} /><YAxis allowDecimals={false} stroke={chart.axis} fontSize={11} width={28} /><Tooltip {...chart.tooltip} /><Bar dataKey="runs" fill={chart.cyan} radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>
            )}
          </Card>
        </div>
      </div>
      <Card title="Infrastructure preview" action={<Link to="/studio" className="btn-ghost !py-1">Explore in Studio</Link>}>
        <Viewer parts={parts} showcase autoRotate height={460} camera={[30, 17, 30]} />
        <p className="mt-2 text-xs text-slate-400">Reinforced-concrete frame from the 3D Infrastructure Studio. Drag to orbit, scroll to zoom. It turns slowly until you take over.</p>
      </Card>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Modules" className="lg:col-span-2">
          <div className="grid gap-2 sm:grid-cols-2">
            {MODULES.map(([to, name, desc, Icon]) => (
              <Link key={to} to={to} className="flex items-start gap-3 rounded-lg border border-white/5 p-3 transition hover:border-cyan-400/40 hover:bg-white/5">
                <Icon size={18} className="mt-0.5 text-cyan-400" /><div><div className="text-sm font-medium text-white">{name}</div><div className="text-xs text-slate-400">{desc}</div></div>
              </Link>
            ))}
          </div>
        </Card>
        <Card title="Recent activity">
          {!stats || stats.recent.length === 0 ? <Empty title="Nothing yet" hint="Your latest calculations will be listed here." /> : (
            <ul className="space-y-2 text-sm">{stats.recent.map((r: any) => (
              <li key={r.id} className="flex justify-between gap-2 border-b border-white/5 pb-2"><span className="truncate">{r.title}</span><span className="shrink-0 text-xs text-slate-500">{r.module}</span></li>
            ))}</ul>
          )}
        </Card>
      </div>
      <Alert kind="info">STRATOS is an educational platform. Calculations use recognised textbook and code formulas, but they are not certified design tools.</Alert>
    </div>
  )
}
