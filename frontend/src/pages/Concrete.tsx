import { useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, Line, ComposedChart, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from 'recharts'
import { Plus, Trash2 } from 'lucide-react'
import { api } from '../services/api'
import { Alert, Badge, Card, Disclaimer, Empty, ErrorBox, Field, KV, Num, PageHeader, ReportButton, Sel, Spinner, Stat, chart, fmt, useAction } from '../components/ui'

const GRADES = ['M15', 'M20', 'M25', 'M30', 'M35', 'M40', 'M45', 'M50']

export default function Concrete() {
  const [tab, setTab] = useState<'design' | 'compare' | 'lab'>('design')
  const [f, setF] = useState({ grade: 'M25', exposure: 'moderate', max_agg_mm: 20, slump_mm: 75, zone: 'II', sg_cement: 3.15, sg_fa: 2.65, sg_ca: 2.7 })
  const design = useAction<any>()
  const [mixes, setMixes] = useState([{ name: 'Mix A', cement: 380, water: 190, fine: 700, coarse: 1100 }, { name: 'Mix B', cement: 420, water: 190, fine: 680, coarse: 1090 }])
  const cmp = useAction<any>()
  const [exp, setExp] = useState<any[]>([]); const [err, setErr] = useState('')
  const [e, setE] = useState({ mix_name: '', wc_ratio: 0.5, age_days: 28, strength_mpa: 30, notes: '' }); const add = useAction<any>()
  const [age, setAge] = useState(28); const [target, setTarget] = useState(0.45); const fit = useAction<any>()
  const loadExp = () => api('/concrete/experiments').then(setExp).catch((x) => setErr(x.message))
  useEffect(() => { loadExp() }, [])
  const d = design.data, setMix = (i: number, k: string, v: any) => setMixes(mixes.map((m, j) => (j === i ? { ...m, [k]: v } : m)))
  const saveExp = async () => { await add.run(() => api('/concrete/experiments', { body: e })); loadExp() }
  const props = d && [{ name: 'Cement', kg: d.cement_kg_m3 }, { name: 'Water', kg: d.water_kg_m3 }, { name: 'Fine agg.', kg: d.fine_aggregate_kg_m3 }, { name: 'Coarse agg.', kg: d.coarse_aggregate_kg_m3 }]

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader title="Concrete Research Lab" subtitle="Proportion a mix to the IS 10262 method, compare mixes, and manage your own measured strength data. Theoretical values and measurements are always labelled separately." />
      <div className="mb-4 flex flex-wrap gap-2">{([['design', 'Mix design'], ['compare', 'Mix comparison'], ['lab', 'Experimental data']] as const).map(([k, l]) => <button key={k} className={tab === k ? 'btn' : 'btn-ghost'} onClick={() => setTab(k)}>{l}</button>)}</div>
      <div className="mb-4"><Disclaimer /></div>
      {tab === 'design' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card title="Design inputs"><div className="space-y-3">
            <Sel label="Grade" value={f.grade} onChange={(v) => setF({ ...f, grade: v })} options={GRADES.map((g) => [g, g] as [string, string])} tip="M25 means a characteristic 28-day cube strength of 25 MPa." />
            <Sel label="Exposure" value={f.exposure} onChange={(v) => setF({ ...f, exposure: v })} options={[['mild', 'Mild'], ['moderate', 'Moderate'], ['severe', 'Severe'], ['very_severe', 'Very severe'], ['extreme', 'Extreme']]} tip="Sets the maximum water-cement ratio and minimum cement content (IS 456 Table 5)." />
            <Sel label="Max aggregate size" value={f.max_agg_mm} onChange={(v) => setF({ ...f, max_agg_mm: v })} options={[[10, '10 mm'], [20, '20 mm'], [40, '40 mm']]} />
            <Num label="Slump" unit="mm" value={f.slump_mm} onChange={(v) => setF({ ...f, slump_mm: v })} tip="Workability. Water content rises about 3% per 25 mm above 50 mm." />
            <Sel label="Fine aggregate zone" value={f.zone} onChange={(v) => setF({ ...f, zone: v })} options={[['I', 'Zone I (coarse)'], ['II', 'Zone II'], ['III', 'Zone III'], ['IV', 'Zone IV (fine)']]} />
            <div className="grid grid-cols-3 gap-2"><Num label="SG cement" value={f.sg_cement} onChange={(v) => setF({ ...f, sg_cement: v })} /><Num label="SG fine" value={f.sg_fa} onChange={(v) => setF({ ...f, sg_fa: v })} /><Num label="SG coarse" value={f.sg_ca} onChange={(v) => setF({ ...f, sg_ca: v })} /></div>
            <button className="btn w-full" onClick={() => design.run(() => api('/concrete/mix-design', { body: f }))} disabled={design.loading}>Calculate mix</button></div></Card>
          <div className="space-y-4 lg:col-span-2"><ErrorBox msg={design.error} />{design.loading && <Spinner />}
            {!d && !design.loading && <Card><Empty title="No mix calculated" hint="Choose a grade and exposure, then calculate." /></Card>}
            {d && <>
              <div className="flex items-center gap-2"><Badge type="theoretical" /><span className="text-xs text-slate-400">{d.basis}</span><span className="ml-auto"><ReportButton runId={d.run_id} /></span></div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><Stat label="Target mean strength" value={d.target_mean_strength_MPa} unit="MPa" tip="f'ck = fck + 1.65 s" /><Stat label="Water-cement ratio" value={d.water_cement_ratio} /><Stat label="Cement" value={d.cement_kg_m3} unit="kg/m3" /><Stat label="Water" value={d.water_kg_m3} unit="kg/m3" />
                <Stat label="Fine aggregate" value={d.fine_aggregate_kg_m3} unit="kg/m3" /><Stat label="Coarse aggregate" value={d.coarse_aggregate_kg_m3} unit="kg/m3" /><Stat label="Fresh density" value={d.fresh_density_kg_m3} unit="kg/m3" /><Stat label="Mix ratio C:F:CA" value={`1 : ${d.ratio_by_mass.fine.toFixed(2)} : ${d.ratio_by_mass.coarse.toFixed(2)}`} /></div>
              <Card title="Quantities per m3"><div className="h-52"><ResponsiveContainer><BarChart data={props}><CartesianGrid stroke={chart.grid} vertical={false} /><XAxis dataKey="name" stroke={chart.axis} fontSize={11} /><YAxis stroke={chart.axis} fontSize={11} /><Tooltip {...chart.tooltip} formatter={(v: number) => `${v.toFixed(0)} kg`} /><Bar dataKey="kg" fill={chart.cyan} radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div></Card>
            </>}</div>
        </div>
      )}
      {tab === 'compare' && (
        <div className="space-y-4">
          <Card title="Mixes (kg per m3)" action={<button className="btn-ghost !py-1" disabled={mixes.length >= 6} onClick={() => setMixes([...mixes, { name: `Mix ${String.fromCharCode(65 + mixes.length)}`, cement: 400, water: 190, fine: 700, coarse: 1100 }])}><Plus size={14} />Add mix</button>}>
            <div className="space-y-3">{mixes.map((m, i) => (
              <div key={i} className="grid grid-cols-2 items-end gap-2 sm:grid-cols-6"><Field label="Name"><input className="input" value={m.name} onChange={(x) => setMix(i, 'name', x.target.value)} /></Field>
                <Num label="Cement" value={m.cement} onChange={(v) => setMix(i, 'cement', v)} /><Num label="Water" value={m.water} onChange={(v) => setMix(i, 'water', v)} /><Num label="Fine agg." value={m.fine} onChange={(v) => setMix(i, 'fine', v)} /><Num label="Coarse agg." value={m.coarse} onChange={(v) => setMix(i, 'coarse', v)} />
                <button className="btn-ghost" onClick={() => setMixes(mixes.filter((_, j) => j !== i))} disabled={mixes.length === 1}><Trash2 size={14} />Remove</button></div>))}</div>
            <button className="btn mt-4" onClick={() => cmp.run(() => api('/concrete/compare', { body: { mixes } }))}>Compare</button>
          </Card>
          <ErrorBox msg={cmp.error} />
          {cmp.data && <Card title="Comparison" action={<ReportButton runId={cmp.data.run_id} />}>
            <div className="h-60"><ResponsiveContainer><BarChart data={cmp.data.mixes}><CartesianGrid stroke={chart.grid} vertical={false} /><XAxis dataKey="name" stroke={chart.axis} fontSize={11} /><YAxis stroke={chart.axis} fontSize={11} domain={[0, 'auto']} /><Tooltip {...chart.tooltip} /><Legend />
              <Bar dataKey="water_cement_ratio" name="Water-cement ratio" fill={chart.cyan} /><Bar dataKey="fine_to_total_aggregate" name="Fine / total aggregate" fill={chart.violet} /></BarChart></ResponsiveContainer></div>
            <div className="mt-3 overflow-x-auto"><table className="tbl"><thead><tr><th>Mix</th><th>w/c</th><th>Total mass kg/m3</th><th>Paste fraction</th><th>Aggregate fraction</th></tr></thead><tbody>{cmp.data.mixes.map((m: any) => <tr key={m.name}><td>{m.name}</td><td>{fmt(m.water_cement_ratio)}</td><td>{fmt(m.total_mass_kg_m3, 0)}</td><td>{fmt(m.paste_mass_fraction)}</td><td>{fmt(m.aggregate_fraction)}</td></tr>)}</tbody></table></div></Card>}
        </div>
      )}
      {tab === 'lab' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4">
            <Card title="Record a lab measurement"><div className="space-y-3">
              <Alert kind="info">Only enter strengths you actually measured (for example cube crushing tests). STRATOS stores them as experimental data and never creates any.</Alert>
              <Field label="Mix name"><input className="input" value={e.mix_name} onChange={(x) => setE({ ...e, mix_name: x.target.value })} /></Field>
              <div className="grid grid-cols-2 gap-2"><Num label="Water-cement ratio" value={e.wc_ratio} onChange={(v) => setE({ ...e, wc_ratio: v })} /><Num label="Age" unit="days" step="1" value={e.age_days} onChange={(v) => setE({ ...e, age_days: Math.round(v) })} /></div>
              <Num label="Measured compressive strength" unit="MPa" value={e.strength_mpa} onChange={(v) => setE({ ...e, strength_mpa: v })} />
              <Field label="Notes"><input className="input" value={e.notes} onChange={(x) => setE({ ...e, notes: x.target.value })} placeholder="Specimen size, curing, date" /></Field>
              <ErrorBox msg={add.error} /><button className="btn w-full" onClick={saveExp} disabled={!e.mix_name || add.loading}><Plus size={14} />Save measurement</button></div></Card>
            <Card title="Fit strength vs w/c"><div className="space-y-3"><Num label="Test age" unit="days" step="1" value={age} onChange={(v) => setAge(Math.round(v))} /><Num label="Estimate strength at w/c" value={target} onChange={setTarget} />
              <button className="btn w-full" onClick={() => fit.run(() => api(`/concrete/fit?age_days=${age}&wc_target=${target}`))}>Fit Abrams curve</button><ErrorBox msg={fit.error} /></div></Card>
          </div>
          <div className="space-y-4 lg:col-span-2">
            <ErrorBox msg={err} />
            {fit.data && <Card title={`Abrams-type fit at ${fit.data.age_days} days`}>
              <div className="mb-2 flex flex-wrap items-center gap-2"><Badge type="experimental" /><Badge type="theoretical" /><span className="text-xs text-slate-400">{fit.data.label}</span></div>
              <div className="h-64"><ResponsiveContainer><ComposedChart><CartesianGrid stroke={chart.grid} /><XAxis type="number" dataKey="wc" domain={[0.3, 0.8]} stroke={chart.axis} fontSize={11} name="w/c" /><YAxis type="number" dataKey="strength" stroke={chart.axis} fontSize={11} name="MPa" /><Tooltip {...chart.tooltip} /><Legend />
                <Line data={fit.data.curve} dataKey="strength" name="Fitted curve" stroke={chart.cyan} dot={false} /><Scatter data={fit.data.measured} dataKey="strength" name="Measured" fill={chart.amber} /></ComposedChart></ResponsiveContainer></div>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4"><Stat label="A" value={fit.data.A} /><Stat label="B" value={fit.data.B} /><Stat label="R squared" value={fit.data.r2} /><Stat label={`Estimate at w/c ${target}`} value={fit.data.estimate_MPa ?? '-'} unit="MPa" /></div></Card>}
            <Card title="Measurement log">{exp.length === 0 ? <Empty title="No measurements yet" hint="Add cube test results to build a strength-versus-w/c relationship for your own materials." /> : (
              <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>Mix</th><th>w/c</th><th>Age</th><th>Strength MPa</th><th>Notes</th><th></th></tr></thead><tbody>{exp.map((r) => <tr key={r.id}><td>{r.mix_name} <Badge type="experimental" /></td><td>{r.wc_ratio}</td><td>{r.age_days} d</td><td>{r.strength_mpa}</td><td className="text-slate-400">{r.notes}</td>
                <td><button aria-label="Delete" className="text-slate-500 hover:text-rose-400" onClick={() => api(`/concrete/experiments/${r.id}`, { method: 'DELETE' }).then(loadExp)}><Trash2 size={14} /></button></td></tr>)}</tbody></table></div>)}</Card>
          </div>
        </div>
      )}
    </div>
  )
}
