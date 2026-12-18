import { NavLink, Outlet } from 'react-router-dom'
import { useState } from 'react'
import { LayoutDashboard, Box, Ruler, FlaskConical, Layers, Mountain, Route, Droplets, Leaf, BrainCircuit, BarChart3, Menu, X } from 'lucide-react'

const NAV = [
  ['/', 'Dashboard', LayoutDashboard], ['/studio', '3D Infrastructure Studio', Box], ['/structural', 'Structural Lab', Ruler],
  ['/materials', 'Material Research', Layers], ['/concrete', 'Concrete Lab', FlaskConical], ['/geotech', 'Geotechnical Lab', Mountain],
  ['/transport', 'Transportation', Route], ['/water', 'Water Resources', Droplets], ['/environment', 'Environment', Leaf],
  ['/ai', 'AI Research Lab', BrainCircuit], ['/analytics', 'Analytics & Reports', BarChart3],
] as const

export default function Layout() {
  const [open, setOpen] = useState(false)
  const nav = (
    <nav className="flex flex-col gap-1 p-3" aria-label="Main">
      {NAV.map(([to, label, Icon]) => (
        <NavLink key={to} to={to} end={to === '/'} onClick={() => setOpen(false)}
          className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${isActive ? 'bg-cyan-400/15 text-cyan-300' : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'}`}>
          <Icon size={17} />{label}
        </NavLink>
      ))}
    </nav>
  )
  return (
    <div className="flex h-full">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-white/10 bg-navy-900/70 backdrop-blur lg:flex">
        <div className="border-b border-white/10 p-5"><div className="font-display text-xl font-bold tracking-wide text-white">STRATOS</div><div className="text-xs text-slate-500">Civil engineering research &amp; simulation</div></div>
        <div className="flex-1 overflow-y-auto">{nav}</div>
        <div className="border-t border-white/10 p-3 text-xs text-slate-500">Educational use only. Not for design certification.</div>
      </aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden"><div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 overflow-y-auto bg-navy-900">{nav}</aside></div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-3 border-b border-white/10 bg-navy-900/70 px-4 py-3 lg:hidden">
          <button className="btn-ghost !p-2" onClick={() => setOpen(!open)} aria-label="Toggle navigation">{open ? <X size={18} /> : <Menu size={18} />}</button>
          <span className="font-display font-bold">STRATOS</span>
        </div>
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8"><Outlet /></main>
      </div>
    </div>
  )
}
