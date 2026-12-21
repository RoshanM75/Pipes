import { amount } from './purchasing.ts'
import { numeric, resolve, isPipe, type Installed, type Scenario } from './system.ts'
import {
  active,
  line,
  editLayout,
  linked,
  uid,
  type Feature,
  type Work,
  type XY,
  type Layout,
} from './workspace.ts'
import { feature } from './traces.ts'

export const distance = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1])
export const span = (points: XY[]) =>
  points.slice(1).reduce((sum, v, i) => sum + distance(points[i], v), 0)
export function measured(l: Layout, f: Feature) {
  const c = l.calibration
  if (c && distance(c.a, c.b) > 0 && line(f))
    return (span(f.points) * c.metres) / distance(c.a, c.b)
}
// Local tangent plane for a small site. Bearing is clockwise from true north, image y is down.
export function position(l: Layout, point: XY) {
  const c = l.calibration
  if (!c) return point.map((n) => n.toFixed(1)).join(', ') + ' px · local'
  const dx = point[0] - c.a[0],
    dy = point[1] - c.a[1],
    k = c.metres / distance(c.a, c.b)
  if (!c.geo) return (dx * k).toFixed(2) + ', ' + (dy * k).toFixed(2) + ' m · local offset'
  const { lat, lon, bearing } = c.geo
  const angle =
    (bearing * Math.PI) / 180 + Math.atan2(dy, dx) - Math.atan2(c.b[1] - c.a[1], c.b[0] - c.a[0])
  const r = (((Math.hypot(dx, dy) * k) / 6378137) * 180) / Math.PI
  return (
    (lat + r * Math.cos(angle)).toFixed(6) +
    '°, ' +
    (lon + (r * Math.sin(angle)) / Math.cos((lat * Math.PI) / 180)).toFixed(6) +
    '° · approximate'
  )
}
export function nodes(l: Layout) {
  return l.features.flatMap((f) =>
    line(f)
      ? [
          { id: f.from, xy: f.points[0] },
          { id: f.to, xy: f.points.at(-1)! },
        ]
      : f.points.length === 1
        ? [{ id: f.id, xy: f.points[0] }]
        : [],
  )
}
export function snap(l: Layout, point: XY, r = 7) {
  const match = nodes(l)
    .map((n) => ({ ...n, d: distance(n.xy, point) }))
    .filter((n) => n.d <= r)
    .sort((a, b) => a.d - b.d)[0]
  return match
}
export function draw(l: Layout, f: Feature, snapping = true, r = 7) {
  if (!line(f) || !snapping) return f
  const a = snap(l, f.points[0], r),
    b = snap(l, f.points.at(-1)!, r)
  return {
    ...f,
    points: f.points.map((v, i) =>
      i === 0 && a ? a.xy : i === f.points.length - 1 && b ? b.xy : v,
    ),
    from: a?.id ?? f.from,
    to: b?.id ?? f.to,
  }
}
export function replace(p: Work, f: Feature) {
  const l = active(p)
  return editLayout(p, { ...l, features: l.features.map((x) => (x.id === f.id ? f : x)) })
}
export function accept(p: Work, f: Feature, value: string, source: string) {
  if (!active(p).features.some((v) => v.id === f.id && v.kind === f.kind))
    throw Error('Select a pipe in the current layout.')
  if (!line(f) || !amount(value, 'm', true)) throw Error('Enter a positive length in metres.')
  const { instance, part } = linked(p, f)
  if (f.instance && (!part || !isPipe(part))) throw Error('Select a compatible installed pipe.')
  if (!part && !f.size.trim()) throw Error('Enter the nominal size before accepting.')
  const material = f.kind === 'LDPE lateral' ? 'ldpe' : 'pipe'
  if (part && part.mesh !== material) throw Error('Check the installed material.')
  const item: Installed = instance ?? {
    id: f.id,
    site: { material, size: f.size, label: f.name },
    index: 0,
    backup: false,
    normal: false,
    terminal: 'run',
    inputs: {},
    valves: {},
    checked: false,
  }
  const key = part?.id ?? 'run'
  const updated = {
    ...item,
    checked: false,
    inputs: { ...item.inputs, [key]: { ...item.inputs[key], length: value } },
  }
  const next = replace(p, { ...f, instance: item.id, part: key, lengthSource: source })
  return {
    ...next,
    items: instance ? p.items.map((i) => (i === instance ? updated : i)) : [...p.items, updated],
  }
}
export function nearest(point: XY, f: Feature) {
  const hits = f.points.slice(1).map((b, i) => {
    const a = f.points[i],
      x = b[0] - a[0],
      y = b[1] - a[1]
    const t = Math.max(
      0,
      Math.min(1, ((point[0] - a[0]) * x + (point[1] - a[1]) * y) / (x * x + y * y || 1)),
    )
    const xy: XY = [a[0] + t * x, a[1] + t * y]
    return { i, xy, d: distance(point, xy) }
  })
  return hits.sort((a, b) => a.d - b.d)[0]
}
// Intersections are never inferred during drawing. Only a junction command joins edges.
export function junction(p: Work, point: XY, radius = 6, only?: string) {
  const l = active(p),
    node = feature(
      'Junction',
      [point],
      uid(),
      'Junction ' + (l.features.filter((f) => f.kind === 'Junction').length + 1),
    )
  const remove = new Set<string>()
  let touched = 0
  const features = l.features.flatMap((f): Feature[] => {
    if (!line(f) || (only && f.id !== only)) return [f]
    const hit = nearest(point, f)
    if (hit.d > radius) return [f]
    touched++
    if (distance(f.points[0], point) <= radius)
      return [{ ...f, from: node.id, points: [point, ...f.points.slice(1)] }]
    if (distance(f.points.at(-1)!, point) <= radius)
      return [{ ...f, to: node.id, points: [...f.points.slice(0, -1), point] }]
    if (f.instance && !linked(p, f).instance?.site)
      throw Error('Unlink the catalog pipe before splitting it.')
    if (f.instance) remove.add(f.instance)
    const half = { ...f, part: '', instance: '', lengthSource: '', status: 'Planned' as const }
    return [
      { ...half, to: node.id, points: [...f.points.slice(0, hit.i + 1), point] },
      {
        ...half,
        id: uid(),
        name: f.name + ' B',
        from: node.id,
        points: [point, ...f.points.slice(hit.i + 1)],
      },
    ]
  })
  if (only && !touched) throw Error('Choose a point on the selected segment.')
  features.push(node)
  return editLayout({ ...p, items: p.items.filter((i) => !remove.has(i.id)) }, { ...l, features })
}
export function warnings(p: Work, f: Feature) {
  const a: string[] = [],
    l = active(p)
  if (!line(f)) return a
  const links = nodes(l)
  const missing = [f.from, f.to].filter((id) => links.filter((n) => n.id === id).length === 1)
  if (missing.length === 2) a.push('Disconnected route')
  if (missing.length) a.push('Unresolved endpoint · ' + missing.join(', '))
  const length = linked(p, f).length,
    m = measured(l, f)
  if (length && m && Math.abs(m - length) > 0.01)
    a.push('Length differs from scale by ' + Math.abs(m - length).toFixed(2) + ' m')
  if (f.status === 'Planned' && f.origin === 'Traced') a.push('Ambiguous trace · verify the route')
  return a
}
export function path(p: Work, s: Scenario) {
  const l = active(p),
    runs = l.features.filter((f) => line(f) && f.instance)
  const missing: string[] = [],
    seen = new Set<string>()
  let end = runs.find((f) => f.id === s.destination) ?? (runs.length === 1 ? runs[0] : undefined)
  if (runs.length > 1 && !end) missing.push('Choose a mapped destination segment')
  while (end) {
    if (seen.has(end.id)) {
      missing.push('Route contains a loop')
      break
    }
    seen.add(end.id)
    const parents = runs.filter((f) => f.to === end!.from)
    if (parents.length > 1) {
      missing.push('Ambiguous upstream connection')
      break
    }
    end = parents[0]
  }
  const used = new Set(runs.filter((f) => seen.has(f.id)).map((f) => f.instance))
  const items = p.items
    .filter((i) => !runs.some((f) => f.instance === i.id) || used.has(i.id))
    .map((i) => ({ ...i, valves: { ...i.valves, ...s.gates?.[i.id] } }))
  for (const f of l.features.filter((f) => f.instance)) {
    const i = p.items.find((i) => i.id === f.instance)
    if (!i || !resolve(i).parts.some((v) => v.id === f.part)) missing.push('Relink ' + f.name)
    if (
      f.confirmed &&
      f.zone === s.zone &&
      f.gate &&
      !(s.gates?.[f.instance]?.[f.gate] ?? i?.valves[f.gate])
    )
      missing.push('Closed valve · ' + f.name)
  }
  const rises = runs.filter((f) => seen.has(f.id)).map((f) => numeric(f.elevation, 'signed'))
  const rise =
    rises.length && rises.every((r) => r !== undefined)
      ? rises.reduce((sum, x) => sum! + x!, 0)
      : undefined
  return { items, missing, seen, rise }
}
