import { useEffect, useRef, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '../services/api'
import { Alert, Badge, Card, Disclaimer, ErrorBox, Field, Num, PageHeader, ReportButton, Spinner, Stat, chart, fmt, useAction } from '../components/ui'

function ModelInfo({ m }: { m: any }) {
  return <Alert kind={m?.synthetic || String(m?.data_source).startsWith('SYNTHETIC') ? 'warn' : 'info'}><b>Training data:</b> {m.data_source}.{' '}
    {m.accuracy_vs_rule_labels !== undefined && <>Agreement with rule labels on held-out samples: {(m.accuracy_vs_rule_labels * 100).toFixed(1)} %. {m.meaning}</>}
    {m.r2 !== undefined && <>Held-out R2 = {m.r2.toFixed(3)}, MAE = {m.mae_MPa.toFixed(2)} MPa (n = {m.n_samples}).</>}
    {m.accuracy !== undefined && <>Held-out accuracy = {(m.accuracy * 100).toFixed(1)} % on {m.n_images} images.</>}</Alert>
}

export default function AI() {
  const [soil, setSoil] = useState({ fines_pct: 60, gravel_pct: 5, liquid_limit: 45, plasticity_index: 22, cu: 1, cc: 1 }); const sr = useAction<any>()
  const [mix, setMix] = useState({ cement: 350, slag: 0, fly_ash: 0, water: 180, superplasticizer: 0, coarse_agg: 950, fine_agg: 750, age: 28 }); const mr = useAction<any>()
  const [status, setStatus] = useState<any>(null); const [folder, setFolder] = useState(''); const train = useAction<any>(); const cls = useAction<any>()
  const [preview, setPreview] = useState(''); const file = useRef<HTMLInputElement>(null)
  const loadStatus = () => api('/ai/road/status').then(setStatus).catch(() => setStatus(null))
  useEffect(() => { loadStatus() }, [])
  const classify = () => {
    const f = file.current?.files?.[0]; if (!f) return
    const fd = new FormData(); fd.append('file', f); cls.run(() => api('/ai/road/classify', { form: fd }))
  }
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader title="AI Research Lab" subtitle="Machine-learning models built with scikit-learn. Every result states exactly what data the model was trained on, so you can judge how far to trust it." />
      <Disclaimer />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Soil classification (USCS)"><div className="grid grid-cols-2 gap-3">
          <Num label="Fines" unit="%" value={soil.fines_pct} onChange={(v) => setSoil({ ...soil, fines_pct: v })} /><Num label="Gravel" unit="%" value={soil.gravel_pct} onChange={(v) => setSoil({ ...soil, gravel_pct: v })} />
          <Num label="Liquid limit" unit="%" value={soil.liquid_limit} onChange={(v) => setSoil({ ...soil, liquid_limit: v })} /><Num label="Plasticity index" unit="%" value={soil.plasticity_index} onChange={(v) => setSoil({ ...soil, plasticity_index: v })} />
          <Num label="Cu" value={soil.cu} onChange={(v) => setSoil({ ...soil, cu: v })} /><Num label="Cc" value={soil.cc} onChange={(v) => setSoil({ ...soil, cc: v })} /></div>
          <button className="btn mt-4" onClick={() => sr.run(() => api('/ai/soil', { body: soil }))} disabled={sr.loading}>Predict class</button>
          <div className="mt-3 space-y-3"><ErrorBox msg={sr.error} />{sr.loading && <Spinner label="Training model on first use..." />}
            {sr.data && <><div className="flex items-center gap-3"><Stat label="Predicted group" value={sr.data.prediction} /><ReportButton runId={sr.data.run_id} /></div>
              <div className="h-32"><ResponsiveContainer><BarChart data={sr.data.top3} layout="vertical"><CartesianGrid stroke={chart.grid} horizontal={false} /><XAxis type="number" domain={[0, 1]} stroke={chart.axis} fontSize={11} /><YAxis type="category" dataKey="symbol" stroke={chart.axis} fontSize={11} width={40} /><Tooltip {...chart.tooltip} formatter={(v: number) => `${(v * 100).toFixed(1)} %`} /><Bar dataKey="probability" fill={chart.cyan} /></BarChart></ResponsiveContainer></div><ModelInfo m={sr.data.model} /></>}</div></Card>
        <Card title="Concrete strength prediction"><div className="grid grid-cols-2 gap-3">
          {([['cement', 'Cement'], ['slag', 'Slag'], ['fly_ash', 'Fly ash'], ['water', 'Water'], ['superplasticizer', 'Superplasticizer'], ['coarse_agg', 'Coarse agg.'], ['fine_agg', 'Fine agg.']] as const).map(([k, l]) => <Num key={k} label={l} unit="kg/m3" value={(mix as any)[k]} onChange={(v) => setMix({ ...mix, [k]: v })} />)}
          <Num label="Age" unit="days" step="1" value={mix.age} onChange={(v) => setMix({ ...mix, age: Math.round(v) })} /></div>
          <button className="btn mt-4" onClick={() => mr.run(() => api('/ai/strength', { body: mix }))} disabled={mr.loading}>Predict strength</button>
          <div className="mt-3 space-y-3"><ErrorBox msg={mr.error} />{mr.loading && <Spinner label="Training model on first use..." />}
            {mr.data && <><div className="flex items-center gap-3"><Stat label="Predicted compressive strength" value={mr.data.predicted_strength_MPa} unit="MPa" /><Badge type="theoretical" /><ReportButton runId={mr.data.run_id} /></div>
              {mr.data.extrapolation_warnings.map((w: string) => <Alert key={w} kind="warn">{w}</Alert>)}<ModelInfo m={mr.data.model} /></>}</div></Card>
      </div>
      <Card title="Road condition image classification">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3"><p className="text-sm text-slate-300">Train a classifier on a labelled road-image dataset stored on this computer, then classify new photos. STRATOS ships no pretrained road model and no images.</p>
            <Alert kind="info">Suggested public datasets: RDD2022 (Road Damage Dataset, Arya et al.) and SDNET2018 (Dorafshan et al., concrete crack images). Download one, then sort images into one sub-folder per class, for example <code>good</code> and <code>cracked</code>.</Alert>
            <Field label="Dataset folder path" tip="Example: C:\datasets\road_images (contains one sub-folder per class)."><input className="input" value={folder} onChange={(e) => setFolder(e.target.value)} placeholder="C:\datasets\road_images" /></Field>
            <button className="btn" disabled={!folder || train.loading} onClick={async () => { await train.run(() => api('/ai/road/train', { body: { folder } })); loadStatus() }}>Train model</button>
            <ErrorBox msg={train.error} />{train.loading && <Spinner label="Extracting features and training..." />}
            {status?.trained && <ModelInfo m={status.model} />}{status && !status.trained && <p className="text-sm text-slate-400">No road model trained yet.</p>}</div>
          <div className="space-y-3"><Field label="Classify a road image"><input ref={file} type="file" accept="image/*" className="input" onChange={(e) => { const f = e.target.files?.[0]; setPreview(f ? URL.createObjectURL(f) : '') }} /></Field>
            {preview && <img src={preview} alt="Selected road" className="max-h-48 rounded-lg border border-white/10" />}
            <button className="btn" onClick={classify} disabled={!preview || cls.loading || !status?.trained}>Classify image</button>{!status?.trained && <p className="text-xs text-slate-500">Train a model first.</p>}
            <ErrorBox msg={cls.error} />{cls.data && <div className="space-y-2"><Stat label="Predicted condition" value={cls.data.prediction} />{Object.entries(cls.data.probabilities).map(([k, v]) => <div key={k} className="flex justify-between text-sm"><span>{k}</span><span>{fmt((v as number) * 100, 1)} %</span></div>)}</div>}</div>
        </div>
      </Card>
    </div>
  )
}
