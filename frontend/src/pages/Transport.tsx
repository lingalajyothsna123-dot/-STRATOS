import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Plus, Trash2 } from 'lucide-react'
import { api } from '../services/api'
import { Alert, Card, Disclaimer, ErrorBox, Num, PageHeader, ReportButton, Spinner, Stat, Field, chart, fmt, useAction } from '../components/ui'

const LAYER_COLORS = ['#1e293b', '#334155', '#64748b', '#a8a29e', '#78716c']

export default function Transport() {
  const [tab, setTab] = useState<'traffic' | 'pavement'>('traffic')
  const [counts, setCounts] = useState<{ name: string; n: number }[]>([{ name: 'Cars', n: 0 }, { name: 'Buses', n: 0 }, { name: 'Light commercial', n: 0 }, { name: 'Trucks', n: 0 }])
  const [g, setG] = useState(5); const [yrs, setYrs] = useState(15); const traf = useAction<any>()
  const [p, setP] = useState({ initial_cvpd: 800, growth_pct: 5, design_life_yr: 15, vdf: 3.5, lane_dist: 0.75, reliability_pct: 90, overall_sd: 0.45, initial_psi: 4.2, terminal_psi: 2.5, subgrade_mr_mpa: 50 })
  const [layers, setLayers] = useState([{ name: 'Asphalt concrete', thickness_mm: 100, layer_coeff: 0.44, drainage_coeff: 1 }, { name: 'Granular base', thickness_mm: 200, layer_coeff: 0.14, drainage_coeff: 1 }, { name: 'Granular sub-base', thickness_mm: 250, layer_coeff: 0.11, drainage_coeff: 1 }])
  const pav = useAction<any>(); const r = pav.data
  const setL = (i: number, k: string, v: any) => setLayers(layers.map((l, j) => (j === i ? { ...l, [k]: v } : l)))
  const total = layers.reduce((s, l) => s + l.thickness_mm, 0)

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader title="Transportation Engineering" subtitle="Project traffic from your own counts and check a flexible pavement section with the AASHTO 1993 structural-number method." />
      <div className="mb-4 flex gap-2">{(['traffic', 'pavement'] as const).map((k) => <button key={k} className={tab === k ? 'btn' : 'btn-ghost'} onClick={() => setTab(k)}>{k === 'traffic' ? 'Traffic data' : 'Pavement design'}</button>)}</div>
      <div className="mb-4"><Disclaimer /></div>
      {tab === 'traffic' ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card title="Vehicle counts (per day)" action={<button className="btn-ghost !py-1" onClick={() => setCounts([...counts, { name: 'Class', n: 0 }])}><Plus size={14} />Class</button>}>
            <div className="space-y-2">{counts.map((c, i) => <div key={i} className="grid grid-cols-[1fr_6rem_auto] items-end gap-2"><Field label={i === 0 ? 'Vehicle class' : ''}><input className="input" value={c.name} onChange={(e) => setCounts(counts.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} /></Field>
              <Num label={i === 0 ? 'Count' : ''} value={c.n} onChange={(v) => setCounts(counts.map((x, j) => (j === i ? { ...x, n: v } : x)))} /><button className="btn-ghost !px-2" aria-label="Remove" disabled={counts.length === 1} onClick={() => setCounts(counts.filter((_, j) => j !== i))}><Trash2 size={14} /></button></div>)}</div>
            <div className="mt-3 grid grid-cols-2 gap-3"><Num label="Growth rate" unit="%/yr" value={g} onChange={setG} /><Num label="Years" step="1" value={yrs} onChange={(v) => setYrs(Math.round(v))} /></div>
            <button className="btn mt-4 w-full" onClick={() => traf.run(() => api('/transport/traffic', { body: { counts: Object.fromEntries(counts.map((c) => [c.name, c.n])), growth_pct: g, years: yrs } }))}>Project traffic</button>
          </Card>
          <div className="space-y-4 lg:col-span-2"><ErrorBox msg={traf.error} />{traf.loading && <Spinner />}
            {traf.data ? <><div className="grid grid-cols-3 gap-3"><Stat label="Current daily total" value={traf.data.current_total} unit="veh/day" /><Stat label={`Year ${yrs}`} value={traf.data.projection[yrs].aadt} unit="veh/day" /><Stat label="Growth" value={`${g} % / yr`} /></div>
              <Card title="Projected daily traffic" action={<ReportButton runId={traf.data.run_id} />}><div className="h-56"><ResponsiveContainer><LineChart data={traf.data.projection}><CartesianGrid stroke={chart.grid} /><XAxis dataKey="year" stroke={chart.axis} fontSize={11} /><YAxis stroke={chart.axis} fontSize={11} width={50} /><Tooltip {...chart.tooltip} formatter={(v: number) => fmt(v, 0)} /><Line dataKey="aadt" stroke={chart.cyan} dot={false} /></LineChart></ResponsiveContainer></div></Card>
              <Card title="Composition"><div className="h-44"><ResponsiveContainer><BarChart data={Object.entries(traf.data.share_pct).map(([name, v]) => ({ name, v }))}><CartesianGrid stroke={chart.grid} vertical={false} /><XAxis dataKey="name" stroke={chart.axis} fontSize={11} /><YAxis stroke={chart.axis} fontSize={11} width={32} unit="%" /><Tooltip {...chart.tooltip} formatter={(v: number) => `${v.toFixed(1)} %`} /><Bar dataKey="v" fill={chart.blue} radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div></Card></>
              : <Card><p className="py-10 text-center text-sm text-slate-400">Enter counts from your traffic survey. STRATOS does not supply traffic data.</p></Card>}</div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4">
            <Card title="Traffic and reliability"><div className="grid grid-cols-2 gap-3">
              <Num label="Initial commercial vehicles" unit="/day" value={p.initial_cvpd} onChange={(v) => setP({ ...p, initial_cvpd: v })} tip="Commercial vehicles per day in the first year, in the design direction." /><Num label="Growth rate" unit="%" value={p.growth_pct} onChange={(v) => setP({ ...p, growth_pct: v })} />
              <Num label="Design life" unit="yr" value={p.design_life_yr} onChange={(v) => setP({ ...p, design_life_yr: Math.round(v) })} /><Num label="Vehicle damage factor" value={p.vdf} onChange={(v) => setP({ ...p, vdf: v })} tip="Standard axles per commercial vehicle. Measure it from axle-load surveys." />
              <Num label="Lane distribution" value={p.lane_dist} onChange={(v) => setP({ ...p, lane_dist: v })} tip="Share of commercial traffic using the design lane." /><Num label="Reliability" unit="%" value={p.reliability_pct} onChange={(v) => setP({ ...p, reliability_pct: v })} />
              <Num label="Overall std. deviation" value={p.overall_sd} onChange={(v) => setP({ ...p, overall_sd: v })} /><Num label="Subgrade modulus" unit="MPa" value={p.subgrade_mr_mpa} onChange={(v) => setP({ ...p, subgrade_mr_mpa: v })} tip="Resilient modulus of the subgrade." />
              <Num label="Initial serviceability" value={p.initial_psi} onChange={(v) => setP({ ...p, initial_psi: v })} /><Num label="Terminal serviceability" value={p.terminal_psi} onChange={(v) => setP({ ...p, terminal_psi: v })} /></div></Card>
            <Card title="Layers (top to bottom)" action={<button className="btn-ghost !py-1" disabled={layers.length >= 8} onClick={() => setLayers([...layers, { name: 'Layer', thickness_mm: 150, layer_coeff: 0.1, drainage_coeff: 1 }])}><Plus size={14} />Layer</button>}>
              <Alert kind="info">Layer coefficients shown are commonly quoted AASHTO-93 starting values. Replace them with values justified for your materials.</Alert>
              <div className="mt-3 space-y-3">{layers.map((l, i) => <div key={i} className="space-y-2 rounded-lg border border-white/10 p-3"><div className="flex gap-2"><input className="input" value={l.name} onChange={(e) => setL(i, 'name', e.target.value)} aria-label="Layer name" /><button className="btn-ghost !px-2" aria-label="Remove layer" disabled={layers.length === 1} onClick={() => setLayers(layers.filter((_, j) => j !== i))}><Trash2 size={14} /></button></div>
                <div className="grid grid-cols-3 gap-2"><Num label="Thickness" unit="mm" value={l.thickness_mm} onChange={(v) => setL(i, 'thickness_mm', v)} /><Num label="Coeff. a" value={l.layer_coeff} onChange={(v) => setL(i, 'layer_coeff', v)} tip="Structural layer coefficient per inch." /><Num label="Drainage m" value={l.drainage_coeff} onChange={(v) => setL(i, 'drainage_coeff', v)} /></div></div>)}</div></Card>
            <button className="btn w-full" onClick={() => pav.run(() => api('/transport/pavement', { body: { ...p, layers } }))}>Check pavement</button>
          </div>
          <div className="space-y-4 lg:col-span-2"><ErrorBox msg={pav.error} />{pav.loading && <Spinner />}
            {r ? <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><Stat label="Design traffic" value={r.design_msa} unit="msa" tip="Million standard axles over the design life." /><Stat label="Required SN" value={r.required_sn} /><Stat label="Provided SN" value={r.provided_sn} tone={r.adequate ? 'good' : 'bad'} /><Stat label="Total thickness" value={r.total_thickness_mm} unit="mm" /></div>
              <Alert kind={r.adequate ? 'ok' : 'warn'}>{r.adequate ? 'The layers provide at least the required structural number for this traffic and subgrade.' : 'The layers provide less structural number than required. Increase thickness or use stronger layer materials.'} <ReportButton runId={r.run_id} /></Alert>
              <Card title="Pavement cross-section (to scale in depth)"><div className="flex gap-4"><div className="w-40 shrink-0 overflow-hidden rounded-lg border border-white/10" style={{ height: 300 }}>{layers.map((l, i) => <div key={i} title={l.name} style={{ height: `${(l.thickness_mm / total) * 100}%`, background: LAYER_COLORS[i % 5] }} />)}</div>
                <div className="flex-1 space-y-1 text-sm">{r.layers.map((l: any, i: number) => <div key={i} className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm" style={{ background: LAYER_COLORS[i % 5] }} /><span>{l.name}</span><span className="ml-auto text-slate-400">{l.thickness_mm} mm, SN {l.sn_contribution.toFixed(2)}</span></div>)}</div></div></Card></>
              : <Card><p className="py-10 text-center text-sm text-slate-400">Enter traffic, subgrade and layer data, then check the pavement.</p></Card>}</div>
        </div>
      )}
    </div>
  )
}
