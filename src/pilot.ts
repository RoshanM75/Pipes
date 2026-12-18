import { feature } from './traces.ts'
import { active, newWork, type XY, type Kind } from './workspace.ts'
import type { Shape } from './pipelineData.ts'

// The station is a schematic. The field is traced in the pixel frame of the enlarged
// Section B sheet, shifted into the composite drawing without georeferencing.
export const sheets = [
  {
    title: 'A · Tank connections',
    name: 'Screenshot 2026-12-18 232153.webp',
    file: './site/plan/station.webp',
    w: 777,
    h: 517,
    notes:
      'The four tank outlines and numbered wall connections are shown together with the pump, sand filter and manifold. The right-hand sketch is a separate view of the service piping.',
  },
  {
    title: 'B · Site mapping',
    name: 'Screenshot 2026-12-18 232213.webp',
    file: './site/plan/site.webp',
    w: 713,
    h: 675,
    notes:
      'The aerial shows the station on the west side, the cross-field main, side headers and lateral connections. The lower sketch supplies the four area colours and fitting legend.',
  },
  {
    title: 'B · Pipe lengths',
    name: '6136470305992546811.webp',
    file: './site/plan/lengths.webp',
    w: 1062,
    h: 583,
    notes:
      'The pink HDPE total is approximate. The eight blue row groups add up to 736 m of LDPE. Their individual lengths are planning allowances, not surveyed distances.',
  },
]
export const hdpeEstimate = 297
export const fieldPoint = ([x, y]: XY): XY => [x + 298, y + 13]
type Area = { id: string; name: string; colour: string; label: XY; polygon: XY[] }
export const fields: Area[] = [
  {
    id: 'B1',
    name: 'Upper left',
    colour: '#f2bd48',
    label: [279, 185],
    polygon: [
      [158, 110],
      [360, 82],
      [412, 267],
      [194, 312],
      [148, 170],
      [168, 164],
    ],
  },
  {
    id: 'B2',
    name: 'Upper right',
    colour: '#ee857c',
    label: [520, 202],
    polygon: [
      [376, 107],
      [437, 73],
      [483, 64],
      [652, 184],
      [637, 300],
      [582, 341],
      [435, 344],
    ],
  },
  {
    id: 'B3',
    name: 'Lower left',
    colour: '#6ec987',
    label: [317, 363],
    polygon: [
      [194, 317],
      [413, 272],
      [449, 539],
      [321, 518],
      [323, 422],
      [220, 427],
    ],
  },
  {
    id: 'B4',
    name: 'Lower right',
    colour: '#60c3df',
    label: [539, 450],
    polygon: [
      [428, 349],
      [568, 344],
      [569, 377],
      [635, 383],
      [641, 560],
      [452, 539],
    ],
  },
]
export const boundary: XY[] = [
  [158, 110],
  [280, 96],
  [355, 80],
  [431, 68],
  [489, 65],
  [655, 183],
  [642, 308],
  [586, 350],
  [587, 384],
  [641, 396],
  [642, 565],
  [310, 519],
  [310, 429],
  [219, 429],
  [128, 172],
  [159, 160],
]
// Listed in drawing order, starting at the top of each coloured area.
// One pair of endpoints per row avoids inventing a constant pitch on a skewed image.
type Group = { area: string; metres: number; rows: [number, number, number, number][] }
export const groups: Group[] = [
  {
    area: 'B1',
    metres: 17,
    rows: [
      [164, 120, 363, 94],
      [167, 137, 366, 107],
      [170, 154, 369, 119],
    ],
  },
  {
    area: 'B1',
    metres: 20,
    rows: [
      [151, 180, 372, 127],
      [155, 195, 376, 137],
      [160, 210, 379, 150],
      [165, 224, 382, 164],
      [170, 240, 386, 178],
      [175, 254, 390, 192],
      [180, 268, 394, 208],
      [185, 281, 398, 222],
      [189, 293, 402, 239],
      [193, 303, 406, 259],
    ],
  },
  {
    area: 'B2',
    metres: 12,
    rows: [
      [380, 114, 505, 83],
      [384, 131, 529, 100],
      [389, 149, 550, 115],
      [393, 166, 570, 130],
      [397, 185, 594, 145],
      [402, 202, 610, 159],
    ],
  },
  {
    area: 'B2',
    metres: 15,
    rows: [
      [406, 222, 636, 177],
      [411, 241, 636, 198],
      [416, 262, 636, 219],
      [421, 282, 636, 239],
      [427, 305, 636, 267],
      [433, 325, 636, 297],
    ],
  },
  {
    area: 'B3',
    metres: 18,
    rows: [
      [198, 320, 410, 280],
      [201, 327, 412, 297],
      [204, 339, 414, 314],
      [208, 352, 417, 329],
      [212, 372, 419, 345],
      [215, 388, 421, 361],
      [218, 404, 423, 380],
      [222, 422, 425, 399],
    ],
  },
  {
    area: 'B3',
    metres: 11,
    rows: [
      [327, 422, 427, 420],
      [327, 440, 430, 438],
      [327, 457, 433, 457],
      [326, 475, 436, 475],
      [326, 492, 439, 492],
      [326, 511, 442, 512],
    ],
  },
  {
    area: 'B4',
    metres: 11,
    rows: [
      [430, 356, 566, 346],
      [433, 378, 567, 369],
    ],
  },
  {
    area: 'B4',
    metres: 13,
    rows: [
      [435, 397, 629, 397],
      [438, 419, 630, 419],
      [441, 441, 631, 442],
      [444, 463, 631, 464],
      [447, 485, 632, 487],
      [450, 508, 632, 512],
      [453, 528, 633, 537],
    ],
  },
]
export const groupTotal = (g: Group) => g.rows.length * g.metres
export const ldpeTotal = (id?: string) =>
  groups.filter((g) => !id || g.area === id).reduce((n, g) => n + groupTotal(g), 0)
