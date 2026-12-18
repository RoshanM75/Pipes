// Coordinates are illustrative model units. +Z points downstream, +Y is up.
export type Point = [number, number, number]
export type Port = {
  position: Point
  axis: Point
  type: 'pipe' | 'compression' | 'male' | 'female' | 'boundary' | 'barb' | 'wall' | 'socket'
  valve?: string
}
export const shapes = {
  pipe: 'HDPE pipe',
  ldpe: 'LDPE pipe',
  mta: 'Poly MTA',
  fta: 'Poly FTA',
  tee: 'Compression tee',
  elbow: 'Compression elbow',
  reducer: 'Reducing socket',
  bush: 'Reducing bush',
  barb: 'Barbed adapter',
  valve: 'Ball valve',
  offtake: 'Offtake valve',
  manifold: 'Four-way manifold',
  wall: 'Tank wall',
  tank: 'Tank connector',
  pump: 'Pump outlet',
  filter: 'Filter outlet',
} as const
export type Shape = keyof typeof shapes
export type Dimension = { value: number; unit: 'mm' | 'in' }
export type Part = {
  turn?: number
  reverse?: boolean
  dimensions?: Dimension[]
  rawSize?: string

  id: string
  mesh: Shape
  glb?: `${string}.glb`
  name: string
  size: string
  method: string
  verifiedTip?: string
  fitmentUnconfirmed?: boolean
  ports: Record<string, Port>
}
type Endpoint = [part: string, port: string]
export type Link = { from: Endpoint; to: Endpoint; label: string }
export type Assembly = {
  note?: string
  spec?: string
  title: string
  runs: number
  anchor: string
  source: string
  parts: Part[]
  links: Link[]
  steps: { title: string; text: string; targets: string[] }[]
}
const port = (z: number, type: Port['type'], x = 0, valve?: string): Port => ({
  position: [x, 0, z],
  axis: [0, 0, Math.sign(z)],
  type,
  valve,
})
export const outlets = [1, 2, 3, 4].map((n) => ({
  number: n,
  id: 'valve-' + n,
  port: 'branch-' + n,
  fitting: 'fta-' + n,
  pipe: 'pipe-' + n,
}))
const pipe = (id: string, inlet = false): Part => ({
  id,
  mesh: 'pipe',
  name: inlet ? 'HDPE inlet pipe' : 'HDPE outlet pipe',
  size: '20 mm',
  method: 'Pipe end in a compression socket',
  ports: {
    in: port(-1.43, inlet ? 'boundary' : 'pipe'),
    out: port(1.43, inlet ? 'pipe' : 'boundary'),
  },
})
const adapterSize = '¾″ × 20 mm'
export const pipeline: Assembly = {
  title: 'Four-way manifold',
  runs: 1,
  anchor: 'manifold',
  source: 'inlet',
  parts: [
    pipe('inlet', true),
    {
      id: 'mta',
      mesh: 'mta',
      name: 'Poly MTA',
      size: adapterSize,
      method: '20 mm compression socket to ¾″ male thread',
      ports: { in: port(-0.98, 'compression'), out: port(0.98, 'male') },
    },
    {
      id: 'manifold',
      mesh: 'manifold',
      name: 'Manifold valve',
      size: '1 inlet · 4 outlets',
      method: 'Female threaded inlet with four male threaded outlets',
      ports: {
        in: port(-1.4, 'female'),
        ...Object.fromEntries(
          outlets.map((o) => [o.port, port(2.05, 'male', (o.number - 2.5) * 1.98, o.id)]),
        ),
      },
    },
    ...outlets.map((o): Part => ({
      id: o.fitting,
      mesh: 'fta',
      name: 'Poly FTA',
      size: adapterSize,
      method: '¾″ female thread to 20 mm compression socket',
      ports: { in: port(-0.94, 'female'), out: port(0.94, 'compression') },
    })),
    ...outlets.map((o) => pipe(o.pipe)),
  ],
  links: [
    { from: ['inlet', 'out'], to: ['mta', 'in'], label: 'Compression' },
    { from: ['mta', 'out'], to: ['manifold', 'in'], label: '¾″ thread' },
    ...outlets.flatMap((o): Link[] => [
      { from: ['manifold', o.port], to: [o.fitting, 'in'], label: '¾″ thread' },
      { from: [o.fitting, 'out'], to: [o.pipe, 'in'], label: 'Compression' },
    ]),
  ],
  steps: [
    {
      title: 'Poly MTA',
      targets: ['mta'],
      text: 'The compression socket holds the 20 mm inlet pipe. The adapter’s ¾″ male thread connects to the manifold inlet.',
    },
    {
      title: 'Manifold valve',
      targets: ['manifold'],
      text: 'The header splits the inlet into four paths. Each orange handle controls one outlet. Turn a handle across its pipe to close that path.',
    },
    {
      title: 'Poly FTA ×4',
      targets: outlets.map((o) => o.fitting),
      text: 'Each female adapter connects a threaded outlet to a 20 mm pipe. Its compression collar holds the pipe on the downstream side.',
    },
  ],
}

export const add = (a: Point, b: Point): Point => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const scale = (p: Point, k: number): Point => [p[0] * k, p[1] * k, p[2] * k]
export type Layout = Record<string, Point>

// Walk away from the fixed part in both directions, mating opposite ports.
// The gap accumulates once per joint, including on the upstream side.
export function layout(data: Assembly, fraction: number): Layout {
  const origins: Layout = { [data.anchor]: [0, 0, 0] }
  const parts = new Map(data.parts.map((p) => [p.id, p]))
  const queue = [data.anchor]
  for (const id of queue) {
    for (const { from, to } of data.links) {
      if (from[0] !== id && to[0] !== id) continue
      const [a, b] = from[0] === id ? [from, to] : [to, from]
      if (origins[b[0]]) continue
      const p = parts.get(id)!.ports[a[1]]
      const q = parts.get(b[0])!.ports[b[1]]
      const joint = add(origins[id], add(p.position, scale(p.axis, 1.65 * fraction)))
      origins[b[0]] = add(joint, scale(q.position, -1))
      queue.push(b[0])
    }
  }
  return origins
}

export type Valves = Record<string, boolean>
// Trace only paths that can discharge at a boundary. A closed branch has no
// moving water, and closing all four also stops movement in the common inlet.
export function flowRoutes(data: Assembly, valves: Valves) {
  const active = new Set<Link>()
  const visit = (id: string): boolean => {
    const part = data.parts.find((p) => p.id === id)!
    const outgoing = data.links.filter((l) => l.from[0] === id)
    const lastGate = part.ports.out?.valve
    let live = !outgoing.length && (!lastGate || valves[lastGate])
    for (const link of outgoing) {
      const gate = part.ports[link.from[1]].valve
      if ((!gate || valves[gate]) && visit(link.to[0])) {
        active.add(link)
        live = true
      }
    }
    return live
  }
  visit(data.source)
  return active
}

export const partsById = Object.fromEntries(pipeline.parts.map((p) => [p.id, p]))
export const assembled = layout(pipeline, 0)
export const separated = layout(pipeline, 1)
export const portsAt = (end: Endpoint, origins: Layout, parts = partsById) =>
  add(origins[end[0]], parts[end[0]].ports[end[1]].position)
