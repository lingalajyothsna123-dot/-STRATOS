const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

export class ApiError extends Error {}

function formatDetail(d: unknown): string {
  if (typeof d === 'string') return d
  if (Array.isArray(d))
    return d.map((e: any) => `${(e.loc || []).filter((x: string) => x !== 'body').join(' > ')}: ${e.msg}`).join('; ')
  return 'Request failed'
}

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(API_BASE_URL + '/api' + path, {
      method: opts.method || (opts.body || opts.form ? 'POST' : 'GET'),
      headers: opts.body ? { 'Content-Type': 'application/json' } : undefined,
      body: opts.form ?? (opts.body ? JSON.stringify(opts.body) : undefined),
    })
  } catch {
    throw new ApiError('Cannot reach the STRATOS backend. Please try again later.')
  }
  if (!res.ok) {
    let detail: unknown = res.statusText
    try { detail = (await res.json()).detail } catch { /* non-JSON error */ }
    throw new ApiError(formatDetail(detail))
  }
  return res.json()
}

export const reportUrl = (id: number, project = '', author = '') =>
  `${API_BASE_URL}/api/reports/${id}/pdf?project=${encodeURIComponent(project)}&author=${encodeURIComponent(author)}`