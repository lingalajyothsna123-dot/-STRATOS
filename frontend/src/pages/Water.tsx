import { useState } from 'react'
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '../services/api'
import { Card, Disclaimer, ErrorBox, Num, PageHeader, ReportButton, Sel, Spinner, Stat, chart, useAction } from '../components/ui'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export default function Water() {
  const [tab, setTab] = useState<'harvest' | 'runoff' | 'flow'>('harvest')
  const [h, setH] = useState({ roof_area_m2: 100, annual_rain_mm: 900, runoff_coeff: 0.85, first_flush_mm: 2, efficiency: 0.9, daily_demand_l: 200, tank_l: 5000 })
  const [monthly, setMonthly] = useState<number[]>(Array(12).fill(0)); const [useMonthly, setUseMonthly] = useState(false)
  const hv = useAction<any>()
  const [ra, setRa] = useState({ c: 0.6, intensity_mm_hr: 80, area_ha: 5 }); const rt = useAction<any>()
  const [mn, setMn] = useState({ shape: 'pipe' as 'pipe' | 'trapezoid', n: 0.013, slope: 0.005, diameter_m: 0.6, bottom_width_m: 1, depth_m: 0.5, side_slope_z: 1.5 }); const mg = useAction<any>()
  const d = hv.data
  const runHarvest = () => {
    const total = monthly.reduce((a, b) => a + b, 0)
    return hv.run(() => api('/water/harvest', { body: { ...h, annual_rain_mm: useMonthly ? total : h.annual_rain_mm, ...(useMonthly ? { monthly_rain_mm: monthly } : {}) } }))
  }
  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader title="Water Resources Engineering" subtitle="Estimate rainwater yield and tank performance, peak runoff by the rational method, and channel or pipe capacity with Manning's equation." />
      <div className="mb-4 flex flex-wrap gap-2">{([['harvest', 'Rainwater harvesting'], ['runoff', 'Runoff (rational method)'], ['flow', 'Pipe and channel flow']] as const).map(([k, l]) => <button key={k} className={tab === k ? 'btn' : 'btn-ghost'} onClick={() => setTab(k)}>{l}</button>)}</div>
      <div className="mb-4"><Disclaimer /></div>
      {tab === 'harvest' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card title="Roof and rainfall"><div className="space-y-3">
            <Num label="Roof catchment area" unit="m2" value={h.roof_area_m2} onChange={(v) => setH({ ...h, roof_area_m2: v })} />
            <Num label="Runoff coefficient" value={h.runoff_coeff} onChange={(v) => setH({ ...h, runoff_coeff: v })} tip="Fraction of rain that leaves the roof as usable runoff. Metal or tile roofs are often 0.8-0.95." />
            <Num label="First-flush diversion" unit="mm" value={h.first_flush_mm} onChange={(v) => setH({ ...h, first_flush_mm: v })} tip="Initial rain discarded to wash the roof." /><Num label="Collection efficiency" value={h.efficiency} onChange={(v) => setH({ ...h, efficiency: v })} />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-cyan-400" checked={useMonthly} onChange={(e) => setUseMonthly(e.target.checked)} />Use monthly rainfall and a storage tank</label>
            {!useMonthly ? <Num label="Annual rainfall" unit="mm" value={h.annual_rain_mm} onChange={(v) => setH({ ...h, annual_rain_mm: v })} /> : (<>
              <div className="grid grid-cols-3 gap-2">{MONTHS.map((m, i) => <Num key={m} label={m} unit="mm" value={monthly[i]} onChange={(v) => setMonthly(monthly.map((x, j) => (j === i ? v : x)))} />)}</div>
              <Num label="Daily demand" unit="L/day" value={h.daily_demand_l} onChange={(v) => setH({ ...h, daily_demand_l: v })} /><Num label="Tank size" unit="L" value={h.tank_l} onChange={(v) => setH({ ...h, tank_l: v })} /></>)}
            <button className="btn w-full" onClick={runHarvest} disabled={hv.loading}>Calculate</button></div></Card>
          <div className="space-y-4 lg:col-span-2"><ErrorBox msg={hv.error} />{hv.loading && <Spinner />}
            {d ? <><div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><Stat label="Collectable water" value={d.collectable_litres} unit="L/yr" tip="V = A x R x C x efficiency" /><Stat label="Collectable" value={d.collectable_m3} unit="m3/yr" />
              {d.reliability_pct !== undefined && <><Stat label="Supplied by tank" value={d.annual_supplied_l} unit="L/yr" /><Stat label="Demand met" value={`${d.reliability_pct.toFixed(0)} %`} tone={d.reliability_pct >= 80 ? 'good' : 'default'} /></>}</div>
              {d.months && <Card title="Monthly tank balance" action={<ReportButton runId={d.run_id} />}><div className="h-64"><ResponsiveContainer><ComposedChart data={d.months}><CartesianGrid stroke={chart.grid} vertical={false} /><XAxis dataKey="month" stroke={chart.axis} fontSize={11} /><YAxis stroke={chart.axis} fontSize={11} width={50} /><Tooltip {...chart.tooltip} /><Legend />
                <Bar dataKey="inflow_l" name="Inflow (L)" fill={chart.blue} /><Bar dataKey="supplied_l" name="Supplied (L)" fill={chart.green} /><Line dataKey="storage_end_l" name="Stored at month end (L)" stroke={chart.cyan} dot={false} /><Line dataKey="demand_l" name="Demand (L)" stroke={chart.rose} dot={false} /></ComposedChart></ResponsiveContainer></div></Card>}
              {!d.months && <ReportButton runId={d.run_id} />}</> : <Card><p className="py-10 text-center text-sm text-slate-400">Enter the roof and rainfall data to estimate yearly collection.</p></Card>}</div>
        </div>
      )}
      {tab === 'runoff' && (
        <div className="grid gap-6 lg:grid-cols-3"><Card title="Catchment"><div className="space-y-3"><Num label="Runoff coefficient C" value={ra.c} onChange={(v) => setRa({ ...ra, c: v })} tip="About 0.9 for paved areas, 0.3 for grassed areas." /><Num label="Rainfall intensity i" unit="mm/h" value={ra.intensity_mm_hr} onChange={(v) => setRa({ ...ra, intensity_mm_hr: v })} tip="For the time of concentration and return period you design for." /><Num label="Catchment area A" unit="ha" value={ra.area_ha} onChange={(v) => setRa({ ...ra, area_ha: v })} />
          <button className="btn w-full" onClick={() => rt.run(() => api('/water/rational', { body: ra }))}>Calculate peak flow</button></div></Card>
          <div className="space-y-4 lg:col-span-2"><ErrorBox msg={rt.error} />{rt.data ? <><Stat label="Peak runoff Q" value={rt.data.peak_flow_m3_s} unit="m3/s" tip={rt.data.formula} /><ReportButton runId={rt.data.run_id} /></> : <Card><p className="py-10 text-center text-sm text-slate-400">The rational method suits small catchments (roughly under 50 ha).</p></Card>}</div></div>
      )}
      {tab === 'flow' && (
        <div className="grid gap-6 lg:grid-cols-3"><Card title="Section and roughness"><div className="space-y-3">
          <Sel label="Section" value={mn.shape} onChange={(v) => setMn({ ...mn, shape: v })} options={[['pipe', 'Circular pipe, flowing full'], ['trapezoid', 'Trapezoidal channel']]} />
          <Num label="Manning n" value={mn.n} onChange={(v) => setMn({ ...mn, n: v })} tip="Roughness: about 0.013 for concrete pipe, 0.03 for a lined earth channel." /><Num label="Bed slope" unit="m/m" value={mn.slope} onChange={(v) => setMn({ ...mn, slope: v })} />
          {mn.shape === 'pipe' ? <Num label="Diameter" unit="m" value={mn.diameter_m} onChange={(v) => setMn({ ...mn, diameter_m: v })} /> : <><Num label="Bottom width" unit="m" value={mn.bottom_width_m} onChange={(v) => setMn({ ...mn, bottom_width_m: v })} /><Num label="Flow depth" unit="m" value={mn.depth_m} onChange={(v) => setMn({ ...mn, depth_m: v })} /><Num label="Side slope z (H:1V)" value={mn.side_slope_z} onChange={(v) => setMn({ ...mn, side_slope_z: v })} /></>}
          <button className="btn w-full" onClick={() => mg.run(() => api('/water/manning', { body: mn }))}>Calculate flow</button></div></Card>
          <div className="space-y-4 lg:col-span-2"><ErrorBox msg={mg.error} />{mg.data ? <><div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><Stat label="Discharge" value={mg.data.discharge_m3_s} unit="m3/s" /><Stat label="Velocity" value={mg.data.velocity_m_s} unit="m/s" /><Stat label="Flow area" value={mg.data.area_m2} unit="m2" /><Stat label="Hydraulic radius" value={mg.data.hydraulic_radius_m} unit="m" />
            {mg.data.froude_number !== undefined && <Stat label="Froude number" value={mg.data.froude_number} tip="Below 1 the flow is subcritical (tranquil); above 1 supercritical." />}{mg.data.flow_regime && <Stat label="Regime" value={mg.data.flow_regime} />}</div><ReportButton runId={mg.data.run_id} /></> : <Card><p className="py-10 text-center text-sm text-slate-400">Manning's equation assumes steady, uniform flow.</p></Card>}</div></div>
      )}
    </div>
  )
}
