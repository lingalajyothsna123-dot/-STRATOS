import { ReactNode, useEffect, useState, useCallback } from 'react'
import { AlertTriangle, Download, Info, Loader2, Inbox, CheckCircle2 } from 'lucide-react'
import { reportUrl } from '../services/api'

export const fmt = (n: unknown, d = 3) => {
  if (typeof n !== 'number' || !isFinite(n)) return String(n ?? '-')
  const a = Math.abs(n)
  if (a !== 0 && (a >= 1e6 || a < 1e-3)) return n.toExponential(2)
  return n.toLocaleString(undefined, { maximumFractionDigits: d })
}

export function PageHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <header className="mb-6">
      <h1 className="text-2xl font-semibold sm:text-3xl">{title}</h1>
      <p className="mt-1 max-w-3xl text-sm text-slate-400">{subtitle}</p>
    </header>
  )
}

export function Card({ title, children, className = '', action }: { title?: string; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section className={`glass p-4 sm:p-5 ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title && <h2 className="text-base font-semibold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function Tip({ text }: { text: string }) {
  return (
    <span className="group relative inline-flex align-middle">
      <Info size={13} className="ml-1 cursor-help text-slate-500 group-hover:text-cyan-400" aria-label={text} />
      <span role="tooltip" className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-1 hidden w-56 -translate-x-1/2 rounded-md border border-white/10 bg-navy-800 p-2 text-xs font-normal text-slate-200 shadow-xl group-hover:block">{text}</span>
    </span>
  )
}

export function Field({ label, tip, unit, children }: { label: string; tip?: string; unit?: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 flex items-center text-slate-300">{label}{unit && <span className="ml-1 text-slate-500">({unit})</span>}{tip && <Tip text={tip} />}</span>
      {children}
    </label>
  )
}

export function Num({ label, value, onChange, unit, tip, step = 'any', min }: { label: string; value: number; onChange: (n: number) => void; unit?: string; tip?: string; step?: string; min?: number }) {
  const [t, setT] = useState(String(value))
  useEffect(() => { if (parseFloat(t) !== value) setT(String(value)) }, [value]) // eslint-disable-line
  return (
    <Field label={label} unit={unit} tip={tip}>
      <input className="input" type="number" inputMode="decimal" step={step} min={min} value={t}
        onChange={(e) => { setT(e.target.value); const n = parseFloat(e.target.value); if (!isNaN(n)) onChange(n) }} />
    </Field>
  )
}

export function Sel<T extends string | number>({ label, value, onChange, options, tip }: { label: string; value: T; onChange: (v: T) => void; options: [T, string][]; tip?: string }) {
  return (
    <Field label={label} tip={tip}>
      <select className="input" value={value} onChange={(e) => onChange((typeof value === 'number' ? Number(e.target.value) : e.target.value) as T)}>
        {options.map(([v, l]) => <option key={String(v)} value={v}>{l}</option>)}
      </select>
    </Field>
  )
}

export function Stat({ label, value, unit, tone = 'default', tip }: { label: string; value: ReactNode; unit?: string; tone?: 'default' | 'good' | 'bad'; tip?: string }) {
  const c = tone === 'good' ? 'text-emerald-300' : tone === 'bad' ? 'text-rose-300' : 'text-white'
  return (
    <div className="rounded-lg border border-white/10 bg-navy-900/60 p-3">
      <div className="flex items-center text-xs text-slate-400">{label}{tip && <Tip text={tip} />}</div>
      <div className={`mt-1 font-display text-xl font-semibold ${c}`}>{typeof value === 'number' ? fmt(value) : value}{unit && <span className="ml-1 text-sm font-normal text-slate-400">{unit}</span>}</div>
    </div>
  )
}

export function Alert({ kind = 'error', children }: { kind?: 'error' | 'warn' | 'info' | 'ok'; children: ReactNode }) {
  const s = { error: 'border-rose-500/40 bg-rose-500/10 text-rose-200', warn: 'border-amber-400/40 bg-amber-400/10 text-amber-100', info: 'border-cyan-400/30 bg-cyan-400/10 text-cyan-100', ok: 'border-emerald-400/40 bg-emerald-400/10 text-emerald-100' }[kind]
  const I = kind === 'ok' ? CheckCircle2 : kind === 'info' ? Info : AlertTriangle
  return <div role={kind === 'error' ? 'alert' : 'status'} className={`flex gap-2 rounded-lg border p-3 text-sm ${s}`}><I size={16} className="mt-0.5 shrink-0" /><div>{children}</div></div>
}

export const Disclaimer = () => (
  <Alert kind="warn">Educational simulation only. Results are simplified and are <b>not</b> certified design calculations or safety assessments.</Alert>
)

export const Spinner = ({ label = 'Working...' }: { label?: string }) => (
  <div className="flex items-center gap-2 py-6 text-sm text-slate-400" role="status"><Loader2 className="animate-spin" size={16} />{label}</div>
)

export const Empty = ({ title, hint }: { title: string; hint?: string }) => (
  <div className="flex flex-col items-center gap-2 py-10 text-center text-slate-400"><Inbox size={28} className="text-slate-600" /><div className="text-slate-300">{title}</div>{hint && <div className="max-w-sm text-sm">{hint}</div>}</div>
)

const BADGE: Record<string, string> = {
  reference: 'bg-blue-500/15 text-blue-300 border-blue-400/30', user_input: 'bg-violet-500/15 text-violet-300 border-violet-400/30',
  experimental: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30', theoretical: 'bg-amber-500/15 text-amber-200 border-amber-400/30',
}
export const Badge = ({ type }: { type: string }) => (
  <span className={`rounded-full border px-2 py-0.5 text-xs ${BADGE[type] || BADGE.reference}`}>{type.replace('_', ' ')}</span>
)

export function ReportButton({ runId, project, author }: { runId?: number; project?: string; author?: string }) {
  if (!runId) return null
  return <a className="btn-ghost" href={reportUrl(runId, project, author)} download><Download size={14} />PDF report</a>
}

export function KV({ data, skip = [] }: { data: Record<string, any>; skip?: string[] }) {
  const rows = Object.entries(data).filter(([k, v]) => !skip.includes(k) && k !== 'run_id' && v !== null && typeof v !== 'object')
  return (
    <table className="tbl"><tbody>
      {rows.map(([k, v]) => <tr key={k}><td className="text-slate-400">{k.replace(/_/g, ' ')}</td><td className="text-right font-medium">{typeof v === 'number' ? fmt(v, 4) : String(v)}</td></tr>)}
    </tbody></table>
  )
}

/** Run an async action with loading/error state. */
export function useAction<T>() {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const run = useCallback(async (fn: () => Promise<T>) => {
    setLoading(true); setError('')
    try { setData(await fn()) } catch (e: any) { setError(e.message || 'Something went wrong'); setData(null) } finally { setLoading(false) }
  }, [])
  return { data, error, loading, run }
}

export const chart = { grid: 'rgba(148,163,184,.15)', axis: '#94a3b8', cyan: '#22d3ee', blue: '#3b82f6', violet: '#a78bfa', rose: '#fb7185', amber: '#fbbf24', green: '#34d399',
  tooltip: { contentStyle: { background: '#0f1b33', border: '1px solid rgba(255,255,255,.12)', borderRadius: 8, fontSize: 12 }, labelStyle: { color: '#cbd5e1' } } }

export const ErrorBox = ({ msg }: { msg: string }) => (msg ? <Alert>{msg}</Alert> : null)
