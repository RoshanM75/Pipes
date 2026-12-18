import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { outlets, type Part, type Point } from './pipelineData'

const black = 0x1e242c,
  nut = 0x262e38,
  rubber = 0x090e15,
  rim = 0x343f4a
const blue = 0x087fff,
  orange = 0xff5004,
  amber = 0xf53c00,
  metal = 0x8097b3
const tau = Math.PI * 2
const quarter = Math.PI / 2
type Color = number
const zero: Point = [0, 0, 0]

// Merge each finish into a single draw call per moving piece.
class Shapes {
  batches = new Map<Color, T.BufferGeometry[]>()
  put(color: Color, shape: T.BufferGeometry, at: Point = zero, rot: Point = zero) {
    shape
      .rotateX(rot[0])
      .rotateY(rot[1])
      .rotateZ(rot[2])
      .translate(...at)
    if (!this.batches.has(color)) this.batches.set(color, [])
    this.batches.get(color)!.push(shape.index ? shape.toNonIndexed() : shape)
  }
  box(color: Color, size: Point, at: Point, r = 0.03, rot: Point = zero) {
    this.put(color, new RoundedBoxGeometry(...size, 1, r), at, rot)
  }

  // Revolve a beveled, optionally hollow profile between two axial stations.
  sleeve(
    c: Color,
    a: number,
    b: number,
    r: number,
    hole = 0,
    bevel = 0.018,
    endRadius = r,
    sides = 36,
  ) {
    const d = Math.min(bevel, (b - a) * 0.35, (Math.min(r, endRadius) - hole) * 0.4)
    const points = [
      [hole, a + d],
      [hole + d, a],
      [r - d, a],
      [r, a + d],
      [endRadius, b - d],
      [endRadius - d, b],
      [hole + d, b],
      [hole, b - d],
      [hole, a + d],
    ].map(([x, y]) => new T.Vector2(x, y))
    this.put(c, new T.LatheGeometry(points, sides), zero, [quarter, 0, 0])
  }
  ring(c: Color, z: number, r: number, width: number) {
    this.put(c, new T.TorusGeometry(r, width, 8, 32), [0, 0, z])
  }
  grip(c: Color, a: number, b: number, r: number, count: number, height = 0.075, width = 0.11) {
    for (let i = 0; i < count; i++) {
      const angle = (tau * i) / count
      this.box(
        c,
        [width, height, b - a],
        [-Math.sin(angle) * r, Math.cos(angle) * r, (a + b) / 2],
        0.022,
        [0, 0, angle],
      )
    }
  }
  thread(a: number, b: number, r: number) {
    this.sleeve(black, a, b, r, 0.245)
    const path = Array.from({ length: 161 }, (_, i) => {
      const angle = (tau * 5 * i) / 160
      return new T.Vector3(
        r * Math.cos(angle),
        r * Math.sin(angle),
        a + 0.035 + ((b - a - 0.07) * i) / 160,
      )
    })
    this.put(rim, new T.TubeGeometry(new T.CatmullRomCurve3(path), 160, 0.031, 6))
  }
  build() {
    const g = new T.Group()
    for (const [color, batch] of this.batches) {
      const geom = mergeGeometries(batch)
      const warm = color === orange || color === amber || color === 0xff6005
      const mat = new T.MeshStandardMaterial({
        toneMapped: !warm,
        color,
        envMapIntensity: warm ? 0.18 : 1,
        metalness: color === metal ? 0.75 : 0.09,
        roughness: color === rubber ? 0.65 : color === metal ? 0.23 : warm ? 0.66 : 0.39,
      })
      g.add(new T.Mesh(geom, mat))
      batch.forEach((b) => b.dispose())
    }
    return g
  }
}

function pipe(part: Part) {
  const m = new Shapes()
  const a = -1.43,
    b = 1.43
  m.sleeve(black, a, b, 0.335, 0.252, 0.009)
  for (let i = 0; i < 4; i++) {
    const stripe = new T.CylinderGeometry(
      0.336,
      0.336,
      b - a - 0.02,
      4,
      1,
      true,
      i * quarter - 0.54,
      0.105,
    )
    m.put(part.mesh === 'ldpe' ? 0x19b68a : blue, stripe, zero, [quarter, 0, 0])
  }
  return m.build()
}

