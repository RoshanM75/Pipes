import { partFor } from './catalog.ts'
import type { Part, Point, Shape } from './pipelineData.ts'
import type { Feature } from './workspace.ts'

type Surface =
  | 'body'
  | 'nut'
  | 'grip'
  | 'seal'
  | 'thread'
  | 'male'
  | 'bore'
  | 'barb'
  | 'handle'
  | 'ball'
  | 'flange'
  | 'face'
  | 'port'
export type Piece = {
  id: string
  name: string
  purpose: string
  axis: Point
  pose: Point
  travel: number
  style: Surface
  status: 'Illustrative' | 'Details unavailable' | 'Verified model'
}
type PortKind = 'female' | 'male' | 'compression' | 'barb' | 'wall' | 'plain'
type End = { name: string; axis: Point; kind: PortKind }
export type Definition = {
  pieces: Piece[]
  ends: End[]
  pages: number[]
  description: string
  family: string
}
const left: Point = [-1, 0, 0],
  right: Point = [1, 0, 0],
  front: Point = [0, 0, 1],
  up: Point = [0, 1, 0]
const scale = (a: Point, t: number): Point => [a[0] * t, a[1] * t, a[2] * t]
export function pose(piece: Piece, amount: number): Point {
  const delta = scale(piece.axis, (piece.travel * Math.min(100, Math.max(0, amount))) / 100)
  return piece.pose.map((x, i) => x + delta[i]) as Point
}
export function loosePart(mesh: Shape, name: string, size: string, id = 'detail') {
  return partFor({ mesh, id, name, size: size || 'Size pending', parent: '', via: 'out' }, 0)
}
export function mappedPart(f: Feature) {
  const meshes: Partial<Record<Feature['kind'], Shape>> = {
    'Female elbow': 'elbow',
    'Female tee': 'tee',
    'HDPE elbow': 'elbow',
    'Reducing socket': 'reducer',
    Adapter: 'fta',
    'HDPE main': 'pipe',
    'HDPE submain': 'pipe',
    'LDPE lateral': 'ldpe',
    'Ball valve': 'valve',
    'Offtake valve': 'offtake',
    'Quick-action valve': 'valve',
    Pump: 'pump',
    Filter: 'filter',
    Tank: 'tank',
    Manifold: 'manifold',
    'End cap': 'pipe',
    Fitting: 'wall',
  }
  const mesh = meshes[f.kind]
  return mesh ? loosePart(mesh, f.kind, f.size, f.id) : undefined
}
// Verified supplier definitions can override an individual SKU without changing its family.
export const skuOverrides = new Map<string, Definition>()
export function breakdown(part: Part, sku?: string): Definition {
  const exact = sku && skuOverrides.get(sku)
  if (exact) return exact
  const cap = /end cap/i.test(part.name)
  const quick = /quick.action/i.test(part.name)
  const manifold = part.mesh === 'manifold'
  const family = cap ? 'cap' : quick ? 'quick' : part.mesh
  const unavailable = ['wall', 'pump', 'filter'].includes(part.mesh)
  const female =
    Object.values(part.ports).some((p) => p.type === 'female') || /female/i.test(part.name)
  const pieces: Piece[] = [],
    ends: End[] = []
  const pages =
    (
      {
        elbow: female ? [8, 10] : [9],
        tee: female ? [7] : [9],
        fta: [6, 7],
        mta: [3, 4],
        barb: [],
        reducer: [2, 7],
        bush: [2, 3],
        valve: [4, 5],
        offtake: [8],
        tank: [3],
        cap: [9],
        quick: [7, 8],
      } as Record<string, number[]>
    )[family] ?? []
  function piece(
    id: string,
    style: Surface,
    name: string,
    purpose: string,
    axis: Point = right,
    station = 0,
    travel = 0,
  ) {
    pieces.push({
      id,
      style,
      name,
      purpose,
      axis,
      pose: scale(axis, station),
      travel,
      status: unavailable ? 'Details unavailable' : 'Illustrative',
    })
  }
  piece(
    'body',
    'body',
    cap
      ? 'Molded end cap'
      : family === 'reducer' || family === 'bush'
        ? 'Body transition'
        : part.mesh === 'elbow'
          ? '90° body'
          : manifold
            ? 'Distribution header'
            : unavailable
              ? 'Exterior reference'
              : 'Molded body',
    unavailable
      ? 'Only the connection envelope is known. Internal construction is unavailable.'
      : cap
        ? 'The closed end stops flow.'
        : manifold
          ? 'The common chamber feeds four outlets.'
          : 'The housing holds the ports together. Molded surfaces stay attached.',
  )
  const port = (name: string, axis: Point, kind: PortKind) => ends.push({ name, axis, kind })
  if (unavailable) {
    Object.entries(part.ports).forEach(([id, v]) => {
      const axis: Point = [v.axis[2], v.axis[1], -v.axis[0]]
      port(id, axis, 'plain')
      piece(
        id,
        'port',
        id + ' · ' + v.type,
        'Reference axis from the catalog. No internal geometry is documented.',
        axis,
        1,
      )
    })
    return { pieces, ends, pages, description: 'Details unavailable · port envelope only', family }
  }
  if (cap) port('Opening', left, 'plain')
  else if (quick) {
    port('Inlet', left, 'barb')
    port('Outlet', right, 'barb')
  } else
    switch (part.mesh) {
      case 'tee':
        port('Run in', left, 'compression')
        port('Run out', right, 'compression')
        port('Branch', front, female ? 'female' : 'compression')
        break
      case 'elbow':
        port('Inlet', left, 'compression')
        port('Outlet', front, female ? 'female' : 'compression')
        break
      case 'fta':
        port('Socket', left, 'female')
        port('Pipe', right, 'compression')
        break
      case 'mta':
        port('Pipe', left, 'compression')
        port('Spigot', right, 'male')
        break
      case 'reducer':
        port('Inlet', left, 'compression')
        port('Outlet', right, 'compression')
        break
      case 'bush':
        port('Outside', left, 'male')
        port('Inside', right, 'female')
        break
      case 'barb':
      case 'offtake':
        port('Inlet', left, 'male')
        port('Outlet', right, 'barb')
        break
      case 'tank':
        port('Through wall', left, 'wall')
        port('Socket', right, 'female')
        break
      case 'manifold':
        port('Inlet', [0, 0, -1], 'female')
        break
      default:
        port('Inlet', left, 'plain')
        port('Outlet', right, 'plain')
    }
  for (const { name, axis, kind } of ends) {
    const add = (style: Surface, label: string, why: string, z: number, t = 0) =>
      piece(name + '-' + style, style, label, why, axis, z, t)
    if (kind === 'compression') {
      add(
        'nut',
        name + ' · compression nut',
        'The ribbed outer sleeve surrounds the grip and seal.',
        1.07,
        1.82,
      )
      add(
        'grip',
        name + ' · grip ring',
        'Representative split ring that grips the pipe surface.',
        1.1,
        1.02,
      )
      add(
        'seal',
        name + ' · seal',
        'Representative sealing surface between body and pipe.',
        0.83,
        0.52,
      )
    } else if (kind === 'female')
      add(
        'thread',
        'Female thread',
        'Helical surface formed inside the ' +
          name.toLowerCase() +
          '. The profile is part of the body.',
        0.95,
      )
    else if (kind === 'male')
      add(
        'male',
        'Male thread',
        'External helical profile formed on the spigot. It stays attached to the body.',
        0.95,
      )
    else if (kind === 'barb')
      add('barb', name + ' · barbs', 'Molded ridges around the hose connection.', 0.95)
    else if (kind === 'wall') {
      add('flange', 'Wall flange', 'Broad flange bears against the wall.', 0.75)
      add(
        'seal',
        'Wall gasket',
        'Representative contact ring between flange and tank wall.',
        0.91,
        0.45,
      )
      add('nut', 'Retaining collar', 'Clamps the wall against the flange.', 1.32, 1.3)
    } else
      add(
        'face',
        name + ' · ' + (cap ? 'sealing face' : 'rim'),
        'A formed surface of the same part, shown in place.',
        1.28,
      )
  }
  if (manifold) {
    for (let i = 0; i < 4; i++) {
      piece(
        'outlet-' + i,
        'male',
        'Outlet ' + (i + 1) + ' · male thread',
        'Molded branch connection. The header remains intact.',
        front,
        1.03,
      )
      pieces.at(-1)!.pose[0] = (i - 1.5) * 1.04
    }
  }
  if (['valve', 'offtake', 'quick', 'manifold'].includes(family)) {
    piece(
      'handle',
      'handle',
      manifold ? 'Four valve handles' : 'Handle',
      'The handle indicates the orientation of the valve. Inspecting it leaves the live gate unchanged.',
      up,
      0.78,
      0.9,
    )
    piece(
      'ball',
      'ball',
      manifold ? 'Outlet gates' : 'Gate core',
      'Representative flow control inside the body. Exact mechanism unverified.',
      up,
      0,
      0.8,
    )
  }
  piece(
    'passage',
    'bore',
    part.mesh === 'elbow' ? 'Angled water passage' : cap ? 'Blind bore' : 'Water passage',
    cap
      ? 'The interior ends at the closed wall.'
      : 'The blue region marks the interior space available for flow. It is not a removable part.',
  )
  return {
    pieces,
    ends,
    pages,
    description:
      ends.map((e) => e.name + ' · ' + e.kind).join('  /  ') +
      (manifold ? '  /  4 male outlets' : ''),
    family,
  }
}
