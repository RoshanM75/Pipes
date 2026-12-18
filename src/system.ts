import { assemble, catalog, modules, type Plan } from './catalog.ts'
import { confirmedAssembly, documentFor, readDocument } from './importSchema.ts'
import { flowRoutes, type Part, type Assembly, type Valves } from './pipelineData.ts'

export type Selection = { index: number; backup: boolean; normal: boolean }
export type Inputs = Partial<Record<'length' | 'bore' | 'friction' | 'loss' | 'price', string>>
export type Scenario = Partial<
  Record<
    'flow' | 'head' | 'rise' | 'emitters' | 'equipment' | 'zone' | 'destination' | 'name',
    string
  >
> & { gates?: Record<string, Valves> }
export type Installed = Selection & {
  id: string
  custom?: ReturnType<typeof documentFor>
  site?: { material: 'pipe' | 'ldpe'; size: string; label: string }
  terminal: string
  inputs: Record<string, Inputs>
  valves: Valves
  checked: boolean
}
export type Project = { id: string; name: string; items: Installed[]; scenarios: Scenario[] }
export type Projects = { version: 1; active: string; projects: Project[] }
export const projectKey = 'pipes.projects.v1'
export const freshProject = (name: string): Project => ({
  id: crypto.randomUUID(),
  name,
  items: [],
  scenarios: [{}, {}],
})
export function resolve(item: Installed) {
  if (item.site)
    return assemble({
      title: item.site.label,
      runs: 1,
      rows: [
        {
          id: 'run',
          mesh: item.site.material,
          name: item.site.material === 'ldpe' ? 'LDPE pipe' : 'HDPE pipe',
          size: item.site.size,
          parent: '',
          via: 'out',
        },
      ],
    })
  if (item.custom) return confirmedAssembly(readDocument(item.custom))
  if (!Number.isInteger(item.index) || !modules[item.index]) throw Error('Unknown installed module')
  return catalog(item.index, item.backup, item.normal)
}
export function ends(data: Assembly) {
  return data.parts.filter((p) => !data.links.some((l) => l.from[0] === p.id))
}
export function gatesFor(data: Assembly, old: Valves) {
  return Object.fromEntries(
    data.parts.flatMap((p) =>
      Object.values(p.ports).flatMap((port) =>
        port.valve ? [[port.valve, old[port.valve] ?? true]] : [],
      ),
    ),
  )
}
export function install(which: Selection, valves: Valves, custom?: Plan): Installed {
  const item: Installed = {
    ...which,
    id: crypto.randomUUID(),
    custom: custom && documentFor(custom),
    terminal: '',
    inputs: {},
    valves: {},
    checked: false,
  }
  const data = resolve(item),
    out = ends(data)
  return { ...item, terminal: out.length === 1 ? out[0].id : '', valves: gatesFor(data, valves) }
}
export function applyVariant(item: Installed, backup: boolean, normal: boolean): Installed {
  if (item.custom) return item
  const old = resolve(item),
    data = catalog(item.index, backup, normal)
  const inputs: Installed['inputs'] = {}
  for (const part of data.parts) {
    const same = old.parts.some(
      (p) => p.id === part.id && p.mesh === part.mesh && p.size === part.size,
    )
    if (same && item.inputs[part.id]) inputs[part.id] = item.inputs[part.id]
  }
  const out = ends(data)
  const terminal =
    out.find((p) => p.id === item.terminal)?.id ?? (out.length === 1 ? out[0].id : '')
  return {
    ...item,
    backup,
    normal,
    terminal,
    inputs,
    valves: gatesFor(data, item.valves),
    checked: false,
  }
}
export const isPipe = (p: Part) => p.mesh === 'pipe' || p.mesh === 'ldpe'
const boundary = (p: Part) => ['pump', 'filter', 'wall'].includes(p.mesh)
export function components(data: Assembly) {
  return data.parts.filter((p) => !boundary(p))
}
export function numeric(value?: string, kind: 'positive' | 'signed' | 'nonnegative' = 'positive') {
  if (typeof value !== 'string' || !value.trim()) return
  const n = Number(value)
  if (
    !Number.isFinite(n) ||
    Math.abs(n) > 1e9 ||
    (kind === 'positive' && n <= 0) ||
    (kind === 'nonnegative' && n < 0)
  )
    return
  return n
}
export function estimate(items: Installed[]) {
  let subtotal = 0,
    missing = 0
  const lines = items.flatMap((item) =>
    components(resolve(item)).map((part) => {
      const input = item.inputs[part.id]
      const quantity = isPipe(part) ? numeric(input?.length) : 1
      const price = numeric(input?.price, 'nonnegative')
      const cost = quantity !== undefined && price !== undefined ? quantity * price : undefined
      if (cost === undefined) missing++
      else subtotal += cost
      return { item: item.id, part, quantity, cost }
    }),
  )
  return { lines, subtotal, missing }
}
// A single chosen route per module. Other outlets carry no demand in this scenario.
export function route(item: Installed) {
  const data = resolve(item),
    live = flowRoutes(data, item.valves)
  const ids = new Set<string>()
  let id = item.terminal,
    blocked = false
  if (!ends(data).some((p) => p.id === id)) return { ids, blocked }
  while (id) {
    ids.add(id)
    const incoming = data.links.find((l) => l.to[0] === id)
    if (!incoming) break
    if (!live.has(incoming)) blocked = true
    id = incoming.from[0]
  }
  return { ids, blocked }
}
export function analyze(items: Installed[], scenario: Scenario) {
  const missing: string[] = []
  const flow = numeric(scenario.flow),
    head = numeric(scenario.head, 'nonnegative'),
    rise = numeric(scenario.rise, 'signed')
  if (!items.length) missing.push('Install a module')
  if (flow === undefined) missing.push('Flow')
  if (head === undefined) missing.push('Supply head')
  if (rise === undefined) missing.push('Elevation change')
  let loss = 0
  items.forEach((item, i) => {
    const data = resolve(item),
      { ids, blocked } = route(item),
      label = String(i + 1) + '. ' + data.title
    if (!ids.size) missing.push(label + ' · choose an outlet')
    if (blocked) missing.push(label + ' · valve closed')
    for (const part of components(data).filter((p) => ids.has(p.id))) {
      const a = item.inputs[part.id] ?? {}
      const bore = numeric(a.bore),
        length = numeric(a.length),
        f = numeric(a.friction),
        k = numeric(a.loss, 'nonnegative')
      const pipe = isPipe(part)
      const need = []
      if (!bore) need.push('inside diameter')
      const outside =
        part.dimensions?.find((d) => d.unit === 'mm')?.value ??
        (item.index === 4 && !item.custom ? 20 : undefined)
      if (pipe && bore && outside && bore >= outside)
        need.push('inside diameter must be below pipe OD')
      if (pipe && !length) need.push('length')
      if (pipe && !f) need.push('Darcy f')
      if (!pipe && k === undefined) need.push('K')
      if (need.length) {
        missing.push(String(i + 1) + '. ' + part.name + ' · ' + need.join(', '))
        continue
      }
      if (flow === undefined) continue
      const d = bore! / 1000
      const velocity = flow / 60000 / ((Math.PI * d * d) / 4)
      loss += ((pipe ? (f! * length!) / d : k!) * velocity ** 2) / (2 * 9.80665)
    }
  })
  if (!Number.isFinite(loss)) missing.push('Check input magnitudes')
  if (missing.length) return { missing }
  return { missing, loss, remaining: head! - rise! - loss }
}
export function readProjects(text: string | null): Projects {
  if (text === null) {
    const first = freshProject('My irrigation system')
    return { version: 1, active: first.id, projects: [first] }
  }
  const book: Projects = JSON.parse(text)
  if (
    book?.version !== 1 ||
    !Array.isArray(book.projects) ||
    !book.projects.some((p) => p.id === book.active)
  )
    throw Error('Unsupported project data')
  for (const project of book.projects) {
    if (
      typeof project.name !== 'string' ||
      !Array.isArray(project.items) ||
      project.scenarios.length !== 2
    )
      throw Error('Invalid system')
    for (const item of project.items) {
      if (!item.inputs || !item.valves || typeof item.id !== 'string')
        throw Error('Invalid installation')
      resolve(item)
    }
  }
  return book
}