function adapter(male: boolean) {
  const m = new Shapes()
  // The nut faces the pipe on both adapters.
  m.sleeve(black, -0.59, 0.24, 0.468, 0.285)
  m.sleeve(rubber, -0.15, 0.34, 0.478, 0.282)
  m.sleeve(nut, -0.025, 0.78, 0.592, 0.333, 0.047, 0.544)
  m.sleeve(nut, 0.75, 0.94, 0.543, 0.33, 0.038, 0.47)
  m.sleeve(black, 0.925, 0.945, 0.457, 0.327, 0.007)
  m.grip(nut, 0.06, 0.738, 0.572, 12, 0.11, 0.123)
  m.sleeve(black, -0.098, 0.015, 0.627, 0.31, 0.018)
  m.sleeve(blue, -0.139, -0.095, 0.558, 0.31, 0.009)
  m.ring(rubber, -0.168, 0.48, 0.022)
  m.sleeve(nut, -0.44, -0.215, 0.518, 0.297, 0.025, 0.518, 8)
  if (male) {
    m.sleeve(black, -0.54, -0.437, 0.519, 0.288)
    m.thread(-0.98, -0.515, 0.382)
  } else {
    m.sleeve(black, -0.94, -0.46, 0.51, 0.413, 0.024)
    m.sleeve(rim, -0.93, -0.846, 0.543, 0.411)
    m.grip(nut, -0.82, -0.51, 0.503, 16, 0.066, 0.089)
    for (let i = 0; i < 5; i++) m.ring(rubber, -0.89 + 0.081 * i, 0.409, 0.022)
  }
  const group = m.build()
  if (male) group.rotation.y = Math.PI
  return group
}

function header() {
  const group = new T.Group()
  const h = new Shapes()
  h.sleeve(black, -3.82, 3.82, 0.505, 0, 0.075)
  for (const end of [-3.74, 3.74]) {
    h.sleeve(nut, end - 0.095, end + 0.095, 0.548, 0, 0.036)
    h.sleeve(black, end - 0.135, end + 0.135, 0.443, 0, 0.033)
  }
  const rail = h.build()
  rail.rotation.y = quarter
  group.add(rail)
  const inlet = new Shapes()
  inlet.sleeve(black, -1.4, 0.08, 0.477, 0.382, 0.02)
  inlet.sleeve(rubber, -1.38, -1.26, 0.548, 0.385)
  inlet.sleeve(amber, -1.265, -0.68, 0.603, 0.366, 0.05)
  inlet.grip(orange, -1.207, -0.732, 0.599, 12, 0.093, 0.165)
  inlet.sleeve(black, -0.721, -0.42, 0.512, 0.38)
  inlet.ring(rim, -0.6, 0.517, 0.032)
  group.add(inlet.build())
  return group
}

function housing() {
  const m = new Shapes()
  m.sleeve(black, -0.24, 1.06, 0.537, 0.356, 0.055)
  m.sleeve(nut, 0.9, 1.09, 0.553, 0.347, 0.032)
  m.ring(rubber, 1.055, 0.536, 0.026)
  const base = m.build()
  const boss = new Shapes()
  boss.sleeve(black, 0.19, 0.61, 0.575, 0.18, 0.045)
  boss.sleeve(rubber, 0.583, 0.639, 0.554, 0.165)
  boss.sleeve(rim, 0.626, 0.656, 0.48, 0.169)
  const up = boss.build()
  up.rotation.x = -quarter
  up.position.z = 0.39
  base.add(up)
  return base
}

function handle() {
  const m = new Shapes()
  m.sleeve(amber, 0, 0.105, 0.494, 0, 0.03)
  m.sleeve(orange, 0.065, 0.18, 0.503, 0, 0.039)
  const cap = m.build()
  cap.rotation.x = -quarter
  const lever = new Shapes()
  lever.box(orange, [0.245, 0.245, 1.17], [0, 0.238, 0.033], 0.06)
  lever.box(0xff6005, [0.174, 0.04, 1.02], [0, 0.352, 0.033], 0.019)
  lever.box(0xfff3dd, [0.107, 0.014, 0.175], [0, 0.377, 0.412], 0.006)
  const grip = lever.build()
  grip.add(cap)
  return grip
}