export type Device = {
  id: string
  name: string
  xy: XY
  kind: Kind
  note: string
  mesh?: Shape
  size?: string
}
export const devices: Device[] = [
  {
    id: 'source',
    name: 'Water source',
    xy: [40, 113],
    kind: 'Waypoint',
    note: 'Section A starts with 25 mm HDPE. Supply pressure and source elevation are not specified.',
    mesh: 'pipe',
    size: '25 mm',
  },
  {
    id: 'socket',
    name: 'Reducing socket',
    xy: [40, 193],
    kind: 'Reducing socket',
    note: 'Reduces the source line from 25 mm to 20 mm before the inlet bend.',
    mesh: 'reducer',
    size: '25 × 20 mm',
  },
  {
    id: 'bend',
    name: 'Inlet elbow',
    xy: [40, 263],
    kind: 'HDPE elbow',
    note: 'The 20 mm elbow turns the supply toward the lower-left tank.',
    mesh: 'elbow',
    size: '20 mm',
  },
  {
    id: 'T1',
    name: 'Tank 1',
    xy: [135, 263],
    kind: 'Tank',
    note: 'Lower left. Connection 1 receives the reduced inlet. Connection 2 links up to the upper-left tank at 3.',
    mesh: 'tank',
  },
  {
    id: 'T2',
    name: 'Tank 2',
    xy: [135, 126],
    kind: 'Tank',
    note: 'Upper left. The link at 3 comes from Tank 1. The horizontal link joins 4 to 5 on Tank 3.',
    mesh: 'tank',
  },
  {
    id: 'T3',
    name: 'Tank 3',
    xy: [279, 126],
    kind: 'Tank',
    note: 'Upper right. Connection 5 faces Tank 2. Connection 6 links down to Tank 4 at 7.',
    mesh: 'tank',
  },
  {
    id: 'T4',
    name: 'Tank 4',
    xy: [279, 263],
    kind: 'Tank',
    note: 'Lower right. The top link comes from Tank 3. The right and bottom ports serve sediment cleaning, pump feed and overflow. Verify the closely spaced 8–10 labels before fabrication.',
    mesh: 'tank',
  },
  {
    id: 'pump',
    name: 'Water pump',
    xy: [268, 371],
    kind: 'Pump',
    note: 'Between Tank 4 and the sand filter. The drawing shows connections on both sides. Confirm pump type, duty, adapters and thread sizes.',
    mesh: 'pump',
  },
  {
    id: 'sand',
    name: 'Sand filter',
    xy: [268, 454],
    kind: 'Filter',
    note: 'Normal path from the pump to the manifold. The side branch is marked backwash. Confirm the actual valve head and port arrangement.',
    mesh: 'filter',
  },
  {
    id: 'manifold',
    name: 'Manifold',
    xy: [268, 540],
    kind: 'Manifold',
    note: 'The sketch ends at a female-thread manifold. The four-way model is the catalog example. Confirm inlet thread, outlet count and assignment to each field header.',
    mesh: 'manifold',
  },
  {
    id: 'drain',
    name: 'Sediment junction',
    xy: [367, 263],
    kind: 'Junction',
    note: 'The side line is marked for cleaning sediment. Confirm isolation and discharge details. It is separate from the crop supply.',
    mesh: 'tee',
  },
  {
    id: 'overflow',
    name: 'Overflow junction',
    xy: [367, 327],
    kind: 'Junction',
    note: 'The line from the second bottom port meets the service line here in the schematic. Verify the junction on site.',
    mesh: 'tee',
  },
  {
    id: 'discharge',
    name: 'Service outlet',
    xy: [394, 263],
    kind: 'Waypoint',
    note: 'Open end in the drawing. The final discharge location and operating arrangements are unconfirmed.',
  },
  {
    id: 'entry',
    name: 'Field inlet',
    xy: fieldPoint([181, 311]),
    kind: 'Waypoint',
    note: 'The aerial shows the tank station beside the western edge. The exact line from the manifold and its outlet assignments are unresolved.',
  },
  {
    id: 'west',
    name: 'West junction',
    xy: fieldPoint([195, 309]),
    kind: 'Junction',
    note: 'Upper-left and lower-left headers meet the west side of the main. Verify the tee arrangement.',
    mesh: 'tee',
  },
  {
    id: 'centre',
    name: 'Central junction',
    xy: fieldPoint([418, 268]),
    kind: 'Junction',
    note: 'The main reaches the central spine. The precise separation of the parallel lines and valve assignments need a site check.',
    mesh: 'tee',
  },
]
export type Run = {
  id: string
  name: string
  from: string
  to: string
  points: XY[]
  note: string
  role: 'station' | 'service' | 'link' | 'main' | 'header' | 'far' | 'lateral'
  zone?: string
  metres?: number
  size?: string
}
export const runs: Run[] = []
const points = new Map(devices.map((d) => [d.id, d.xy]))
function connect(
  id: string,
  name: string,
  from: string,
  to: string,
  role: Run['role'],
  note: string,
  via: XY[] = [],
  zone?: string,
  metres?: number,
  size?: string,
) {
  runs.push({
    id,
    name,
    from,
    to,
    role,
    note,
    zone,
    metres,
    size,
    points: [points.get(from)!, ...via, points.get(to)!],
  })
}
connect(
  'supply',
  'Source pipe',
  'source',
  'socket',
  'station',
  '25 mm HDPE to the reducing socket.',
  [],
  undefined,
  undefined,
  '25 mm',
)
connect(
  'reduced',
  'Reduced supply',
  'socket',
  'bend',
  'station',
  '20 mm HDPE between the reducer and elbow.',
  [],
  undefined,
  undefined,
  '20 mm',
)
connect(
  'inlet',
  'Tank inlet',
  'bend',
  'T1',
  'station',
  'Elbow to inlet 1 through the marked adapter. Check the tank wall connection.',
  [],
  undefined,
  undefined,
  '20 mm',
)
connect(
  'bridge-1',
  'Tank link 2–3',
  'T1',
  'T2',
  'station',
  'Lower left to upper left. Check both wall seals and adapters.',
)
connect(
  'bridge-2',
  'Tank link 4–5',
  'T2',
  'T3',
  'station',
  'Horizontal connection across the upper pair. Check the connecting pipe and tank outlets.',
)
connect(
  'bridge-3',
  'Tank link 6–7',
  'T3',
  'T4',
  'station',
  'Upper right to lower right. The tank bank is linked. Water levels and net flow directions are unknown.',
)
connect(
  'suction',
  'Pump feed',
  'T4',
  'pump',
  'station',
  'Bottom outlet of Tank 4 to the pump. Check port 9 and the inlet adapter.',
  [[268, 315]],
)
connect(
  'pressure',
  'Pump discharge',
  'pump',
  'sand',
  'station',
  'Pump discharge to sand filter inlet. Check the pump outlet and filter adapter sizes.',
)
connect(
  'filtered',
  'Filtered supply',
  'sand',
  'manifold',
  'station',
  'Filter outlet to manifold. Confirm the male adapter and female thread before selecting a size.',
)
connect(
  'sediment',
  'Sediment cleaning',
  'T4',
  'drain',
  'service',
  'Side port marked for cleaning sediment. The discharge destination is open on the drawing.',
)
connect(
  'overflow-line',
  'Tank overflow',
  'T4',
  'overflow',
  'service',
  'Second bottom outlet on Tank 4. Verify port 10 and the shared service junction.',
  [
    [290, 310],
    [290, 327],
  ],
)
connect(
  'wash',
  'Filter backwash',
  'sand',
  'overflow',
  'service',
  'The backwash branch joins the service line in the sketch. The inset also shows a tee and a separate drip note. Confirm routing before use.',
  [[367, 454]],
)
connect(
  'service',
  'Service branch',
  'overflow',
  'drain',
  'service',
  'Shown separately from the normal supply. Flow direction and protection are unverified.',
)
connect(
  'out',
  'Discharge end',
  'drain',
  'discharge',
  'service',
  'The drawing does not identify a final disposal point.',
)
connect(
  'handoff',
  'Manifold to field',
  'manifold',
  'entry',
  'link',
  'Provisional link between the two sheets. Outlet mapping, length, alignment, size and valves need verification. No length is assigned.',
  [
    [390, 540],
    [441, 470],
    [441, 324],
  ],
)
connect(
  'approach',
  'West inlet run',
  'entry',
  'west',
  'main',
  'Approximate entry point from the Section B aerial.',
)
connect(
  'cross',
  'Cross-field main',
  'west',
  'centre',
  'main',
  'HDPE main along the boundary of the two western blocks. The sheet gives a field total only.',
)
export const junctions = new Map<string, XY>()
const tap = (id: string, xy: XY) => {
  const p = fieldPoint(xy)
  points.set(id, p)
  junctions.set(id, p)
}
// Split each header at its LDPE connections so adjacent runs share an endpoint ID.
// Far headers are drawn in the aerial. Their ends are deliberately left unassigned.
for (const field of fields) {
  const zone = field.id
  let n = 0
  let previous = zone === 'B1' || zone === 'B3' ? 'west' : 'centre'
  const rows = groups
    .filter((g) => g.area === zone)
    .flatMap((g) => g.rows.map((row) => ({ row, metres: g.metres })))
  const reverse = zone === 'B1' || zone === 'B2'
  let prevFar = ''
  for (const i of rows.keys()) {
    const index = reverse ? rows.length - 1 - i : i
    const {
      row: [x, y, xx, yy],
      metres,
    } = rows[index]
    const id = zone + '-' + String(index + 1).padStart(2, '0')
    const near = id + '-in',
      far = id + '-out'
    tap(near, [x, y])
    tap(far, [xx, yy])
    const via: XY[] =
      zone === 'B3' && index === 8
        ? [
            [223, 427],
            [326, 427],
          ]
        : zone === 'B1' && index === 2
          ? [
              [148, 170],
              [171, 164],
            ]
          : []
    if (zone === 'B2' && i === 0) via.push([424, 316])
    connect(
      'H-' + id,
      zone + ' supply header ' + ++n,
      previous,
      near,
      'header',
      'Traced edge feed. Verify take-off positions and valve locations.',
      via.map(fieldPoint),
      zone,
    )
    connect(
      id,
      zone + ' · Lateral ' + (index + 1),
      near,
      far,
      'lateral',
      'Length from the blue row group. Confirm the actual route and both end fittings.',
      [],
      zone,
      metres,
    )
    if (prevFar && !(zone === 'B2' && index === 5)) {
      const jog: XY[] =
        zone === 'B4' && index === 2
          ? [
              [569, 379],
              [629, 382],
            ]
          : []
      connect(
        'F-' + id,
        zone + ' opposite header ' + n,
        prevFar,
        far,
        'far',
        'Opposite edge shown on the aerial. Check whether this run is a flush line and verify its termination.',
        jog.map(fieldPoint),
        zone,
      )
    }
    previous = near
    prevFar = far
  }
}
// Endpoint symbols are inferred from header continuity, not a verified fitting count.
export function isTerminal(r: Run, far: boolean) {
  const edges = runs
    .filter((other) => other.role === (far ? 'far' : 'header'))
    .filter((other) => [other.from, other.to].includes(far ? r.to : r.from))
  return edges.length < 2
}
export const findNode = (id: string) => devices.find((d) => d.id === id)
export const findRun = (id: string) => runs.find((d) => d.id === id)
export const titleOf = (id: string) => findNode(id)?.name ?? findRun(id)?.name ?? id
export function upstream(id: string) {
  const result = new Set<string>()
  const chosen = findRun(id)
  if (chosen) result.add(id)
  let key = chosen?.role === 'far' ? '' : (chosen?.from ?? id)
  while (key && !result.has(key)) {
    result.add(key)
    const run = runs.find((r) => r.to === key && r.role !== 'far' && r.role !== 'service')
    if (!run) break
    result.add(run.id)
    key = run.from
  }
  return result
}
export function pilotProject() {
  const p = newWork('Irrigation pilot · A + B')
  const l = active(p)
  l.name = 'Tank station and field'
  l.labels = false
  const scale = ([x, y]: XY): XY => [x * 0.64, 45 + y * 0.64]
  const perimeter = feature(
    'Boundary',
    boundary.map(fieldPoint).map(scale),
    'perimeter',
    'Section B outline',
  )
  perimeter.origin = 'Traced'
  l.features.push(perimeter)
  p.job.notes =
    'Reference plan only. The station and field use different scales. Check the proposed manifold link, header connections, sizes and field lengths before accepting any runs. Section B estimates ≈297 m HDPE and ≈736 m LDPE. Based on ' +
    sheets.map((s) => s.name).join(', ')
  for (const f of fields) {
    const item = feature(
      'Crop area',
      f.polygon.map(fieldPoint).map(scale),
      f.id,
      f.id + ' · ' + f.name,
    )
    item.zone = f.id
    item.origin = 'Traced'
    l.features.push(item)
  }
  for (const d of devices) {
    const item = feature(d.kind, [scale(d.xy)], d.id, d.name)
    item.notes = d.note
    item.size = d.size ?? ''
    l.features.push(item)
  }
  for (const r of runs) {
    const kind = r.role === 'lateral' ? 'LDPE lateral' : r.zone ? 'HDPE submain' : 'HDPE main'
    const item = feature(kind, r.points.map(scale), r.id, r.name)
    item.from = r.from
    item.to = r.to
    item.zone = r.zone ?? ''
    item.size = r.size ?? ''
    item.origin = r.zone || r.role === 'main' ? 'Traced' : 'Schematic'
    item.notes = (r.metres ? 'Planned allowance ' + r.metres + ' m. ' : '') + r.note
    l.features.push(item)
  }
  return p
}
