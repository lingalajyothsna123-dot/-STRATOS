import { useState } from 'react'
import { CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from 'recharts'
import { Plus, Trash2 } from 'lucide-react'
import { api } from '../services/api'
import { Alert, Card, Disclaimer, Empty, ErrorBox, KV, Num, PageHeader, ReportButton, Spinner, Stat, chart, useAction } from '../components/ui'

type Row = { a: number; b: number }
const EXAMPLE_SIEVE: Row[] = [{ a: 4.75, b: 40 }, { a: 2, b: 90 }, { a: 0.85, b: 130 }, { a: 0.425, b: 120 }, { a: 0.25, b: 60 }, { a: 0.15, b: 40 }, { a: 0.075, b: 20 }]
const EXAMPLE_LL: Row[] = [{ a: 15, b: 52.4 }, { a: 22, b: 48.9 }, { a: 28, b: 46.1 }, { a: 35, b: 43.7 }]

function Rows({ rows, setRows, la, lb, ua, ub, max = 20 }: { rows: Row[]; setRows: (r: Row[]) => void; la: string; lb: string; ua?: string; ub?: string; max?: number }) {
  const set = (i: number, k: 'a' | 'b', v: number) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)))
  return (
    <div className="space-y-2">
      {rows.map((r, i) => (
        <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2"><Num label={i === 0 ? la : ''} unit={ua} value={r.a} onChange={(v) => set(i, 'a', v)} /><Num label={i === 0 ? lb : ''} unit={ub} value={r.b} onChange={(v) => set(i, 'b', v)} />
          <button className="btn-ghost !px-2" aria-label="Remove row" onClick={() => setRows(rows.filter((_, j) => j !== i))}><Trash2 size={14} /></button></div>
      ))}
      <button className="btn-ghost" disabled={rows.length >= max} onClick={() => setRows([...rows, { a: 0, b: 0 }])}><Plus size={14} />Add row</button>
    </div>
  )
}