function stem() {
  const m = new Shapes()
  m.sleeve(metal, -0.18, 0.21, 0.112, 0, 0.013, 0.112, 8)
  m.sleeve(rubber, -0.103, 0.045, 0.197, 0.1)
  m.ring(black, 0.054, 0.162, 0.018)
  const g = m.build()
  g.rotation.x = -quarter
  return g
}
function seat() {
  const m = new Shapes()
  m.sleeve(0xc9d7e2, -0.075, 0.075, 0.353, 0.214, 0.025)
  m.ring(rubber, -0.021, 0.35, 0.03)
  return m.build()
}
function ball() {
  const m = new Shapes()
  const arc = Array.from({ length: 25 }, (_, i) => {
    const a = -0.932 + (i * 1.864) / 24
    return new T.Vector2(0.348 * Math.cos(a), 0.348 * Math.sin(a))
  })
  arc.push(arc[0])
  m.put(metal, new T.LatheGeometry(arc, 48), zero, [quarter, 0, 0])
  return m.build()
}
function union() {
  const m = new Shapes()
  m.sleeve(black, 1.083, 1.55, 0.509, 0.282, 0.035)
  m.grip(nut, 1.13, 1.504, 0.508, 16, 0.095, 0.115)
  m.sleeve(black, 1.49, 1.595, 0.514, 0.264)
  m.ring(orange, 1.635, 0.405, 0.026)
  m.thread(1.59, 2.05, 0.387)
  return m.build()
}

export const pieceNames = [
  'Handle',
  'Stem',
  'Valve body',
  'Inlet seat',
  'Ball',
  'Outlet seat',
  'Outlet union',
]
function fitting(part: Part) {
  const body = new Shapes()
  const group = new T.Group()
  const m = part.mesh
  if (m === 'wall') {
    body.box(0x4086b0, [3.25, 3.1, 0.28], zero, 0.09)
    body.sleeve(black, -0.18, 0.15, 0.625, 0.32)
  } else if (m === 'pump' || m === 'filter') {
    const c = m === 'pump' ? 0x1f71ad : 0x435065
    body.sleeve(c, -1, 0.21, 1.01, 0, 0.1)
    body.sleeve(nut, -0.91, -0.79, 1.04)
    body.sleeve(nut, 0.03, 0.24, 1.035)
    body.grip(c, -0.72, 0.01, 1.01, 16, 0.11, 0.09)
    body.sleeve(black, 0.18, 0.44, 0.78)
    if (part.ports.left) {
      body.box(black, [3.65, 0.84, 0.52], [0, 0, 0.26], 0.15)
      for (const x of [-1.36, 1.36]) {
        const thread = new Shapes()
        thread.thread(0.48, 1, 0.411)
        const port = thread.build()
        port.position.x = x
        group.add(port)
      }
    } else {
      body.sleeve(black, 0.35, 1, part.size.includes('32') ? 0.73 : 0.62, 0.41)
      body.grip(nut, 0.47, 0.94, part.size.includes('32') ? 0.73 : 0.62, 12)
    }
    for (let i = 0; i < 8; i++) {
      const a = (tau * i) / 8
      body.put(
        metal,
        new T.CylinderGeometry(0.066, 0.066, 0.12, 6),
        [0.89 * Math.sin(a), 0.89 * Math.cos(a), 0.25],
        [quarter, 0, 0],
      )
    }
  } else if (m === 'tank' || m === 'bush') {
    const len = m === 'tank' ? 1 : 0.68
    body.thread(-len, 0.01, 0.43)
    body.sleeve(
      nut,
      -0.18,
      0.17,
      m === 'tank' ? 0.82 : 0.66,
      0.25,
      0.03,
      m === 'tank' ? 0.82 : 0.66,
      8,
    )
    body.sleeve(black, 0.14, len, 0.51, 0.31)
    body.grip(nut, 0.22, len - 0.07, 0.5, 14)
    body.ring(rubber, -0.21, 0.58, 0.055)
  } else if (m === 'offtake' || m === 'valve' || m === 'barb') {
    if (m === 'valve') {
      body.sleeve(black, -1, 1, 0.47, 0.27)
      for (const z of [-0.99, 0.56]) body.grip(nut, z, z + 0.43, 0.48, 12)
    } else {
      body.thread(-1, -0.38, 0.33)
      body.sleeve(nut, -0.49, -0.28, 0.47, 0.21, 0.03, 0.47, 8)
      body.sleeve(black, -0.35, 0.99, 0.22, 0.14)
      for (const z of [0.38, 0.58, 0.78]) body.sleeve(black, z, z + 0.18, 0.298, 0.15, 0.012, 0.21)
    }
    if (m !== 'barb') {
      body.sleeve(black, -0.46, 0.4, 0.524, 0.24)
      body.put(nut, new T.CylinderGeometry(0.36, 0.43, 0.47, 36), [0, 0.42, 0])
      const grip = handle()
      grip.userData = { index: 0, at: [0, 0.64, 0], travel: zero, gate: part.ports.out.valve }
      grip.name = 'Handle ' + part.id
      group.add(grip)
    }
  } else {
    // Each junction uses the same socket profile on its own local axis.
    body.put(black, new T.SphereGeometry(0.48, 28, 20))
    for (const [name, p] of Object.entries(part.ports)) {
      const end = new Shapes()
      const threaded = p.type === 'female'
      const r = m === 'reducer' && name === 'in' ? 0.71 : threaded ? 0.46 : 0.575
      end.sleeve(black, 0.06, 0.96, 0.42, 0.245)
      end.sleeve(nut, 0.39, 1, r, threaded ? 0.32 : 0.3, 0.04, r * 0.92)
      if (!threaded) end.grip(nut, 0.47, 0.91, r, 12, 0.084, 0.13)
      end.ring(threaded ? rim : blue, 0.386, r - 0.045, 0.035)
      const socket = end.build()
      socket.rotation.y =
        name === 'in' ? Math.PI : name === 'branch' || m === 'elbow' ? -quarter : 0
      group.add(socket)
    }
  }
  group.add(body.build())
  return group
}

