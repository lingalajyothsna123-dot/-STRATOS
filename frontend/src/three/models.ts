export type V3 = [number, number, number]
export interface Part {
  id: string; name: string; group: string; shape: 'box' | 'cyl' | 'line'
  pos: V3; size: V3; color: string; opacity?: number; to?: V3 // line: pos -> to, size[0] = radius
  info: { material: string; role: string; note?: string }
}
export type ModelKind = 'building' | 'bridge' | 'cable' | 'road'
export const GROUP_LABEL: Record<string, string> = {
  foundation: 'Foundations', column: 'Columns', beam: 'Beams', slab: 'Slabs', deck: 'Deck', girder: 'Girders', pier: 'Piers', abutment: 'Abutments',
  pylon: 'Pylon', cable: 'Cables', layer: 'Pavement layers', marking: 'Markings', kerb: 'Kerbs',
}

export function buildingModel(floors = 4, baysX = 3, baysZ = 2, bay = 5, h = 3.2): Part[] {
  const parts: Part[] = []
  const w = baysX * bay, d = baysZ * bay, x0 = -w / 2, z0 = -d / 2
  parts.push({ id: 'found', name: 'Raft foundation', group: 'foundation', shape: 'box', pos: [0, -0.3, 0], size: [w + 2, 0.6, d + 2], color: '#64748b',
    info: { material: 'Reinforced concrete', role: 'Spreads column loads into the ground', note: 'Illustrative geometry, not a foundation design.' } })
  for (let f = 0; f < floors; f++) {
    const y = f * h
    for (let i = 0; i <= baysX; i++) for (let j = 0; j <= baysZ; j++)
      parts.push({ id: `col-${f}-${i}-${j}`, name: `Column F${f + 1} (${i + 1},${j + 1})`, group: 'column', shape: 'box', pos: [x0 + i * bay, y + h / 2, z0 + j * bay], size: [0.4, h, 0.4], color: '#94a3b8',
        info: { material: 'RCC M25', role: 'Carries vertical load from beams to the level below', note: `Storey ${f + 1}, grid ${i + 1}-${j + 1}` } })
    const yb = y + h - 0.25
    for (let j = 0; j <= baysZ; j++) for (let i = 0; i < baysX; i++)
      parts.push({ id: `bx-${f}-${i}-${j}`, name: `X-beam F${f + 1} (${i + 1},${j + 1})`, group: 'beam', shape: 'box', pos: [x0 + (i + 0.5) * bay, yb, z0 + j * bay], size: [bay, 0.5, 0.3], color: '#38bdf8',
        info: { material: 'RCC M25', role: 'Spans between columns; resists bending and shear from slab loads' } })
    for (let i = 0; i <= baysX; i++) for (let j = 0; j < baysZ; j++)
      parts.push({ id: `bz-${f}-${i}-${j}`, name: `Z-beam F${f + 1} (${i + 1},${j + 1})`, group: 'beam', shape: 'box', pos: [x0 + i * bay, yb, z0 + (j + 0.5) * bay], size: [0.3, 0.5, bay], color: '#0ea5e9',
        info: { material: 'RCC M25', role: 'Spans between columns; resists bending and shear from slab loads' } })
    parts.push({ id: `slab-${f}`, name: `Floor slab F${f + 1}`, group: 'slab', shape: 'box', pos: [0, y + h - 0.075, 0], size: [w + 0.4, 0.15, d + 0.4], color: '#22d3ee', opacity: 0.55,
      info: { material: 'RCC M25, 150 mm', role: 'Distributes floor loads to the supporting beams', note: 'Two-way slab behaviour is not modelled in this view.' } })
  }
  return parts
}

export function bridgeModel(spans = 3, spanLen = 14): Part[] {
  const parts: Part[] = []; const L = spans * spanLen; const x0 = -L / 2
  parts.push({ id: 'deck', name: 'Deck slab', group: 'deck', shape: 'box', pos: [0, 5.3, 0], size: [L, 0.35, 8], color: '#22d3ee', opacity: 0.8,
    info: { material: 'RCC / prestressed concrete', role: 'Carries traffic loads and transfers them to girders' } })
  for (let g = -1; g <= 1; g++) parts.push({ id: `girder-${g}`, name: `Girder ${g + 2}`, group: 'girder', shape: 'box', pos: [0, 4.6, g * 2.6], size: [L, 1.0, 0.6], color: '#3b82f6',
    info: { material: 'Prestressed concrete', role: 'Main longitudinal member in bending between piers' } })
  for (let p = 0; p <= spans; p++) {
    const x = x0 + p * spanLen; const end = p === 0 || p === spans
    for (const z of end ? [-2.6, 0, 2.6] : [-2.6, 2.6])
      parts.push({ id: `${end ? 'abut' : 'pier'}-${p}-${z}`, name: end ? `Abutment support ${p === 0 ? 'A' : 'B'}` : `Pier ${p}${z < 0 ? 'a' : 'b'}`, group: end ? 'abutment' : 'pier', shape: end ? 'box' : 'cyl',
        pos: [x, 2.0, z], size: end ? [0.8, 4.0, 1.2] : [0.55, 4.0, 0.55], color: '#94a3b8',
        info: { material: 'RCC', role: end ? 'Supports the end of the girders and retains the approach fill' : 'Transfers girder reactions to the foundation' } })
  }
  return parts
}

