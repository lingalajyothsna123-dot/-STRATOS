// Smoke tests: every page renders without crashing against a mocked API, and key user flows work.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { lazy, Suspense } from 'react'

vi.mock('../three/Viewer', () => ({ default: ({ parts }: any) => <div data-testid="viewer">{parts.length} parts</div> }))
class RO { observe() {} unobserve() {} disconnect() {} }
;(globalThis as any).ResizeObserver = RO

const MATS = { note: 'n', materials: [{ id: 'steel-e250', name: 'Steel E250', category: 'steel', density_kg_m3: 7850, compressive_MPa: 250, tensile_MPa: 410, youngs_modulus_GPa: 200, embodied_carbon_kgCO2e_per_kg: 1.5, recycled_content_pct: null, description: 'd', source: 's', data_type: 'reference' }] }
function mockApi(overrides: Record<string, any> = {}) {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const path = String(url).replace('/api', '')
    const table: Record<string, any> = { '/materials': MATS, '/stats': { simulations: 2, by_module: { structural: 2 }, materials: 1, experiments: 0, recent: [{ id: 1, created: '2026-01-01T00:00:00', module: 'structural', title: 'Beam' }] },
      '/history?limit=500': [{ id: 1, created: '2026-01-01T00:00:00+00:00', module: 'structural', title: 'Beam' }], '/concrete/experiments': [], '/ai/road/status': { trained: false, model: null }, ...overrides }
    const body = table[path]
    if (body === undefined) return { ok: false, status: 422, statusText: 'x', json: async () => ({ detail: 'mock: no route ' + path }) }
    return { ok: true, status: 200, json: async () => body }
  }))
}
const load = { Dashboard: () => import('../pages/Dashboard'), Studio: () => import('../pages/Studio'), Structural: () => import('../pages/Structural'), Materials: () => import('../pages/Materials'),
  Concrete: () => import('../pages/Concrete'), Geotech: () => import('../pages/Geotech'), Transport: () => import('../pages/Transport'), Water: () => import('../pages/Water'),
  Environment: () => import('../pages/Environment'), AI: () => import('../pages/AI'), Analytics: () => import('../pages/Analytics') }
const titles: Record<string, RegExp> = { Dashboard: /STRATOS/, Studio: /3D Infrastructure Studio/, Structural: /Structural Engineering Lab/, Materials: /Construction Material Research/, Concrete: /Concrete Research Lab/,
  Geotech: /Geotechnical Engineering Lab/, Transport: /Transportation Engineering/, Water: /Water Resources Engineering/, Environment: /Environmental and Sustainable/, AI: /AI Research Lab/, Analytics: /Research Analytics/ }

function renderPage(name: keyof typeof load) {
  const Page = lazy(load[name])
  return render(<MemoryRouter><Suspense fallback="loading"><Page /></Suspense></MemoryRouter>)
}
beforeEach(() => mockApi())

describe('pages render', () => {
  for (const name of Object.keys(load) as (keyof typeof load)[]) {
    it(name, async () => {
      renderPage(name)
      await waitFor(() => expect(screen.getAllByText(titles[name]).length).toBeGreaterThan(0))
    })
  }
})

describe('flows', () => {
  it('dashboard has the infrastructure preview and keeps stats', async () => {
    renderPage('Dashboard')
    expect(await screen.findByText('Infrastructure preview')).toBeTruthy()
    expect(await screen.findByText('Simulations run')).toBeTruthy()
    expect(screen.getAllByTestId('viewer').length).toBe(2)
  })
  it('structural shows results and a PDF link after analysing', async () => {
    mockApi({ '/structural/beam': { material: 'Steel E250', max_moment_kNm: 45, max_shear_kN: 30, max_deflection_mm: 5.2, max_bending_stress_MPa: 60, stress_ratio_to_yield: 0.24, span_to_deflection_ratio: 1150, serviceability_L_over_250_ok: true,
      reaction_left_kN: 30, reaction_right_kN: 30, run_id: 7, series: { x_m: [0, 3, 6], shear_kN: [30, 0, -30], moment_kNm: [0, 45, 0], deflection_mm: [0, 5.2, 0], stress_MPa: [0, 60, 0] } } })
    renderPage('Structural')
    fireEvent.click(await screen.findByText('Analyse beam'))
    await waitFor(() => expect(screen.getByText('Max bending moment')).toBeTruthy())
    expect(document.querySelector('a[href*="/api/reports/7/pdf"]')).toBeTruthy()
    expect(screen.getByTestId('viewer').textContent).toMatch(/parts/)
  })
  it('shows the backend validation message', async () => {
    mockApi({ '/structural/beam': undefined })
    renderPage('Structural')
    fireEvent.click(await screen.findByText('Analyse beam'))
    expect(await screen.findByRole('alert')).toBeTruthy()
  })
  it('materials search filters and empty state appears', async () => {
    renderPage('Materials')
    await screen.findByText('Steel E250')
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. steel/), { target: { value: 'zzz' } })
    expect(await screen.findByText('No materials match')).toBeTruthy()
  })
})
