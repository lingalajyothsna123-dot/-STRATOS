import { useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Plus, Trash2 } from 'lucide-react'
import { api } from '../services/api'
import { Alert, Card, Disclaimer, ErrorBox, Field, Num, PageHeader, ReportButton, Sel, Spinner, Stat, chart, useAction } from '../components/ui'

type Item = { name: string; quantity_kg: number; factor_kgCO2e_per_kg: number; recycled_pct: number }

function Items({ title, items, setItems, lib }: { title: string; items: Item[]; setItems: (i: Item[]) => void; lib: any[] }) {
  const set = (i: number, v: Partial<Item>) => setItems(items.map((x, j) => (j === i ? { ...x, ...v } : x)))
  return (
    <Card title={title} action={<div className="flex items-center gap-2"><select className="input !w-44 !py-1" aria-label="Add from library" value="" onChange={(e) => { const m = lib.find((x) => x.id === e.target.value); if (m) setItems([...items, { name: m.name, quantity_kg: 1000, factor_kgCO2e_per_kg: m.embodied_carbon_kgCO2e_per_kg, recycled_pct: m.recycled_content_pct ?? 0 }]) }}>
      <option value="">Add from library...</option>{lib.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
      <button className="btn-ghost !py-1" onClick={() => setItems([...items, { name: 'Material', quantity_kg: 1000, factor_kgCO2e_per_kg: 0.1, recycled_pct: 0 }])}><Plus size={14} /></button></div>}>
      <div className="space-y-3">{items.map((it, i) => (
        <div key={i} className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[1.4fr_1fr_1fr_1fr_auto]"><Field label={i === 0 ? 'Material' : ''}><input className="input" value={it.name} onChange={(e) => set(i, { name: e.target.value })} /></Field>
          <Num label={i === 0 ? 'Mass' : ''} unit="kg" value={it.quantity_kg} onChange={(v) => set(i, { quantity_kg: v })} /><Num label={i === 0 ? 'Factor' : ''} unit="kgCO2e/kg" value={it.factor_kgCO2e_per_kg} onChange={(v) => set(i, { factor_kgCO2e_per_kg: v })} tip="Emission factor. Defaults from the library are indicative; replace with an EPD value for your product." />
          <Num label={i === 0 ? 'Recycled' : ''} unit="%" value={it.recycled_pct} onChange={(v) => set(i, { recycled_pct: v })} /><button className="btn-ghost !px-2" aria-label="Remove" disabled={items.length === 1 && title.startsWith('Base')} onClick={() => setItems(items.filter((_, j) => j !== i))}><Trash2 size={14} /></button></div>))}
        {items.length === 0 && <p className="text-sm text-slate-500">Optional. Add materials to compare against the base case.</p>}</div>
    </Card>
  )
}

export default function Environment() {
  const [lib, setLib] = useState<any[]>([])
  const [base, setBase] = useState<Item[]>([{ name: 'Concrete M25', quantity_kg: 24000, factor_kgCO2e_per_kg: 0.12, recycled_pct: 0 }, { name: 'Reinforcement steel Fe500', quantity_kg: 1500, factor_kgCO2e_per_kg: 1.4, recycled_pct: 0 }])
  const [alt, setAlt] = useState<Item[]>([]); const run = useAction<any>()
  useEffect(() => { api('/materials').then((r) => setLib(r.materials.filter((m: any) => m.embodied_carbon_kgCO2e_per_kg != null))) }, [])
  const d = run.data
  const chartData = d ? d.items.map((i: any) => ({ name: i.name, emissions: i.emissions_kgCO2e })) : []
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader title="Environmental and Sustainable Engineering" subtitle="Estimate cradle-to-gate embodied carbon from material quantities, and compare a base design with a lower-carbon alternative." />
      <Alert kind="warn">Library emission factors are indicative order-of-magnitude values, not verified product data. Replace them with factors from an Environmental Product Declaration or the ICE database before relying on any figure.</Alert>
      <Disclaimer />
      <Items title="Base design" items={base} setItems={setBase} lib={lib} />
      <Items title="Alternative design (optional)" items={alt} setItems={setAlt} lib={lib} />
      <div className="flex items-center gap-3"><button className="btn" disabled={run.loading || base.length === 0} onClick={() => run.run(() => api('/environment/carbon', { body: { items: base, ...(alt.length ? { alternative: alt } : {}) } }))}>Calculate embodied carbon</button>{d && <ReportButton runId={d.run_id} />}</div>
      <ErrorBox msg={run.error} />{run.loading && <Spinner />}
      {d && <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4"><div className="grid grid-cols-2 gap-3"><Stat label="Total embodied carbon" value={d.total_kgCO2e} unit="kgCO2e" /><Stat label="Intensity" value={d.intensity_kgCO2e_per_kg} unit="kgCO2e/kg" /><Stat label="Recycled content" value={d.recycled_content_pct} unit="% by mass" />
          {d.comparison && <Stat label="Saving vs alternative" value={`${d.comparison.saving_pct.toFixed(1)} %`} tone={d.comparison.saving_kgCO2e >= 0 ? 'good' : 'bad'} />}</div>
          <Alert kind="info">Boundary: {d.boundary}</Alert></div>
        <Card title="Emissions by material"><div className="h-60"><ResponsiveContainer><BarChart data={chartData}><CartesianGrid stroke={chart.grid} vertical={false} /><XAxis dataKey="name" stroke={chart.axis} fontSize={11} interval={0} /><YAxis stroke={chart.axis} fontSize={11} width={52} /><Tooltip {...chart.tooltip} /><Bar dataKey="emissions" name="kgCO2e" fill={chart.green} radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div></Card>
        {d.comparison && <Card title="Base vs alternative" className="lg:col-span-2"><div className="h-52"><ResponsiveContainer><BarChart data={[{ name: 'Total', base: d.comparison.base_kgCO2e, alternative: d.comparison.alternative_kgCO2e }]}><CartesianGrid stroke={chart.grid} vertical={false} /><XAxis dataKey="name" stroke={chart.axis} /><YAxis stroke={chart.axis} fontSize={11} width={52} /><Tooltip {...chart.tooltip} /><Legend /><Bar dataKey="base" name="Base (kgCO2e)" fill={chart.blue} /><Bar dataKey="alternative" name="Alternative (kgCO2e)" fill={chart.green} /></BarChart></ResponsiveContainer></div></Card>}
      </div>}
    </div>
  )
}