export function cableStayedModel(spanLen = 40): Part[] {
  const parts: Part[] = [{ id: 'deck', name: 'Steel-concrete deck', group: 'deck', shape: 'box', pos: [0, 5, 0], size: [spanLen * 2, 0.5, 7], color: '#22d3ee', opacity: 0.85,
    info: { material: 'Composite deck', role: 'Carries traffic; held by inclined cables' } }]
  for (const z of [-2.5, 2.5]) parts.push({ id: `pylon-${z}`, name: `Pylon leg ${z < 0 ? 'A' : 'B'}`, group: 'pylon', shape: 'box', pos: [0, 12.5, z], size: [0.9, 15, 0.9], color: '#94a3b8',
    info: { material: 'RCC / steel', role: 'Carries cable forces to the foundation in compression' } })
  parts.push({ id: 'pier', name: 'Pylon foundation', group: 'foundation', shape: 'box', pos: [0, 2.0, 0], size: [3, 4, 7], color: '#64748b', info: { material: 'RCC', role: 'Transfers pylon loads to the ground' } })
  for (const z of [-2.5, 2.5]) for (let i = 1; i <= 5; i++) for (const s of [-1, 1])
    parts.push({ id: `cab-${z}-${i}-${s}`, name: `Cable ${i}${s < 0 ? 'L' : 'R'} (${z < 0 ? 'A' : 'B'})`, group: 'cable', shape: 'line', pos: [0, 19.5 - i * 0.9, z], to: [s * i * 7, 5.25, z], size: [0.07, 0, 0],
      color: '#fbbf24', info: { material: 'High-strength steel strand', role: 'Tension member suspending the deck from the pylon' } })
  return parts
}

export function roadModel(layersMm = { wearing: 40, binder: 60, base: 200, subbase: 230, subgrade: 300 }, length = 24): Part[] {
  const s = 0.001, W = 7.0; const parts: Part[] = []; let y = 0
  const spec: [string, number, string, string][] = [['subgrade', layersMm.subgrade, '#78716c', 'Compacted natural soil'], ['subbase', layersMm.subbase, '#a8a29e', 'Granular sub-base'],
    ['base', layersMm.base, '#64748b', 'Granular / bound base'], ['binder', layersMm.binder, '#334155', 'Bituminous binder course'], ['wearing', layersMm.wearing, '#1e293b', 'Bituminous wearing course']]
  for (const [k, t, c, m] of spec) {
    const th = Math.max(t * s, 0.02)
    parts.push({ id: `layer-${k}`, name: `${k[0].toUpperCase() + k.slice(1)} (${t} mm)`, group: 'layer', shape: 'box', pos: [0, y + th / 2, 0], size: [W + (k === 'subgrade' ? 3 : k === 'subbase' ? 2 : 0), th, length], color: c,
      info: { material: m, role: 'Spreads wheel loads so the stress on the layer below is reduced', note: 'Thicknesses shown are the values entered in the Transportation module defaults.' } })
    y += th
  }
  for (let z = -length / 2 + 1; z < length / 2; z += 3)
    parts.push({ id: `mark-${z}`, name: 'Centre-line marking', group: 'marking', shape: 'box', pos: [0, y + 0.005, z + 0.75], size: [0.15, 0.01, 1.5], color: '#f8fafc', info: { material: 'Thermoplastic paint', role: 'Separates opposing traffic lanes' } })
  for (const x of [-W / 2 - 0.15, W / 2 + 0.15]) parts.push({ id: `kerb-${x}`, name: 'Edge kerb', group: 'kerb', shape: 'box', pos: [x, y + 0.08, 0], size: [0.3, 0.16, length], color: '#cbd5e1', info: { material: 'Precast concrete', role: 'Defines the carriageway edge and guides drainage' } })
  return parts
}
