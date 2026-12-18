import {
  pipeline,
  outlets,
  type Assembly,
  type Part,
  type Point,
  type Port,
  type Dimension,
} from './pipelineData.ts'

export type Row = Pick<Part, 'id' | 'name' | 'mesh' | 'size' | 'reverse' | 'fitmentUnconfirmed'> & {
  parent: string
  via: string
  method?: string
  rawSize?: string
  twinPorts?: boolean
}
export type Plan = {
  title: string
  runs: number
  rows: Row[]
  moduleId?: string
  questions?: string[]
  sourceRuns?: number
}
export const modules = [
  ['Water source to tank', 1],
  ['Tank to tank', 10],
  ['Water pump to HDPE', 2],
  ['Sand filter to HDPE', 1],
  ['Four-way manifold', 1],
  ['HDPE tee to LDPE', 89],
  ['HDPE elbow to LDPE', 9],
] as const
export const auxiliary = [
  ['HDPE flushing ball valve', 12],
  ['HDPE equal tee', 1],
  ['HDPE equal elbow', 15],
] as const

export function dimensions(size: string): Dimension[] {
  const normalized = size.replaceAll('½', '0.5').replaceAll('¾', '0.75').replaceAll('¼', '0.25')
  const values = Array.from(
    normalized.matchAll(/(\d+(?:\.\d+)?(?:\/\d+)?)\s*(mm|in(?:ch(?:es)?)?\b|["″])?/gi),
    (m) => {
      const [a, b = '1'] = m[1].split('/')
      return { value: Number(a) / Number(b), unit: m[2]?.toLowerCase() }
    },
  )
  return values.map(({ value, unit }, i) => {
    const inferred = unit ?? values.slice(i + 1).find((v) => v.unit)?.unit ?? 'mm'
    return { value, unit: inferred === 'mm' ? 'mm' : 'in' }
  })
}

type Type = Port['type']
const labels: Record<Type, string> = {
  barb: 'Barbed',
  male: 'Male thread',
  female: 'Female thread',
  compression: 'Compression',
  wall: 'Tank seal',
  socket: 'Socket',
  boundary: 'Flow boundary',
  pipe: 'Pipe end',
}
export const gateId = (id: string) => 'gate-' + id
export function portNames(row: Row) {
  if (row.mesh === 'manifold') return outlets.map((o) => o.port)
  if (row.mesh === 'tee') return ['out', 'branch']
  if (row.mesh === 'filter' && row.twinPorts) return ['left', 'right']
  return ['out']
}
export function partFor(row: Row, turn: number): Part {
  const { id, mesh, name, size, reverse, fitmentUnconfirmed } = row
  // Ports are expressed relative to the part's origin, after orienting its mesh.
  function port(z: number, type: Type, x = 0, side = false, valve?: string): Port {
    const rotate = (x: number, z: number): Point => {
      const c = Math.round(Math.cos((turn * Math.PI) / 2)),
        s = Math.round(Math.sin((turn * Math.PI) / 2))
      return [c * x + s * z, 0, c * z - s * x]
    }
    return {
      position: rotate(x, z),
      axis: rotate(side ? -1 : 0, side ? 0 : Math.sign(z)),
      type,
      ...(valve ? { valve } : {}),
    }
  }
  const female = /[″"½¾¼]|inch|\bin\b/i.test(size)
  const ports: Part['ports'] = { in: port(-1, 'compression'), out: port(1, 'compression') }
  switch (mesh) {
    case 'manifold':
      ports.in = port(-1.4, 'female')
      delete ports.out
      outlets.forEach((o, i) => {
        ports[o.port] = port(2.05, 'male', (i - 1.5) * 1.98, false, 'outlet-' + id + '-' + o.number)
      })
      break
    case 'pipe':
    case 'ldpe':
      ports.in = port(-1.43, 'pipe')
      ports.out = port(1.43, 'pipe')
      break
    case 'mta':
      ports.in = port(-0.98, reverse ? 'male' : 'compression')
      ports.out = port(0.98, reverse ? 'compression' : 'male')
      break
    case 'fta':
      ports.in = port(-0.94, 'female')
      ports.out = port(0.94, 'compression')
      break
    case 'barb':
    case 'offtake':
      ports.in = port(-1, 'male')
      ports.out = port(1, 'barb', 0, false, mesh === 'offtake' ? gateId(id) : undefined)
      break
    case 'valve':
      ports.out.valve = gateId(id)
      break
    case 'tee':
      ports.branch = port(0, female ? 'female' : 'compression', -1, true)
      break
    case 'elbow':
      ports.out = port(0, female ? 'female' : 'compression', -1, true)
      break
    case 'bush':
      ports.in = port(-0.68, 'male')
      ports.out = port(0.68, 'female')
      break
    case 'tank':
      ports.in = port(-1, 'wall')
      ports.out = port(1, 'female')
      break
    case 'wall':
      ports.in = port(-0.15, 'boundary')
      ports.out = port(0.15, 'wall')
      break
    case 'pump':
    case 'filter':
      ports.in = port(-1, 'boundary')
      if (mesh === 'filter' && row.twinPorts) {
        delete ports.out
        ports.left = port(1, 'male', -1.36)
        ports.right = port(1, 'male', 1.36)
      } else ports.out = port(1, 'female')
      break
  }
  const method =
    row.method ||
    Object.values(ports)
      .map((p) => labels[p.type])
      .join(' · ')
  return {
    id,
    mesh,
    name,
    size,
    ports,
    turn,
    method,
    reverse,
    dimensions: dimensions(size),
    rawSize: row.rawSize,
    fitmentUnconfirmed,
  }
}

function joint(a: Part, key: string, b: Part) {
  const outlet = a.ports[key]
  const type = outlet.type === 'pipe' ? b.ports.in.type : outlet.type
  if (type === 'male' || type === 'female') {
    const thread = (p: Part) => p.size.match(/(?:[½¾¼]|\d+(?:\/\d+)?)\s*(?:["″]|inch|in\b)/gi) ?? []
    const sizes = [thread(a).at(-1), thread(b)[0]].filter(Boolean)
    return [...new Set(sizes)].join(' / ') + ' thread'
  }
  return labels[type]
}

export function assemble(plan: Plan): Assembly {
  const { rows, title, runs } = plan
  const source = rows.find((r) => !r.parent)!.id
  const parts: Part[] = [],
    links: Assembly['links'] = []
  function walk(id: string, turn: number) {
    const row = rows.find((r) => r.id === id)!
    const part = partFor(row, turn)
    parts.push(part)
    for (const child of rows.filter((r) => r.parent === id)) {
      const next = turn - (child.via === 'branch' || part.mesh === 'elbow' ? 1 : 0)
      const out = partFor(child, next)
      links.push({
        from: [id, child.via],
        to: [child.id, 'in'],
        label: joint(part, child.via, out),
      })
      walk(child.id, next)
    }
  }
  walk(source, 0)
  parts.sort(
    (a, b) => rows.findIndex((row) => row.id === a.id) - rows.findIndex((row) => row.id === b.id),
  )
  let fittings = parts.filter((p) => !['pipe', 'ldpe', 'wall', 'pump', 'filter'].includes(p.mesh))
  if (!fittings.length) fittings = parts
  const steps = fittings.map((p) => ({
    title: p.name,
    targets: [p.id],
    text:
      p.name +
      ' · ' +
      p.size +
      '. ' +
      p.method +
      (p.fitmentUnconfirmed ? ' · Fitment to verify' : ''),
  }))
  return {
    title,
    runs,
    source,
    anchor: fittings[Math.floor((fittings.length - 1) / 2)].id,
    parts,
    links,
    steps,
  }
}

export function catalog(index: number, backup = false, normal = false): Assembly {
  if (index === 4) return pipeline
  const [title, runs] = modules[index]
  const rows: Row[] = []
  const uncertain = index === 2 || index === 3
  function add(
    id: string,
    mesh: Row['mesh'],
    name: string,
    size: string,
    method: string,
    parent = rows.at(-1)?.id ?? '',
    via = 'out',
  ) {
    rows.push({
      id,
      mesh,
      name,
      size,
      method,
      parent,
      via,
      reverse: mesh === 'mta',
      twinPorts: mesh === 'filter' && normal,
      fitmentUnconfirmed: uncertain && mesh !== 'pipe',
    })
  }
  const pipe = (id: string, n = 20, parent?: string) =>
    add(
      id,
      n === 16 ? 'ldpe' : 'pipe',
      n === 16 ? 'LDPE pipe' : 'HDPE pipe',
      n + ' mm',
      n === 16 ? 'Barbed connection' : 'Compression connection',
      parent,
    )
  const mta = () =>
    add(
      'mta',
      'mta',
      'Poly MTA',
      '½″ × 20 mm',
      'The male thread faces the outlet. The compression socket holds the HDPE pipe.',
    )
  if (index === 0) {
    pipe('main', 25)
    add(
      'socket',
      'reducer',
      'Poly reducing socket',
      '25 × 20 mm',
      'The two compression ends connect the 25 mm supply to the smaller 20 mm line.',
    )
    pipe('line')
    add('elbow', 'elbow', 'HDPE elbow', '20 mm', 'The elbow turns the 20 mm run toward the tank.')
  } else if (index === 1) {
    add('wall', 'wall', 'Tank wall', 'Tank opening', 'Illustrative tank boundary')
    add(
      'connector',
      'tank',
      'Poly tank connector outlet',
      '½″ × 20 mm',
      'The outlet passes through the tank wall and provides the threaded connection.',
    )
    mta()
    pipe('line')
  } else if (index === 3 && normal) {
    add(
      'normal',
      'filter',
      'Sand filter · normal flow',
      '¾″ male ×2',
      'Two normal-flow ports, listed as ¾″ male. Both connections require fitment verification.',
    )
    for (const side of ['left', 'right']) {
      add(
        'fta-' + side,
        'fta',
        'Poly FTA',
        backup ? '¾″ × 20 mm' : '½″ × 20 mm',
        'The two female adapters connect the listed filter ports to 20 mm HDPE.',
        'normal',
        side,
      )
      pipe('line-' + side)
    }
  } else if (uncertain) {
    if (index === 2)
      add(
        'pump',
        'pump',
        'Water pump outlet',
        backup ? '1″ / 32 mm' : '1″ / 25 mm',
        'Source-listed pump outlet',
      )
    else add('wash', 'filter', 'Sand filter · backwash', '1″ female', 'Source-listed backwash port')
    if (backup) {
      add(
        'bush',
        'bush',
        'Reducing bush',
        '1″ × ½″',
        'The backup route shows a reducing bush before the male adapter.',
      )
      mta()
    } else
      add(
        'mta',
        'mta',
        'Poly MTA',
        '¾″ · 25 mm × 20 mm',
        'The preferred route lists this adapter between the 1″ outlet and 20 mm pipe.',
      )
    pipe('line')
  } else {
    pipe('main')
    const tee = index === 5
    add(
      'junction',
      tee ? 'tee' : 'elbow',
      tee ? 'Compression-female threaded tee' : 'Compression-female threaded elbow',
      tee ? '20 × 20 mm × ½″' : '20 mm × ½″',
      tee
        ? 'The 20 mm run continues through the tee. The female side port feeds the smaller line.'
        : 'The elbow turns from the 20 mm compression end to a ½″ female thread.',
    )
    if (tee) pipe('through')
    const valve = tee && !backup
    add(
      'take',
      valve ? 'offtake' : 'barb',
      valve ? 'Offtake valve' : 'Male threaded-barbed adapter',
      valve ? '½″ × 16 mm' : '16 mm × ½″',
      valve
        ? 'The valve controls only the 16 mm branch. Use existing offtake valve stock first.'
        : 'The male thread faces the fitting. The barb connects to 16 mm LDPE.',
      'junction',
      tee ? 'branch' : 'out',
    )
    pipe('drip', 16)
  }
  const data = assemble({ title, runs, rows })
  if (index === 3 && normal) {
    data.steps = [{ ...data.steps[0], title: 'Poly FTA ×2', targets: ['fta-left', 'fta-right'] }]
  }
  data.spec =
    index >= 5 ? '20 mm HDPE → 16 mm LDPE' : index === 0 ? '25 → 20 mm HDPE' : '20 mm HDPE'
  if (uncertain) data.note = 'Fitment to verify'
  if (index === 5) data.note = 'Use existing offtake valve stock first.'
  return data
}
