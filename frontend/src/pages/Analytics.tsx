import { useEffect, useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Download, Eye, Trash2 } from 'lucide-react'
import { api, reportUrl } from '../services/api'
import { Alert, Card, Empty, ErrorBox, KV, PageHeader, Sel, Spinner, chart } from '../components/ui'

export default function Analytics() {
  const [rows, setRows] = useState<any[] | null>(null); const [err, setErr] = useState(''); const [mod, setMod] = useState('all'); const [mats, setMats] = useState<any[]>([])
  const [open, setOpen] = useState<any>(null); const [project, setProject] = useState(''); const [author, setAuthor] = useState('')
  const load = () => api('/history?limit=500').then(setRows).catch((e) => setErr(e.message))
  useEffect(() => { load(); api('/materials').then((r) => setMats(r.materials)).catch(() => {}) }, [])
  const shown = useMemo(() => (rows || []).filter((r) => mod === 'all' || r.module === mod), [rows, mod])
  const byModule = useMemo(() => Object.entries((rows || []).reduce((a: any, r) => ({ ...a, [r.module]: (a[r.module] || 0) + 1 }), {})).map(([module, runs]) => ({ module, runs })), [rows])
  const byDay = useMemo(() => Object.entries((rows || []).reduce((a: any, r) => ({ ...a, [r.created.slice(0, 10)]: (a[r.created.slice(0, 10)] || 0) + 1 }), {})).sort().map(([day, runs]) => ({ day, runs })), [rows])
  const strength = mats.filter((m) => m.compressive_MPa && m.category !== 'steel').map((m) => ({ name: m.name, MPa: m.compressive_MPa }))
  const view = async (id: number) => setOpen(await api(`/history/${id}`))
  const del = async (id: number) => { await api(`/history/${id}`, { method: 'DELETE' }); if (open?.id === id) setOpen(null); load() }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader title="Research Analytics and Reports" subtitle="Every calculation is saved here. Open a past run, download its PDF report, or export the whole history as CSV." />
      <ErrorBox msg={err} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Runs by module">{byModule.length === 0 ? <Empty title="No runs yet" /> : <div className="h-48"><ResponsiveContainer><BarChart data={byModule}><CartesianGrid stroke={chart.grid} vertical={false} /><XAxis dataKey="module" stroke={chart.axis} fontSize={11} /><YAxis allowDecimals={false} stroke={chart.axis} fontSize={11} width={28} /><Tooltip {...chart.tooltip} /><Bar dataKey="runs" fill={chart.cyan} radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>}</Card>
        <Card title="Activity by day">{byDay.length === 0 ? <Empty title="No activity yet" /> : <div className="h-48"><ResponsiveContainer><LineChart data={byDay}><CartesianGrid stroke={chart.grid} /><XAxis dataKey="day" stroke={chart.axis} fontSize={10} /><YAxis allowDecimals={false} stroke={chart.axis} fontSize={11} width={28} /><Tooltip {...chart.tooltip} /><Line dataKey="runs" stroke={chart.blue} /></LineChart></ResponsiveContainer></div>}</Card>
        <Card title="Library strengths (MPa)">{strength.length === 0 ? <Empty title="No data" /> : <div className="h-48"><ResponsiveContainer><BarChart data={strength}><CartesianGrid stroke={chart.grid} vertical={false} /><XAxis dataKey="name" hide /><YAxis stroke={chart.axis} fontSize={11} width={32} /><Tooltip {...chart.tooltip} /><Bar dataKey="MPa" fill={chart.violet} radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>}</Card>
      </div>
      <Card title="Project history" action={<a className="btn-ghost" href="/api/history/export.csv" download><Download size={14} />Export CSV</a>}>
        <div className="mb-3 grid gap-3 sm:grid-cols-3"><Sel label="Module" value={mod} onChange={setMod} options={[['all', 'All modules'], ...['structural', 'concrete', 'geotech', 'transport', 'water', 'environment', 'ai'].map((m) => [m, m] as [string, string])]} />
          <div><label className="block text-sm"><span className="mb-1 block text-slate-300">Report project name</span><input className="input" value={project} onChange={(e) => setProject(e.target.value)} placeholder="Optional" /></label></div>
          <div><label className="block text-sm"><span className="mb-1 block text-slate-300">Prepared by</span><input className="input" value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Optional" /></label></div></div>
        {!rows ? <Spinner /> : shown.length === 0 ? <Empty title="No saved runs" hint="Calculations you run in any module appear here automatically." /> : (
          <div className="overflow-x-auto"><table className="tbl min-w-[640px]"><thead><tr><th>#</th><th>Date (UTC)</th><th>Module</th><th>Title</th><th></th></tr></thead><tbody>{shown.map((r) => (
            <tr key={r.id}><td>{r.id}</td><td className="whitespace-nowrap text-slate-400">{r.created.replace('T', ' ').slice(0, 16)}</td><td>{r.module}</td><td>{r.title}</td>
              <td><div className="flex justify-end gap-2"><button className="btn-ghost !px-2" aria-label="View run" onClick={() => view(r.id)}><Eye size={14} /></button><a className="btn-ghost !px-2" aria-label="Download PDF report" href={reportUrl(r.id, project, author)} download><Download size={14} /></a><button className="btn-ghost !px-2" aria-label="Delete run" onClick={() => del(r.id)}><Trash2 size={14} /></button></div></td></tr>))}</tbody></table></div>)}
      </Card>
      {open && <Card title={`Run ${open.id}: ${open.title}`}><div className="grid gap-6 md:grid-cols-2"><div><h3 className="mb-1 text-sm text-slate-400">Inputs</h3><KV data={flat(open.inputs)} /></div><div><h3 className="mb-1 text-sm text-slate-400">Results</h3><KV data={flat(open.results)} /></div></div></Card>}
      <Alert kind="info">Reports contain the inputs, formulas, results, assumptions, limitations and references for the module that produced the run.</Alert>
    </div>
  )
}

function flat(o: any, p = ''): Record<string, any> {
  const out: Record<string, any> = {}
  Object.entries(o || {}).forEach(([k, v]) => {
    if (v && typeof v === 'object' && !Array.isArray(v)) Object.assign(out, flat(v, `${p}${k}.`))
    else if (!Array.isArray(v)) out[`${p}${k}`] = v
  })
  return out
}