export default function Geotech() {
  const [tab, setTab] = useState<'moisture' | 'atterberg' | 'sieve'>('moisture')
  const [m, setM] = useState({ can_g: 20, wet_g: 120, dry_g: 100 }); const mo = useAction<any>()
  const [ll, setLl] = useState<Row[]>([]); const [pl, setPl] = useState(22); const [nw, setNw] = useState(0); const at = useAction<any>()
  const [sv, setSv] = useState<Row[]>([]); const [sll, setSll] = useState(0); const [spi, setSpi] = useState(0); const si = useAction<any>()
  const a = at.data, s = si.data

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader title="Geotechnical Engineering Lab" subtitle="Process soil index tests from your own laboratory readings: moisture content, Atterberg limits and sieve analysis, with USCS classification." />
      <div className="mb-4 flex flex-wrap gap-2">{([['moisture', 'Moisture content'], ['atterberg', 'Atterberg limits'], ['sieve', 'Grain size and classification']] as const).map(([k, l]) => <button key={k} className={tab === k ? 'btn' : 'btn-ghost'} onClick={() => setTab(k)}>{l}</button>)}</div>
      <div className="mb-4"><Disclaimer /></div>
      {tab === 'moisture' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card title="Oven-drying readings"><div className="space-y-3"><Num label="Empty container" unit="g" value={m.can_g} onChange={(v) => setM({ ...m, can_g: v })} /><Num label="Container + wet soil" unit="g" value={m.wet_g} onChange={(v) => setM({ ...m, wet_g: v })} /><Num label="Container + dry soil" unit="g" value={m.dry_g} onChange={(v) => setM({ ...m, dry_g: v })} />
            <button className="btn w-full" onClick={() => mo.run(() => api('/geotech/moisture', { body: m }))}>Calculate</button></div></Card>
          <div className="space-y-4 lg:col-span-2"><ErrorBox msg={mo.error} />{mo.loading && <Spinner />}
            {mo.data ? <><div className="grid grid-cols-3 gap-3"><Stat label="Moisture content" value={mo.data.moisture_content_pct} unit="%" tip="w = mass of water / mass of dry solids x 100" /><Stat label="Water mass" value={mo.data.water_mass_g} unit="g" /><Stat label="Dry soil mass" value={mo.data.dry_soil_mass_g} unit="g" /></div><ReportButton runId={mo.data.run_id} /></> : <Card><Empty title="No result yet" hint="Enter the three weighings from your oven-drying test." /></Card>}</div>
        </div>
      )}
      {tab === 'atterberg' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4">
            <Card title="Liquid limit (flow curve)" action={<button className="btn-ghost !py-1" onClick={() => setLl(EXAMPLE_LL)}>Load worked example</button>}>
              <p className="mb-2 text-xs text-slate-400">Casagrande cup: number of blows and water content for each trial. The worked example is illustrative, not a measurement.</p>
              <Rows rows={ll} setRows={setLl} la="Blows N" lb="Water content" ub="%" max={12} /></Card>
            <Card title="Other inputs"><div className="space-y-3"><Num label="Plastic limit" unit="%" value={pl} onChange={setPl} /><Num label="Natural water content (optional)" unit="%" value={nw} onChange={setNw} tip="Used for the liquidity index. Leave 0 to skip." /></div></Card>
            <button className="btn w-full" onClick={() => at.run(() => api('/geotech/atterberg', { body: { blows: ll.map((r) => r.a), water_pct: ll.map((r) => r.b), plastic_limit_pct: pl, natural_w_pct: nw || undefined } }))}>Calculate limits</button>
          </div>
          <div className="space-y-4 lg:col-span-2"><ErrorBox msg={at.error} />{at.loading && <Spinner />}
            {a ? <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><Stat label="Liquid limit" value={a.liquid_limit_pct} unit="%" /><Stat label="Plasticity index" value={a.plasticity_index} unit="%" tip="PI = LL - PL" /><Stat label="Flow index" value={a.flow_index} /><Stat label="USCS group" value={a.classification ? `${a.classification.symbol}` : '-'} />
                {a.liquidity_index !== undefined && <Stat label="Liquidity index" value={a.liquidity_index} />}{a.consistency && <Stat label="Consistency" value={a.consistency} />}</div>
              <Card title="Flow curve" action={<ReportButton runId={a.run_id} />}><div className="h-56"><ResponsiveContainer><ComposedChart><CartesianGrid stroke={chart.grid} /><XAxis type="number" dataKey="blows" scale="log" domain={[10, 100]} ticks={[10, 20, 25, 30, 40, 60, 100]} stroke={chart.axis} fontSize={11} name="Blows" /><YAxis type="number" dataKey="w" stroke={chart.axis} fontSize={11} domain={['auto', 'auto']} /><Tooltip {...chart.tooltip} />
                <ReferenceLine x={25} stroke={chart.amber} strokeDasharray="4 4" label={{ value: 'N = 25', fill: chart.amber, fontSize: 11 }} /><Scatter data={a.points} fill={chart.cyan} name="Trials (% water)" /></ComposedChart></ResponsiveContainer></div></Card>
              <Card title="Plasticity chart"><div className="h-60"><ResponsiveContainer><ComposedChart><CartesianGrid stroke={chart.grid} /><XAxis type="number" dataKey="ll" domain={[0, 100]} stroke={chart.axis} fontSize={11} /><YAxis type="number" dataKey="pi" domain={[0, 60]} stroke={chart.axis} fontSize={11} /><Tooltip {...chart.tooltip} /><Legend />
                <Line data={[{ ll: 20, pi: 0 }, { ll: 100, pi: 58.4 }]} dataKey="pi" name="A-line" stroke={chart.violet} dot={false} /><ReferenceLine x={50} stroke={chart.grid} /><Scatter data={[{ ll: a.liquid_limit_pct, pi: a.plasticity_index }]} dataKey="pi" name="This soil" fill={chart.cyan} /></ComposedChart></ResponsiveContainer></div>
                <p className="text-xs text-slate-400">Above the A-line plots clays (C); below it plots silts (M). LL of 50 separates low from high plasticity.</p></Card></> : <Card><Empty title="No result yet" hint="Enter at least three liquid-limit trials, or load the worked example." /></Card>}</div>
        </div>
      )}
      {tab === 'sieve' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4">
            <Card title="Sieve analysis" action={<button className="btn-ghost !py-1" onClick={() => { setSv(EXAMPLE_SIEVE); setSll(0); setSpi(0) }}>Load worked example</button>}>
              <p className="mb-2 text-xs text-slate-400">Enter sieve size and mass retained. Include the pan as 0.0 mm only if you have no 0.075 mm sieve. The example is illustrative, not measured.</p>
              <Rows rows={sv} setRows={setSv} la="Sieve" ua="mm" lb="Retained" ub="g" /></Card>
            <Card title="Fines properties (if fines > 5 %)"><div className="grid grid-cols-2 gap-3"><Num label="Liquid limit" unit="%" value={sll} onChange={setSll} /><Num label="Plasticity index" unit="%" value={spi} onChange={setSpi} /></div></Card>
            <button className="btn w-full" onClick={() => si.run(() => api('/geotech/sieve', { body: { sieves_mm: sv.map((r) => r.a), retained_g: sv.map((r) => r.b), ...(sll > 0 ? { liquid_limit: sll, plasticity_index: spi } : {}) } }))}>Analyse grading</button>
          </div>
          <div className="space-y-4 lg:col-span-2"><ErrorBox msg={si.error} />{si.loading && <Spinner />}
            {s ? <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><Stat label="D10" value={s.D10_mm ?? '-'} unit="mm" tip="Particle size at which 10 % of the soil is finer." /><Stat label="D30" value={s.D30_mm ?? '-'} unit="mm" /><Stat label="D60" value={s.D60_mm ?? '-'} unit="mm" /><Stat label="Fines (< 0.075 mm)" value={s.fines_pct} unit="%" />
                <Stat label="Cu" value={s.Cu ?? '-'} tip="Uniformity coefficient D60/D10" /><Stat label="Cc" value={s.Cc ?? '-'} tip="Curvature coefficient D30^2/(D10 D60)" />
                <div className="col-span-2"><Stat label="USCS classification" value={s.classification ? `${s.classification.symbol} - ${s.classification.name}` : 'Not available'} tone={s.classification ? 'good' : 'default'} /></div></div>
              {s.classification_note && <Alert kind="warn">{s.classification_note}</Alert>}
              <Card title="Grain size distribution" action={<ReportButton runId={s.run_id} />}><div className="h-64"><ResponsiveContainer><ComposedChart data={s.sieves_mm.map((x: number, i: number) => ({ size: x, passing: s.percent_passing[i] }))}><CartesianGrid stroke={chart.grid} /><XAxis type="number" dataKey="size" scale="log" domain={[0.05, 10]} ticks={[0.075, 0.15, 0.425, 1, 2, 4.75, 10]} stroke={chart.axis} fontSize={11} reversed /><YAxis domain={[0, 100]} stroke={chart.axis} fontSize={11} width={32} /><Tooltip {...chart.tooltip} /><Line dataKey="passing" name="% passing" stroke={chart.cyan} dot /></ComposedChart></ResponsiveContainer></div></Card>
            </> : <Card><Empty title="No grading yet" hint="Enter at least three sieves and the mass retained on each, or load the worked example." /></Card>}</div>
        </div>
      )}
    </div>
  )
}
