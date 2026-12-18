import { useEffect, useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Plus, Search, Trash2 } from 'lucide-react'
import { api } from '../services/api'
import { Alert, Badge, Card, Empty, ErrorBox, Field, Num, PageHeader, Sel, Spinner, chart, fmt, useAction } from '../components/ui'

const CATS = [['all', 'All categories'], ['concrete', 'Concrete'], ['steel', 'Steel'], ['bricks', 'Bricks'], ['timber', 'Timber'], ['recycled', 'Recycled']] as [string, string][]
const PROPS: [string, string, string][] = [['density_kg_m3', 'Density', 'kg/m3'], ['compressive_MPa', 'Compressive / yield strength', 'MPa'], ['tensile_MPa', 'Tensile strength', 'MPa'],
  ['youngs_modulus_GPa', "Young's modulus", 'GPa'], ['embodied_carbon_kgCO2e_per_kg', 'Embodied carbon (indicative)', 'kgCO2e/kg']]

export default function Materials() {
  const [mats, setMats] = useState<any[] | null>(null); const [note, setNote] = useState(''); const [err, setErr] = useState('')
  const [q, setQ] = useState(''); const [cat, setCat] = useState('all'); const [type, setType] = useState('all')
  const [picked, setPicked] = useState<string[]>([]); const [prop, setProp] = useState('compressive_MPa')
  const [form, setForm] = useState({ name: '', category: 'concrete', data_type: 'user_input', density: 0, compressive: 0, tensile: 0, youngs: 0, unit_cost: 0, cost_unit: '', notes: '' })
  const save = useAction<any>()
  const [cost, setCost] = useState<{ name: string; quantity: number; unit_cost: number; unit: string }[]>([{ name: '', quantity: 1, unit_cost: 0, unit: '' }])
  const costRes = useAction<any>()

  const load = () => api('/materials').then((r) => { setMats(r.materials); setNote(r.note) }).catch((e) => setErr(e.message))
  useEffect(() => { load() }, [])
  const shown = useMemo(() => (mats || []).filter((m) => (cat === 'all' || m.category === cat) && (type === 'all' || m.data_type === type) && (m.name + m.description).toLowerCase().includes(q.toLowerCase())), [mats, q, cat, type])
  const chosen = (mats || []).filter((m) => picked.includes(m.id))
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < 5 ? [...p, id] : p))
  const addMat = async () => {
    const body: any = { ...form }; ['density', 'compressive', 'tensile', 'youngs', 'unit_cost'].forEach((k) => { if (!body[k]) delete body[k] })
    await save.run(() => api('/materials/custom', { body })); if (!save.error) { load() }
  }
  const delMat = (id: string) => api(`/materials/custom/${id.replace('custom-', '')}`, { method: 'DELETE' }).then(load)
  const [, label, unit] = PROPS.find((p) => p[0] === prop)!
  const data = chosen.map((m) => ({ name: m.name, value: m[prop] })).filter((d) => d.value !== null && d.value !== undefined)

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader title="Construction Material Research" subtitle="A reference library of typical construction materials. Each record is labelled as reference data, your own input or an experimental measurement." />
      <ErrorBox msg={err} />
      {note && <Alert kind="info">{note}</Alert>}
      <Card title="Material library">
        <div className="mb-3 grid gap-3 sm:grid-cols-3">
          <Field label="Search"><div className="relative"><Search size={14} className="absolute left-3 top-3 text-slate-500" /><input className="input pl-8" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. steel, brick, M25" /></div></Field>
          <Sel label="Category" value={cat} onChange={setCat} options={CATS} />
          <Sel label="Data type" value={type} onChange={setType} options={[['all', 'All'], ['reference', 'Reference'], ['user_input', 'User input'], ['experimental', 'Experimental']]} />
        </div>
        {!mats ? <Spinner /> : shown.length === 0 ? <Empty title="No materials match" hint="Clear the search or change the filters." /> : (
          <div className="overflow-x-auto"><table className="tbl min-w-[860px]"><thead><tr><th></th><th>Material</th><th>Type</th><th>Density kg/m3</th><th>Comp./yield MPa</th><th>Tensile MPa</th><th>E GPa</th><th>kgCO2e/kg</th><th></th></tr></thead><tbody>
            {shown.map((m) => (
              <tr key={m.id}><td><input type="checkbox" aria-label={`Compare ${m.name}`} className="accent-cyan-400" checked={picked.includes(m.id)} onChange={() => toggle(m.id)} /></td>
                <td><div className="font-medium text-white">{m.name}</div><div className="max-w-xs text-xs text-slate-500">{m.source}</div></td><td><Badge type={m.data_type} /></td>
                <td>{fmt(m.density_kg_m3)}</td><td>{fmt(m.compressive_MPa)}</td><td>{fmt(m.tensile_MPa)}</td><td>{fmt(m.youngs_modulus_GPa)}</td><td>{fmt(m.embodied_carbon_kgCO2e_per_kg)}</td>
                <td>{String(m.id).startsWith('custom') && <button className="text-slate-500 hover:text-rose-400" aria-label="Delete" onClick={() => delMat(m.id)}><Trash2 size={14} /></button>}</td></tr>
            ))}</tbody></table></div>
        )}
        <p className="mt-2 text-xs text-slate-500">Tick up to 5 materials to compare them below. A dash means no value is asserted for that property.</p>
      </Card>
      <Card title="Side-by-side comparison">
        {chosen.length < 2 ? <Empty title="Select two or more materials" hint="Use the checkboxes in the table above." /> : (<>
          <div className="mb-3 max-w-xs"><Sel label="Property" value={prop} onChange={setProp} options={PROPS.map(([k, l]) => [k, l] as [string, string])} /></div>
          {data.length === 0 ? <Alert kind="warn">None of the selected materials has a value for this property.</Alert> : (
            <div className="h-64"><ResponsiveContainer><BarChart data={data}><CartesianGrid stroke={chart.grid} vertical={false} /><XAxis dataKey="name" stroke={chart.axis} fontSize={11} interval={0} /><YAxis stroke={chart.axis} fontSize={11} /><Tooltip {...chart.tooltip} /><Legend />
              <Bar dataKey="value" name={`${label} (${unit})`} fill={chart.cyan} radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>)}
          <div className="mt-3 overflow-x-auto"><table className="tbl"><thead><tr><th>Property</th>{chosen.map((m) => <th key={m.id}>{m.name}</th>)}</tr></thead><tbody>
            {PROPS.map(([k, l, u]) => <tr key={k}><td className="text-slate-400">{l} ({u})</td>{chosen.map((m) => <td key={m.id}>{fmt(m[k])}</td>)}</tr>)}</tbody></table></div>
        </>)}
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Add your own material">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2"><Field label="Name"><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field></div>
            <Sel label="Category" value={form.category} onChange={(v) => setForm({ ...form, category: v })} options={[['concrete', 'Concrete'], ['steel', 'Steel'], ['bricks', 'Bricks'], ['timber', 'Timber'], ['recycled', 'Recycled'], ['other', 'Other']]} />
            <Sel label="Value source" value={form.data_type} onChange={(v) => setForm({ ...form, data_type: v })} options={[['user_input', 'My assumption / datasheet'], ['experimental', 'My lab measurement']]} tip="Only choose experimental if you actually measured the value. STRATOS never generates experimental data." />
            <Num label="Density" unit="kg/m3" value={form.density} onChange={(v) => setForm({ ...form, density: v })} /><Num label="Compressive" unit="MPa" value={form.compressive} onChange={(v) => setForm({ ...form, compressive: v })} />
            <Num label="Tensile" unit="MPa" value={form.tensile} onChange={(v) => setForm({ ...form, tensile: v })} /><Num label="Young's modulus" unit="GPa" value={form.youngs} onChange={(v) => setForm({ ...form, youngs: v })} />
            <Num label="Unit cost (optional)" value={form.unit_cost} onChange={(v) => setForm({ ...form, unit_cost: v })} /><Field label="Cost unit"><input className="input" placeholder="INR/m3" value={form.cost_unit} onChange={(e) => setForm({ ...form, cost_unit: e.target.value })} /></Field>
          </div>
          <div className="mt-3 space-y-2"><ErrorBox msg={save.error} /><button className="btn" onClick={addMat} disabled={!form.name || save.loading}><Plus size={14} />Save material</button></div>
        </Card>
        <Card title="Cost estimate (your prices)">
          <p className="mb-3 text-xs text-slate-400">STRATOS holds no price data. Enter current local rates from your supplier or schedule of rates.</p>
          <div className="space-y-2">{cost.map((c, i) => (
            <div key={i} className="grid grid-cols-[1fr_5rem_5rem_4rem_auto] items-end gap-2">
              <Field label={i === 0 ? 'Item' : ''}><input className="input" value={c.name} onChange={(e) => setCost(cost.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} /></Field>
              <Num label={i === 0 ? 'Qty' : ''} value={c.quantity} onChange={(v) => setCost(cost.map((x, j) => j === i ? { ...x, quantity: v } : x))} />
              <Num label={i === 0 ? 'Rate' : ''} value={c.unit_cost} onChange={(v) => setCost(cost.map((x, j) => j === i ? { ...x, unit_cost: v } : x))} />
              <Field label={i === 0 ? 'Unit' : ''}><input className="input" value={c.unit} onChange={(e) => setCost(cost.map((x, j) => j === i ? { ...x, unit: e.target.value } : x))} /></Field>
              <button className="btn-ghost !px-2" aria-label="Remove row" onClick={() => setCost(cost.filter((_, j) => j !== i))} disabled={cost.length === 1}><Trash2 size={14} /></button></div>))}</div>
          <div className="mt-3 flex gap-2"><button className="btn-ghost" onClick={() => setCost([...cost, { name: '', quantity: 1, unit_cost: 0, unit: '' }])}><Plus size={14} />Row</button>
            <button className="btn" onClick={() => costRes.run(() => api('/materials/cost', { body: cost.map((c) => ({ ...c, name: c.name || 'Item' })) }))}>Calculate</button></div>
          <div className="mt-3"><ErrorBox msg={costRes.error} />{costRes.data && <div className="text-lg font-semibold text-white">Total: {fmt(costRes.data.grand_total, 2)}</div>}</div>
        </Card>
      </div>
    </div>
  )
}
