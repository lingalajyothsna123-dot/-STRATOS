import { useEffect, useMemo, useState } from 'react'
import { Card, Field, Num, PageHeader, Sel } from '../components/ui'
import Viewer from '../three/Viewer'
import { GROUP_LABEL, ModelKind, bridgeModel, buildingModel, cableStayedModel, roadModel } from '../three/models'

export default function Studio() {
  const [kind, setKind] = useState<ModelKind>('building')
  const [floors, setFloors] = useState(4); const [bx, setBx] = useState(3); const [bz, setBz] = useState(2)
  const [spans, setSpans] = useState(3)
  const [lay, setLay] = useState({ wearing: 40, binder: 60, base: 200, subbase: 230, subgrade: 300 })
  const [selected, setSelected] = useState<string | null>(null)
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const [explode, setExplode] = useState(0)

  const parts = useMemo(() => {
    if (kind === 'building') return buildingModel(floors, bx, bz)
    if (kind === 'bridge') return bridgeModel(spans)
    if (kind === 'cable') return cableStayedModel()
    return roadModel(lay)
  }, [kind, floors, bx, bz, spans, lay])
  useEffect(() => { setSelected(null); setHidden(new Set()) }, [kind])
  const groups = useMemo(() => [...new Set(parts.map((p) => p.group))], [parts])
  const sel = parts.find((p) => p.id === selected)
  const toggle = (g: string) => setHidden((h) => { const n = new Set(h); n.has(g) ? n.delete(g) : n.add(g); return n })
  const cam: [number, number, number] = kind === 'building' ? [30, 20, 30] : kind === 'road' ? [14, 8, 16] : [40, 22, 40]

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader title="3D Infrastructure Studio" subtitle="Rotate, zoom and click any component to read what it does. Hide element groups or explode the structure to see how parts connect." />
      <div className="grid gap-6 lg:grid-cols-4">
        <div className="space-y-4 lg:col-span-1">
          <Card title="Model">
            <div className="space-y-3">
              <Sel label="Structure" value={kind} onChange={setKind} options={[['building', 'RC frame building'], ['bridge', 'Girder bridge'], ['cable', 'Cable-stayed bridge'], ['road', 'Road cross-section']]} />
              {kind === 'building' && <><Num label="Storeys" value={floors} onChange={(n) => setFloors(Math.min(8, Math.max(1, Math.round(n))))} step="1" /><Num label="Bays in X" value={bx} onChange={(n) => setBx(Math.min(5, Math.max(1, Math.round(n))))} step="1" /><Num label="Bays in Z" value={bz} onChange={(n) => setBz(Math.min(4, Math.max(1, Math.round(n))))} step="1" /></>}
              {kind === 'bridge' && <Num label="Number of spans" value={spans} onChange={(n) => setSpans(Math.min(6, Math.max(1, Math.round(n))))} step="1" />}
              {kind === 'road' && (Object.keys(lay) as (keyof typeof lay)[]).map((k) => <Num key={k} label={`${k[0].toUpperCase() + k.slice(1)} thickness`} unit="mm" value={lay[k]} step="10" onChange={(n) => setLay({ ...lay, [k]: Math.min(600, Math.max(20, n)) })} />)}
            </div>
          </Card>
          <Card title="View">
            <Field label="Exploded view" tip="Moves each component outward from the model centre so hidden connections become visible."><input type="range" min={0} max={1} step={0.05} value={explode} onChange={(e) => setExplode(+e.target.value)} className="w-full accent-cyan-400" /></Field>
            <div className="mt-3 space-y-1">
              {groups.map((g) => (
                <label key={g} className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" className="accent-cyan-400" checked={!hidden.has(g)} onChange={() => toggle(g)} />{GROUP_LABEL[g] || g}<span className="ml-auto text-xs text-slate-500">{parts.filter((p) => p.group === g).length}</span></label>
              ))}
            </div>
          </Card>
        </div>
        <div className="space-y-4 lg:col-span-3">
          <Viewer parts={parts} selected={selected} onSelect={setSelected} hidden={hidden} explode={explode} height={520} camera={cam} />
          <Card title={sel ? sel.name : 'Component information'}>
            {sel ? (
              <dl className="grid gap-3 text-sm sm:grid-cols-3">
                <div><dt className="text-slate-400">Type</dt><dd>{GROUP_LABEL[sel.group] || sel.group}</dd></div>
                <div><dt className="text-slate-400">Material</dt><dd>{sel.info.material}</dd></div>
                <div><dt className="text-slate-400">Structural role</dt><dd>{sel.info.role}</dd></div>
                {sel.info.note && <div className="sm:col-span-3 text-slate-400">{sel.info.note}</div>}
                {sel.shape === 'box' && <div className="sm:col-span-3 text-xs text-slate-500">Model size: {sel.size.map((s) => s.toFixed(2)).join(' x ')} m (scene units are metres; geometry is schematic).</div>}
              </dl>
            ) : <p className="text-sm text-slate-400">Click a component in the 3D view to see its material and structural role. Click empty space to clear the selection.</p>}
          </Card>
        </div>
      </div>
    </div>
  )
}
