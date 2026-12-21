import { validateFile, type Photo } from './evidence.ts'
import { trace } from './traces.ts'
import { path, warnings } from './routing.ts'
import {
  analyze,
  freshProject,
  isPipe,
  numeric,
  readProjects,
  resolve,
  type Project,
  type Scenario,
} from './system.ts'
import { bill, migrate, validatePurchasing, type Purchasing, type Quote } from './purchasing.ts'
export { materials } from './purchasing.ts'
import { alternatives, concerns, stockFile, stockRows } from './sources.ts'
import type { Part } from './pipelineData.ts'

export const uid = () => crypto.randomUUID()
export type XY = [number, number]
export const tools = [
  'Boundary',
  'Crop area',
  'HDPE main',
  'HDPE submain',
  'LDPE lateral',
  'Junction',
  'Tank',
  'Pump',
  'Filter',
  'Manifold',
  'Ball valve',
  'Quick-action valve',
  'Offtake valve',
  'Female elbow',
  'Female tee',
  'Adapter',
  'Fitting',
  'End cap',
  'Waypoint',
  'HDPE elbow',
  'Reducing socket',
] as const
export type Kind = (typeof tools)[number]
export type Feature = {
  id: string
  kind: Kind
  name: string
  points: XY[]
  zone: string
  notes: string
  size: string
  status: 'Planned' | 'Verified' | 'As-built'
  from: string
  to: string
  origin: string
  lengthSource: string
  elevation: string
  instance: string
  part: string
  gate: string
  confirmed: boolean
}
export type System = Pick<Project, 'items' | 'scenarios'>
export type Layout = {
  id: string
  name: string
  rev: number
  page: number
  features: Feature[]
  system?: System
  background: string
  pdf: number
  opacity: number
  dx: number
  dy: number
  scale: number
  showSource: boolean
  showOverlay: boolean
  labels: boolean
  hide: string[]
  calibration?: {
    a: XY
    b: XY
    metres: number
    source: string
    geo?: { lat: number; lon: number; bearing: number }
  }
}
export function blankLayout(name = 'Site plan', page = 0): Layout {
  return {
    id: uid(),
    name,
    rev: 1,
    page,
    features: page ? trace(page) : [],
    background: '',
    pdf: 1,
    opacity: 0.75,
    dx: 0,
    dy: 0,
    scale: 1,
    showSource: true,
    showOverlay: true,
    labels: true,
    hide: [],
  }
}
export const line = (f: Feature) => tools.slice(2, 5).includes(f.kind)
export const area = (f: Feature) => tools.slice(0, 2).includes(f.kind)
export type Stock = {
  id: string
  file: string
  page: number
  name: string
  quantity: number | null
  sku: string
  accepted: boolean
  combined: boolean
}
export type Snapshot = {
  id: string
  date: string
  rows: Stock[]
  catalog?: { sku: string; unit: 'm' | 'pcs'; label: string }[]
}
export type Attachment = { id: string; name: string; missing?: boolean; photo?: Photo }
export type Result = {
  id: string
  project: string
  layout: string
  revision: number
  title: string
  date: string
  kind: number
  inputs: string
  output: string
  missing: string[]
  verified: boolean
  reference: number
  included: boolean
}
export type Job = Purchasing & {
  version: 1
  client: string
  site: string
  address: string
  start: string
  end: string
  notes: string
  status: string
  archived: boolean
  s2s: boolean
  active: string
  layouts: Layout[]
  stock: Snapshot
  quotes: Record<string, Quote>
  history: Result[]
  files: Attachment[]
  reviews: Record<string, string>
}
export type Work = Project & { job: Job }
export type Book = { version: 1; active: string; projects: Work[] }
export const active = (p: Work) => p.job.layouts.find((l) => l.id === p.job.active)!
export function work(p: Project, s2s = false): Work {
  const layouts = s2s ? alternatives.map((v, i) => blankLayout(v.name, i + 1)) : [blankLayout()]
  return {
    ...p,
    job: {
      version: 1,
      active: layouts[0].id,
      layouts,
      client: '',
      site: s2s ? 'S2S' : '',
      address: '',
      start: '',
      end: '',
      notes: '',
      status: 'Planning',
      archived: false,
      s2s,
      files: [],
      history: [],
      quotes: {},
      reviews: {},
      stock: {
        id: uid(),
        date: '',
        rows: s2s
          ? stockRows.map(([page, name, quantity], i) => ({
              id: 'stock-' + i,
              file: stockFile,
              page,
              name,
              quantity,
              sku: '',
              accepted: false,
              combined: false,
            }))
          : [],
      },
    },
  }
}
export const newWork = (name: string, s2s = false) => work(freshProject(name), s2s)
export function duplicate(p: Work, name = p.name + ' copy') {
  const clone = structuredClone(p)
  clone.name = name
  clone.id = uid()
  clone.job.archived = false
  clone.job.history.forEach((r) => (r.project = clone.id))
  // Copies have a private, independent ledger. Preserve attribution on historical entries.
  clone.job.shared = false
  if (p.job.shared) rememberOwners(clone, p.id)
  clone.job.stock.id = uid()
  for (const f of clone.job.files)
    if (f.photo) {
      f.photo.project = clone.id
      if (f.photo.kind === 'stock' && f.photo.container === p.job.stock.id)
        f.photo.container = clone.job.stock.id
    }
  for (const m of [...(clone.job.moves ?? []), ...(clone.job.privateHistory ?? [])])
    if (m.project === p.id) m.project = clone.id
  for (const a of clone.job.approvals ?? []) {
    a.project = clone.id
    const data = JSON.parse(a.inputs)
    for (const m of data.moves) if (m.project === p.id) m.project = clone.id
    a.inputs = JSON.stringify(data)
  }
  return clone
}
export function switchLayout(p: Work, id: string): Work {
  if (p.job.active === id) return p
  const target = p.job.layouts.find((l) => l.id === id)
  if (!target) throw Error('Layout not found')
  const system = target.system ?? { items: [], scenarios: [{}, {}] }
  return {
    ...p,
    ...system,
    job: {
      ...p.job,
      active: id,
      layouts: p.job.layouts.map((l) =>
        l.id === id
          ? { ...l, system: undefined }
          : l.id === p.job.active
            ? { ...l, system: { items: p.items, scenarios: p.scenarios } }
            : l,
      ),
    },
  }
}
export function duplicateLayout(p: Work) {
  const l = structuredClone(active(p))
  l.id = uid()
  l.name += ' copy'
  l.rev = 1
  l.system = structuredClone({ items: p.items, scenarios: p.scenarios })
  return { ...p, job: { ...p.job, layouts: [...p.job.layouts, l] } }
}
export function editLayout(p: Work, l: Layout, physical = true): Work {
  if (p.job.active !== l.id) throw Error('Wrong layout')
  return {
    ...p,
    job: {
      ...p.job,
      layouts: p.job.layouts.map((x) =>
        x.id === l.id ? { ...l, rev: x.rev + Number(physical) } : x,
      ),
    },
  }
}
export const stockKey = (part: Part) => part.name + ' · ' + part.size
export const suspect = (r: Stock) => ['Female Poly Elbow', 'Female Elbow'].includes(r.name)
export function usable(stock: Stock[], key: string) {
  const accepted = stock.filter((r) => r.sku === key && r.accepted && key)
  return accepted.reduce((sum, r, i) => sum + (!i || r.combined ? (r.quantity ?? 0) : 0), 0)
}
export function linked(p: Work, f: Feature) {
  const instance = p.items.find((i) => i.id === f.instance)
  const part = instance && resolve(instance).parts.find((part) => part.id === f.part)
  return {
    instance,
    part,
    length: part && isPipe(part) ? numeric(instance?.inputs[part.id]?.length) : undefined,
  }
}
export function schedule(p: Work) {
  const l = active(p)
  return l.features
    .filter((f) => !area(f))
    .map((f) => {
      const { instance, part, length } = linked(p, f)
      const connections = l.features
        .filter(
          (o) =>
            o !== f && [o.from, o.to, o.id].some((id) => id && [f.from, f.to, f.id].includes(id)),
        )
        .map((x) => x.name)
      return [
        f.id,
        f.name,
        f.kind,
        f.from,
        f.to,
        f.kind.startsWith('HDPE') ? 'HDPE' : f.kind.startsWith('LDPE') ? 'LDPE' : '',
        part?.size || f.size,
        length ?? '',
        length ? f.lengthSource || 'System input' : f.origin,
        f.zone,
        instance && part ? instance.id + ' / ' + part.id : 'Map only',
        connections.join(' · '),
        f.status,
        f.elevation,
        f.notes,
        f.gate && instance ? (instance.valves[f.gate] ? 'Open' : 'Closed') : '',
      ]
    })
}
export const columns = [
  'ID',
  'Label',
  'Type',
  'From',
  'To',
  'Material',
  'Size',
  'Accepted m',
  'Source',
  'Zone',
  'Installed part',
  'Adjacent',
  'Status',
  'Rise m',
  'Notes',
  'Valve',
]
export function issues(p: Work) {
  const l = active(p),
    rows = p.job.stock.rows
  const out = p.job.s2s ? concerns.filter((_, i) => !p.job.reviews[i]) : []
  const count = rows.filter((r) => !r.accepted).length
  if (count) out.push(count + ' stock matches pending')
  const unchecked = p.items.filter((i) => !i.checked).length
  if (unchecked) out.push(unchecked + ' installations need field checks')
  for (const f of l.features) {
    const { instance, part, length } = linked(p, f)
    if (f.instance && (!instance || !part)) out.push(f.name + ' · broken part link')
    if (line(f) && !length) out.push(f.name + ' · length pending')
    if (f.origin === 'Traced' && f.status === 'Planned' && !line(f))
      out.push(f.name + ' · review trace')
    const flags = warnings(p, f)
    if (flags.length) out.push(f.name + ' · ' + flags.join(' · '))
  }
  return out
}
export function live(p: Work, s: Scenario) {
  const route = path(p, s)
  const h = analyze(route.items, s)
  if (route.missing.length)
    return { missing: [...route.missing, ...h.missing], loss: undefined, remaining: undefined }
  return h
}
export function result(p: Work, kind: number, verified = false): Result {
  const l = active(p),
    purchase = kind === -1,
    s = p.scenarios[kind]
  const inputs = JSON.stringify({
    layout: l.id,
    revision: l.rev,
    items: p.items.map((i) => ({
      ...i,
      inputs: Object.fromEntries(
        Object.entries(i.inputs).map(([id, x]) => [
          id,
          purchase
            ? { length: x.length, price: x.price }
            : { length: x.length, bore: x.bore, friction: x.friction, loss: x.loss },
        ]),
      ),
    })),
    segments: l.features
      .filter((f) => !!f.instance)
      .map(({ id, from, to, instance, part, zone, gate, elevation, lengthSource, confirmed }) => ({
        id,
        from,
        to,
        instance,
        part,
        zone,
        gate,
        elevation,
        lengthSource,
        confirmed,
      })),
    ...(purchase
      ? { stock: p.job.stock, quotes: p.job.quotes, moves: p.job.moves, currency: p.job.currency }
      : { scenario: s }),
  })
  const missing: string[] = []
  let output = ''
  if (purchase) {
    const current = bill(p)
    missing.push(...current.checks.filter((c) => c.blocking).map((c) => c.message))
    output = 'Priced subtotal · ' + current.iso + ' ' + current.subtotal.toFixed(2)
  } else {
    const h = live(p, s)
    missing.push(...h.missing)
    output = missing.length
      ? 'No result'
      : 'Loss ' + h.loss!.toFixed(5) + ' m · Remaining head ' + h.remaining!.toFixed(3) + ' m'
  }
  return {
    id: uid(),
    project: p.id,
    layout: l.id,
    revision: l.rev,
    title: purchase ? 'Purchase estimate' : s.name || 'Scenario ' + (kind ? 'B' : 'A'),
    date: new Date().toISOString(),
    kind,
    inputs,
    output,
    missing,
    verified: verified && !missing.length,
    reference: 0,
    included: true,
  }
}
export function stateOf(p: Work, r: Result) {
  const target = p.job.layouts.find((l) => l.id === r.layout)
  if (
    !target ||
    r.project !== p.id ||
    r.revision !== target.rev ||
    r.inputs !== result(switchLayout(p, r.layout), r.kind).inputs
  )
    return 'Stale'
  return r.missing.length ? 'Missing inputs' : 'Current'
}
export function csv(rows: (string | number)[][]) {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const s = String(cell)
          return (
            '"' +
            (typeof cell === 'string' && /^(?:\s*[=+@-]|[\t\r\n])/.test(s) ? "'" : '') +
            s.replaceAll('"', '""') +
            '"'
          )
        })
        .join(','),
    )
    .join('\r\n')
}
export function backup(p: Work) {
  return JSON.stringify(
    {
      format: 'pipes.job',
      version: 1,
      project: p,
      filesIncluded: false,
      reattach: p.job.files.map((f) => f.name),
    },
    null,
    2,
  )
}
function rememberOwners(p: Work, original: string) {
  const owners = new Map<string, Set<string>>()
  for (const m of [...(p.job.moves ?? []), ...(p.job.privateHistory ?? [])])
    if (m.project !== original) {
      const ids = owners.get(m.project) ?? new Set<string>()
      ids.add(m.layout)
      owners.set(m.project, ids)
    }
  p.job.copiedOwners = Object.fromEntries([...owners].map(([id, ids]) => [id, [...ids]]))
}
export function restore(text: string) {
  const data = JSON.parse(text)
  if (data?.version !== 1 || data.format !== 'pipes.job' || !data.project?.job)
    throw Error('Expected a Pipes job backup v1')
  if (data.project.job.shared === true) rememberOwners(data.project, data.project.id)
  data.project.job.shared = false
  const p = loadBook(
    JSON.stringify({ version: 1, active: data.project.id, projects: [data.project] }),
  ).projects[0]
  const clone = duplicate(p, p.name + ' restored')
  clone.job.files = clone.job.files.map((f) => ({ ...f, missing: true }))
  return clone
}
function record(o: unknown) {
  return o !== null && typeof o === 'object' && !Array.isArray(o)
}
function validateSystem(s: System) {
  if (!Array.isArray(s.scenarios) || s.scenarios.length !== 2 || !Array.isArray(s.items))
    throw Error('Invalid system')
  for (const v of s.scenarios) {
    if (
      !v ||
      typeof v !== 'object' ||
      Array.isArray(v) ||
      Object.entries(v).some(([k, x]) => k !== 'gates' && typeof x !== 'string')
    )
      throw Error('Invalid scenario')
    if (
      v.gates !== undefined &&
      (!record(v.gates) ||
        Object.values(v.gates).some(
          (a) => !record(a) || Object.values(a).some((b) => typeof b !== 'boolean'),
        ))
    )
      throw Error('Invalid scenario valves')
  }
  if (new Set(s.items.map((i) => i.id)).size !== s.items.length)
    throw Error('Duplicate installation')
  for (const i of s.items) {
    if (
      !i.id ||
      typeof i.id !== 'string' ||
      typeof i.checked !== 'boolean' ||
      !record(i.valves) ||
      !record(i.inputs) ||
      typeof i.backup !== 'boolean' ||
      typeof i.normal !== 'boolean' ||
      typeof i.terminal !== 'string' ||
      Object.values(i.valves).some((v) => typeof v !== 'boolean') ||
      Object.values(i.inputs).some(
        (o) => !o || typeof o !== 'object' || Object.values(o).some((v) => typeof v !== 'string'),
      )
    )
      throw Error('Invalid part inputs')
    if (
      i.site &&
      (!['pipe', 'ldpe'].includes(i.site.material) ||
        typeof i.site.label !== 'string' ||
        typeof i.site.size !== 'string')
    )
      throw Error('Invalid site pipe')
    resolve(i)
  }
}
function unique(rows: { id: string }[]) {
  if (
    !Array.isArray(rows) ||
    rows.some(
      (row) =>
        typeof row.id !== 'string' ||
        !row.id ||
        ['__proto__', 'constructor', 'prototype'].includes(row.id),
    ) ||
    new Set(rows.map((row) => row.id)).size !== rows.length
  )
    throw Error('Invalid IDs')
}
function strings(obj: object, keys: string) {
  for (const key of keys.split(' '))
    if (typeof (obj as Record<string, unknown>)[key] !== 'string') throw Error('Invalid ' + key)
}
export function loadBook(raw: string | null): Book {
  const b = readProjects(raw)
  unique(b.projects)
  const projects = b.projects.map((old) => {
    validateSystem(old)
    if (!('job' in old)) return work(old)
    const p = old as Work,
      j = p.job
    if (
      j.version !== 1 ||
      !active(p) ||
      typeof j.s2s !== 'boolean' ||
      typeof j.archived !== 'boolean'
    )
      throw Error('Invalid workspace version')
    strings(j, 'address client notes site start end status')
    for (const rows of [j.layouts, j.files, j.stock.rows, j.history]) unique(rows)

    for (const f of j.files) {
      strings(f, 'name')
      validateFile(p, f)
    }
    for (const snapshot of [j.stock, j.retained]) {
      if (snapshot === undefined) continue
      strings(snapshot, 'id date')
      unique(snapshot.rows)
      if (!snapshot.id.trim()) throw Error('Missing inventory ID')
      for (const r of snapshot.rows) {
        strings(r, 'sku name file')
        if (
          (r.accepted && !r.sku) ||
          (r.quantity === null ? r.accepted : !Number.isFinite(r.quantity) || r.quantity < 0) ||
          !Number.isInteger(r.page) ||
          typeof r.accepted !== 'boolean' ||
          typeof r.combined !== 'boolean'
        )
          throw Error('Invalid stock')
      }
    }
    if (!record(j.quotes) || !record(j.reviews)) throw Error('Missing project records')
    for (const v of Object.values(j.quotes)) strings(v, 'price date')
    for (const v of Object.values(j.reviews))
      if (typeof v !== 'string') throw Error('Invalid review')
    for (const r of j.history) {
      strings(r, 'date inputs title output')
      if (
        ![-1, 0, 1].includes(r.kind) ||
        r.project !== p.id ||
        !j.layouts.some((l) => l.id === r.layout) ||
        !Array.isArray(r.missing) ||
        r.missing.some((t) => typeof t !== 'string') ||
        typeof r.verified !== 'boolean' ||
        typeof r.included !== 'boolean' ||
        !Number.isInteger(r.revision) ||
        !Number.isInteger(r.reference)
      )
        throw Error('Invalid result')
      const data = JSON.parse(r.inputs)
      if (data.layout !== r.layout || data.revision !== r.revision || !Array.isArray(data.items))
        throw Error('Invalid inputs')
    }
    for (const l of j.layouts) {
      unique(l.features)
      strings(l, 'name background')
      if (l.system) validateSystem(l.system)
      if (
        ![l.labels, l.showSource, l.showOverlay].every((x) => typeof x === 'boolean') ||
        l.scale <= 0 ||
        l.opacity < 0 ||
        l.opacity > 1 ||
        l.pdf < 1 ||
        !Number.isInteger(l.pdf) ||
        (l.background && !j.files.some((f) => f.id === l.background))
      )
        throw Error('Invalid background')
      const mapped = new Set<string>()
      if (
        (l.id === j.active && l.system) ||
        !Number.isInteger(l.rev) ||
        l.rev < 1 ||
        !Number.isInteger(l.page) ||
        l.page < 0 ||
        l.page > 4 ||
        ![l.dx, l.dy, l.scale, l.pdf, l.opacity].every(Number.isFinite) ||
        !Array.isArray(l.hide)
      )
        throw Error('Invalid layout')
      const point = (xy: XY) => Array.isArray(xy) && xy.length === 2 && xy.every(Number.isFinite)
      const c = l.calibration
      if (
        c &&
        (!point(c.a) ||
          !point(c.b) ||
          !Number.isFinite(c.metres) ||
          c.metres <= 0 ||
          (c.a[0] === c.b[0] && c.a[1] === c.b[1]) ||
          typeof c.source !== 'string' ||
          (c.geo && ![c.geo.bearing, c.geo.lat, c.geo.lon].every(Number.isFinite)))
      )
        throw Error('Invalid scale')
      for (const f of l.features) {
        strings(
          f,
          'kind name from to zone status origin lengthSource instance part gate notes size elevation',
        )
        if (line(f) && f.instance) {
          const key = f.instance + '|' + f.part
          if (mapped.has(key)) throw Error('Duplicate pipe mapping')
          mapped.add(key)
        }
        if (
          !['Verified', 'As-built', 'Planned'].includes(f.status) ||
          typeof f.confirmed !== 'boolean' ||
          !tools.includes(f.kind) ||
          !Array.isArray(f.points) ||
          f.points.length < (area(f) ? 3 : line(f) ? 2 : 1) ||
          !f.points.every(point)
        )
          throw Error('Invalid map geometry')
      }
    }
    migrate(p)
    validatePurchasing(p)
    return p
  })
  const shared = projects.filter((p) => p.job.shared)
  const state = (v: Work) => JSON.stringify([v.job.stock, v.job.moves ?? []])
  if (shared.some((v) => state(v) !== state(shared[0])))
    throw Error('Shared inventory versions disagree')
  for (const p of shared)
    for (const m of p.job.moves ?? [])
      if (
        !shared.some(
          (owner) => owner.id === m.project && owner.job.layouts.some((l) => l.id === m.layout),
        )
      )
        throw Error('Unknown inventory owner')
  return { ...b, projects }
}
