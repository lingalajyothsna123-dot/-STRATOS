import { useEffect, useMemo, useState } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Plus, Trash2 } from 'lucide-react'
import { api } from '../services/api'
import { Alert, Card, Disclaimer, ErrorBox, Field, Num, PageHeader, ReportButton, Sel, Spinner, Stat, chart, useAction } from '../components/ui'
import Viewer from '../three/Viewer'
import type { Part } from '../three/models'

type Load = { kind: 'point' | 'udl'; magnitude: number; position_m: number; end_m?: number }
const stressColor = (t: number) => { const c = Math.max(0, Math.min(1, t)); return `rgb(${Math.round(40 + 215 * c)},${Math.round(170 - 110 * c)},${Math.round(230 - 190 * c)})` }

function Diagram({ title, data, k, unit, color }: { title: string; data: any[]; k: string; unit: string; color: string }) {
  return (
    <Card title={`${title} (${unit})`}>
      <div className="h-48"><ResponsiveContainer><AreaChart data={data}><CartesianGrid stroke={chart.grid} /><XAxis dataKey="x_m" type="number" domain={[0, 'dataMax']} stroke={chart.axis} fontSize={11} tickFormatter={(v) => (+v).toFixed(1)} /><YAxis stroke={chart.axis} fontSize={11} width={52} tickFormatter={(v) => (+v).toPrecision(3)} />
        <Tooltip {...chart.tooltip} formatter={(v: number) => v.toPrecision(4)} labelFormatter={(v) => `x = ${(+v).toFixed(2)} m`} /><Area dataKey={k} stroke={color} fill={color} fillOpacity={0.2} dot={false} isAnimationActive={false} /></AreaChart></ResponsiveContainer></div>
    </Card>
  )
}