export function buildModel(part: Part) {
  const group = new T.Group()
  group.rotation.y = (part.turn ?? 0) * quarter
  if (part.mesh === 'pipe' || part.mesh === 'ldpe') {
    const tube = pipe(part)
    const size = part.dimensions?.find((d) => d.unit === 'mm')?.value ?? 20
    tube.scale.x = tube.scale.y = Math.max(0.53, Math.min(1.55, size / 20))
    group.add(tube)
  } else if (part.mesh === 'mta' || part.mesh === 'fta') {
    const model = adapter(part.mesh === 'mta')
    if (part.reverse) model.rotation.y += Math.PI
    if (part.size.startsWith('½')) model.scale.x = model.scale.y = 0.88
    group.add(model)
  } else if (part.mesh !== 'manifold') {
    const model = fitting(part)
    group.add(...[...model.children])
  } else {
    function piece(g: T.Group, index: number, at: Point, travel: Point, gate?: string) {
      g.position.set(...at)
      g.userData = { index, at, travel, gate }
      g.name = pieceNames[index] + (gate ? ' ' + gate : '')
      group.add(g)
    }
    piece(header(), 2, zero, zero)
    for (const o of outlets) {
      const x = (o.number - 2.5) * 1.98,
        gate = part.ports[o.port].valve
      piece(housing(), 2, [x, 0, 0], zero)
      piece(handle(), 0, [x, 0.66, 0.39], [0, 2.65, 0], gate)
      piece(stem(), 1, [x, 0.51, 0.39], [0, 1.5, 0])
      piece(seat(), 3, [x, 0, 0.019], [0, 0, 1.91])
      piece(ball(), 4, [x, 0, 0.39], [0, 0, 2.79], gate)
      piece(seat(), 5, [x, 0, 0.76], [0, 0, 3.7])
      piece(union(), 6, [x, 0, 0], [0, 0, 4.34])
    }
  }
  return group
}