export default function Structural() {
  const [tab, setTab] = useState<'beam' | 'column'>('beam')
  const [mats, setMats] = useState<any[]>([])
  const [support, setSupport] = useState<'simply_supported' | 'cantilever'>('simply_supported')
  const [span, setSpan] = useState(6)
  const [loads, setLoads] = useState<Load[]>([{ kind: 'udl', magnitude: 10, position_m: 0 }])
  const [matId, setMatId] = useState('steel-e250'); const [customE, setCustomE] = useState(false); const [E, setE] = useState(200)
  const [shape, setShape] = useState<'rectangular' | 'circular' | 'i_section'>('rectangular')
  const [b, setB] = useState(200); const [h, setH] = useState(400); const [tw, setTw] = useState(10); const [tf, setTf] = useState(16)
  const [len, setLen] = useState(4); const [axial, setAxial] = useState(100); const [endc, setEndc] = useState('pinned_pinned')
  const [scale, setScale] = useState(1); const [project, setProject] = useState('')
  const beam = useAction<any>(); const col = useAction<any>()
  useEffect(() => { api('/materials').then((r) => setMats(r.materials.filter((m: any) => m.youngs_modulus_GPa && !String(m.id).startsWith('custom')))) }, [])

  const material = customE ? { youngs_modulus_GPa: E } : { material_id: matId }
  const section = { shape, b_mm: b, h_mm: shape === 'circular' ? 1 : h, ...(shape === 'i_section' ? { tw_mm: tw, tf_mm: tf } : {}) }
  const setLoad = (i: number, v: Partial<Load>) => setLoads(loads.map((l, j) => (j === i ? { ...l, ...v } : l)))

  const series = beam.data?.series
  const rows = useMemo(() => (series ? series.x_m.map((x: number, i: number) => ({ x_m: x, shear_kN: series.shear_kN[i], moment_kNm: series.moment_kNm[i], deflection_mm: series.deflection_mm[i], stress_MPa: series.stress_MPa[i] })) : []), [series])
  const parts: Part[] = useMemo(() => {
    if (!series) return []
    const n = series.x_m.length - 1, step = Math.max(1, Math.floor(n / 48)); const maxS = Math.max(...series.stress_MPa.map(Math.abs), 1e-9)
    const depth = (shape === 'circular' ? b : h) / 1000, width = b / 1000, maxD = Math.max(...series.deflection_mm.map(Math.abs), 1e-9)
    const vis = Math.min(span * 0.12, 1.5) / maxD * scale  // exaggeration so deflection is visible
    const out: Part[] = []
    for (let i = 0; i < n; i += step) {
      const x1 = series.x_m[i], x2 = series.x_m[Math.min(i + step, n)], xm = (x1 + x2) / 2
      out.push({ id: `s${i}`, name: `Segment at x = ${xm.toFixed(2)} m`, group: 'beam', shape: 'box', pos: [xm - span / 2, -series.deflection_mm[Math.min(i + Math.floor(step / 2), n)] * vis, 0],
        size: [(x2 - x1) * 1.01, Math.max(depth, 0.08) * 3, Math.max(width, 0.08) * 3], color: stressColor(Math.abs(series.stress_MPa[i]) / maxS),
        info: { material: beam.data.material, role: `Stress here: ${series.stress_MPa[i].toFixed(1)} MPa`, note: `Moment ${series.moment_kNm[i].toFixed(1)} kN m, deflection ${series.deflection_mm[i].toFixed(2)} mm` } })
    }
    return out
  }, [series, span, scale, shape, b, h])

  const runBeam = () => beam.run(() => api('/structural/beam', { body: { support, span_m: span, material, section, loads: loads.map((l) => ({ ...l, ...(l.kind === 'point' ? {} : { end_m: l.end_m && l.end_m > l.position_m ? l.end_m : span }) })) } }))
  const runCol = () => col.run(() => api('/structural/column', { body: { length_m: len, axial_load_kN: axial, end_condition: endc, material, section } }))
  const d = beam.data, c = col.data

  const sectionInputs = (
    <div className="grid grid-cols-2 gap-3">
      <div className="col-span-2"><Sel label="Cross-section" value={shape} onChange={setShape} options={[['rectangular', 'Rectangular'], ['circular', 'Circular'], ['i_section', 'I-section']]} /></div>
      <Num label={shape === 'circular' ? 'Diameter' : shape === 'i_section' ? 'Flange width b' : 'Width b'} unit="mm" value={b} onChange={setB} />
      {shape !== 'circular' && <Num label="Depth h" unit="mm" value={h} onChange={setH} />}
      {shape === 'i_section' && <><Num label="Web tw" unit="mm" value={tw} onChange={setTw} /><Num label="Flange tf" unit="mm" value={tf} onChange={setTf} /></>}
    </div>
  )
  const materialInputs = (
    <div className="space-y-3">
      {!customE ? <Sel label="Material" value={matId} onChange={setMatId} options={mats.map((m) => [m.id, `${m.name} (E = ${m.youngs_modulus_GPa} GPa)`])} /> : <Num label="Young's modulus E" unit="GPa" value={E} onChange={setE} tip="Slope of the elastic stress-strain curve. Steel is about 200 GPa; concrete 22-32 GPa." />}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-cyan-400" checked={customE} onChange={(e) => setCustomE(e.target.checked)} />Enter E manually</label>
    </div>
  )

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader title="Structural Engineering Lab" subtitle="Analyse beams and columns in SI units. Diagrams update from the numerical solution, which is checked against closed-form textbook cases in the test suite." />
      <div className="mb-4 flex gap-2">{(['beam', 'column'] as const).map((t) => <button key={t} onClick={() => setTab(t)} className={tab === t ? 'btn' : 'btn-ghost'}>{t === 'beam' ? 'Beam analysis' : 'Column buckling'}</button>)}</div>
      <div className="mb-4"><Disclaimer /></div>
      {tab === 'beam' ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4">
            <Card title="Beam and supports">
              <div className="space-y-3"><Sel label="Support condition" value={support} onChange={setSupport} options={[['simply_supported', 'Simply supported'], ['cantilever', 'Cantilever (fixed at x = 0)']]} tip="Simply supported: pinned at both ends. Cantilever: fixed at the left end, free at the right." />
                <Num label="Span L" unit="m" value={span} onChange={setSpan} /></div>
            </Card>
            <Card title="Loads" action={<button className="btn-ghost !py-1" onClick={() => setLoads([...loads, { kind: 'point', magnitude: 20, position_m: span / 2 }])} disabled={loads.length >= 10}><Plus size={14} />Add</button>}>
              <div className="space-y-4">{loads.map((l, i) => (
                <div key={i} className="space-y-2 rounded-lg border border-white/10 p-3">
                  <div className="flex gap-2"><div className="flex-1"><Sel label="Type" value={l.kind} onChange={(k) => setLoad(i, { kind: k as any, position_m: k === 'point' ? span / 2 : 0 })} options={[['point', 'Point load (kN)'], ['udl', 'Uniform load (kN/m)']]} /></div>
                    {loads.length > 1 && <button className="btn-ghost mt-6 !px-2" aria-label="Remove load" onClick={() => setLoads(loads.filter((_, j) => j !== i))}><Trash2 size={14} /></button>}</div>
                  <div className="grid grid-cols-2 gap-2"><Num label="Magnitude" unit={l.kind === 'point' ? 'kN' : 'kN/m'} value={l.magnitude} onChange={(v) => setLoad(i, { magnitude: v })} />
                    <Num label={l.kind === 'point' ? 'Position x' : 'Start x'} unit="m" value={l.position_m} onChange={(v) => setLoad(i, { position_m: v })} />
                    {l.kind === 'udl' && <Num label="End x" unit="m" value={l.end_m ?? span} onChange={(v) => setLoad(i, { end_m: v })} />}</div>
                </div>))}</div>
            </Card>
            <Card title="Material and section">{materialInputs}<div className="mt-3">{sectionInputs}</div></Card>
            <button className="btn w-full" onClick={runBeam} disabled={beam.loading}>Analyse beam</button>
          </div>
          <div className="space-y-4 lg:col-span-2">
            <ErrorBox msg={beam.error} />{beam.loading && <Spinner />}
            {!d && !beam.loading && !beam.error && <Card><p className="py-10 text-center text-sm text-slate-400">Set up the beam and press Analyse to see reactions, diagrams and the stressed 3D beam.</p></Card>}
            {d && <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Stat label="Max bending moment" value={d.max_moment_kNm} unit="kN m" tip="Largest bending moment along the span, M." /><Stat label="Max shear force" value={d.max_shear_kN} unit="kN" />
                <Stat label="Max deflection" value={d.max_deflection_mm} unit="mm" /><Stat label="Max bending stress" value={d.max_bending_stress_MPa} unit="MPa" tip="sigma = M c / I at the extreme fibre." />
                <Stat label="Stress / yield" value={`${(d.stress_ratio_to_yield * 100).toFixed(0)} %`} tone={d.stress_ratio_to_yield > 1 ? 'bad' : 'good'} />
                <Stat label="Span / deflection" value={d.span_to_deflection_ratio ? `L/${Math.round(d.span_to_deflection_ratio)}` : '-'} tone={d.serviceability_L_over_250_ok ? 'good' : 'bad'} tip="Common serviceability limit is about L/250 to L/360." />
                {'reaction_left_kN' in d ? <><Stat label="Reaction left" value={d.reaction_left_kN} unit="kN" /><Stat label="Reaction right" value={d.reaction_right_kN} unit="kN" /></> : <><Stat label="Fixed reaction" value={d.reaction_fixed_kN} unit="kN" /><Stat label="Fixed-end moment" value={d.fixed_end_moment_kNm} unit="kN m" /></>}
              </div>
              {d.stress_ratio_to_yield > 1 && <Alert kind="warn">Peak bending stress exceeds the material strength used for this check. In a real design this section would be inadequate.</Alert>}
              <Card title="Beam in 3D (colour = bending stress)" action={<ReportButton runId={d.run_id} project={project} />}>
                <Viewer parts={parts} height={240} camera={[span * 0.6, span * 0.35, span * 0.9]} />
                <div className="mt-3 grid gap-3 sm:grid-cols-2"><Field label="Deflection exaggeration" tip="Deflection is tiny for real beams, so it is scaled up for visibility only. Numbers in the results are true values."><input type="range" min={0.2} max={3} step={0.1} value={scale} onChange={(e) => setScale(+e.target.value)} className="w-full accent-cyan-400" /></Field>
                  <Field label="Report project name"><input className="input" value={project} onChange={(e) => setProject(e.target.value)} placeholder="Optional" /></Field></div>
              </Card>
              <div className="grid gap-4 md:grid-cols-2"><Diagram title="Shear force diagram" data={rows} k="shear_kN" unit="kN" color={chart.cyan} /><Diagram title="Bending moment diagram" data={rows} k="moment_kNm" unit="kN m" color={chart.blue} />
                <Diagram title="Deflection (downward +)" data={rows} k="deflection_mm" unit="mm" color={chart.violet} /><Diagram title="Bending stress at extreme fibre" data={rows} k="stress_MPa" unit="MPa" color={chart.rose} /></div>
            </>}
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4">
            <Card title="Column"><div className="space-y-3"><Num label="Length L" unit="m" value={len} onChange={setLen} /><Num label="Axial load P" unit="kN" value={axial} onChange={setAxial} />
              <Sel label="End conditions" value={endc} onChange={setEndc} options={[['pinned_pinned', 'Pinned - pinned (K = 1.0)'], ['fixed_fixed', 'Fixed - fixed (K = 0.5)'], ['fixed_pinned', 'Fixed - pinned (K = 0.7)'], ['fixed_free', 'Fixed - free (K = 2.0)']]} tip="Sets the effective-length factor K in Euler's formula." /></div></Card>
            <Card title="Material and section">{materialInputs}<div className="mt-3">{sectionInputs}</div></Card>
            <button className="btn w-full" onClick={runCol} disabled={col.loading}>Check column</button>
          </div>
          <div className="space-y-4 lg:col-span-2"><ErrorBox msg={col.error} />{col.loading && <Spinner />}
            {c && <><div className="grid grid-cols-2 gap-3 sm:grid-cols-3"><Stat label="Euler critical load Pcr" value={c.critical_load_kN} unit="kN" tip="Elastic buckling load, pi^2 E I / (K L)^2." /><Stat label="Applied load / Pcr" value={c.load_ratio_P_over_Pcr} tone={c.load_ratio_P_over_Pcr < 1 ? 'good' : 'bad'} />
              <Stat label="Slenderness KL/r" value={c.slenderness_ratio} /><Stat label="Axial stress" value={c.axial_stress_MPa} unit="MPa" /><Stat label="Effective length" value={c.effective_length_m} unit="m" /><Stat label="Radius of gyration" value={c.radius_of_gyration_mm} unit="mm" /></div>
              <Alert kind={c.euler_valid ? 'info' : 'warn'}>{c.euler_valid ? 'The column is slender enough for Euler buckling to govern.' : 'This column is stocky: Euler buckling overestimates its capacity. Material yielding or inelastic buckling governs.'} {c.note}</Alert>
              <ReportButton runId={c.run_id} /></>}
            {!c && !col.loading && !col.error && <Card><p className="py-10 text-center text-sm text-slate-400">Enter the column data and press Check column.</p></Card>}
          </div>
        </div>
      )}
    </div>
  )
}
