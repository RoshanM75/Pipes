import type { Feature, Kind, XY } from './workspace.ts'

// Local coordinates are pixels in the 650 × 488 crop of each supplied page render.
export const cropY = [0, 123, 396, 245, 124]
export function feature(
  kind: Kind,
  points: XY[],
  id = crypto.randomUUID() as string,
  name: string = kind,
): Feature {
  return {
    kind,
    points,
    id,
    name,
    from: id + '-a',
    to: id + '-b',
    zone: '',
    notes: '',
    status: 'Planned',
    origin: 'Schematic',
    lengthSource: '',
    elevation: '',
    instance: '',
    part: '',
    gate: '',
    confirmed: false,
    size: kind === 'Female elbow' ? '20 mm × ½″' : kind === 'Female tee' ? '20 × 20 mm × ½″' : '',
  }
}
export function trace(page: number) {
  const all: Feature[] = []
  const put = (kind: Kind, name: string, points: XY[], zone = '') => {
    const f = feature(
      kind,
      points.map(([x, y]) => [x - 102, y - 123]),
      'P' + page + '-' + String(all.length + 1).padStart(2, '0'),
      name,
    )
    f.origin = 'Traced'
    f.zone = zone
    f.notes = 'Approximate trace · verify location and connections'
    all.push(f)
    return f
  }
  // Aerial landmarks common to all four plans. The sketches shift slightly from page to page.
  put('Boundary', 'Approximate site', [
    [201, 316],
    [329, 227],
    [595, 167],
    [648, 322],
    [644, 553],
    [520, 566],
    [355, 530],
    [341, 430],
    [258, 430],
  ])
  const split = page === 4
  const entry = split ? put('Tank', 'Proposed tank connection', [[666, 346]]) : null
  if (entry) entry.notes = 'Proposed only · handwritten arrow on p. 4'
  if (split) {
    const end = put('HDPE main', 'Red-blue main to end', [
      [666, 346],
      [612, 346],
      [493, 351],
      [351, 358],
    ])
    const mid = put('HDPE main', 'Red-black main to middle', [
      [666, 346],
      [609, 353],
      [498, 358],
    ])
    end.from = mid.from = entry!.id
    put(
      'HDPE submain',
      'Central north',
      [
        [484, 352],
        [481, 232],
        [465, 232],
        [472, 331],
      ],
      'S3',
    )
    put(
      'HDPE submain',
      'Central south',
      [
        [488, 357],
        [496, 483],
        [485, 484],
        [490, 547],
      ],
      'S6',
    )
    put(
      'HDPE submain',
      'Eastern middle',
      [
        [498, 350],
        [489, 196],
      ],
      'S1',
    )
    put(
      'HDPE submain',
      'Eastern lower',
      [
        [500, 353],
        [515, 554],
      ],
      'S7',
    )
  } else if (page === 1) {
    put('HDPE main', 'Eastern supply', [
      [595, 169],
      [657, 344],
      [656, 546],
    ])
    put('HDPE main', 'Cross-site main', [
      [656, 348],
      [611, 346],
      [349, 355],
      [342, 245],
    ])
  } else {
    put('HDPE main', 'Parallel distribution', [
      [679, 350],
      [620, 347],
      [354, 355],
      [342, 255],
    ])
    const ends: XY[] = [
      [585, 189],
      [609, 246],
      [625, 298],
      [613, 386],
      [639, 433],
      [638, 483],
      [636, 527],
    ]
    ends.forEach(([x, y], i) =>
      put(
        'HDPE submain',
        'Parallel feed ' + (i + 1),
        [
          [649 + 5 * (i % 4), i < 3 ? 342 : 356],
          [x + 35 - i * 2, y - (i < 3 ? 10 : 0)],
          [x, y],
        ],
        'S' + (i + 1),
      ),
    )
  }
  const rows: XY[][] = [
    [
      [351, 245],
      [588, 186],
      [599, 217],
      [351, 254],
    ],
    [
      [352, 266],
      [600, 231],
      [617, 274],
      [353, 294],
    ],
    [
      [359, 304],
      [624, 284],
      [613, 341],
      [360, 353],
    ],
    [
      [361, 365],
      [612, 354],
      [648, 396],
      [361, 410],
    ],
    [
      [361, 424],
      [645, 409],
      [641, 449],
      [365, 448],
    ],
    [
      [367, 463],
      [640, 463],
      [639, 501],
      [370, 501],
    ],
    [
      [370, 512],
      [638, 512],
      [638, 544],
      [507, 555],
    ],
    [
      [303, 249],
      [328, 243],
      [331, 288],
      [235, 296],
    ],
    [
      [209, 317],
      [334, 304],
      [333, 348],
      [222, 352],
    ],
    [
      [238, 367],
      [338, 363],
      [341, 421],
      [265, 422],
    ],
  ]
  const count = [4, 4, 5, 4, 4, 4, 4, 5, 5, 5]
  const mix = (p: XY, q: XY, t: number): XY => [
    Math.round(p[0] + (q[0] - p[0]) * t),
    Math.round(p[1] + (q[1] - p[1]) * t),
  ]
  rows.forEach(([a, b, c, d], i) => {
    const zone = 'S' + (i + 1),
      left = i < 7
    const edge = left ? b : a
    const center = mix(b, c, 0.5)
    put('Crop area', zone, [a, b, c, d], zone)
    put('HDPE submain', zone + ' header', left ? [a, d] : [b, c], zone)
    if (i === 0 || i === 6 || i === 7 || i === 8 || i === 9)
      put(
        'HDPE submain',
        zone + ' edge',
        i === 6 ? [a, d] : i === 7 ? [a, d] : i < 7 ? [a, [490, 196]] : [edge, d],
        zone,
      )
    for (let k = 0; k < count[i]; k++) {
      const t = k / (count[i] - 1),
        u = mix(a, d, t),
        v = mix(b, c, t)
      if (split && left) {
        if (u[0] < 474)
          put(
            'LDPE lateral',
            zone + ' west ' + (k + 1),
            [u, [475, Math.round(u[1] + (v[1] - u[1]) * 0.43)]],
            zone,
          )
        put(
          'LDPE lateral',
          zone + ' east ' + (k + 1),
          [[Math.max(499, u[0]), Math.round(u[1] + (v[1] - u[1]) * 0.53)], v],
          zone,
        )
      } else put('LDPE lateral', zone + ' lateral ' + (k + 1), [u, v], zone)
    }
    if (page === 1 && i < 7) put('HDPE submain', zone + ' return', [b, c], zone)
    if (i === 0 && page === 1) put('Waypoint', 'Northern corner', [center], zone)
  })
  const balls: XY[][] = [
    [
      [591, 190],
      [618, 250],
      [634, 300],
      [646, 386],
      [649, 427],
      [649, 476],
      [648, 523],
      [335, 270],
      [341, 329],
      [346, 399],
    ],
    [
      [647, 342],
      [656, 342],
      [665, 342],
      [646, 353],
      [656, 354],
      [665, 355],
      [674, 356],
      [336, 345],
      [344, 345],
      [344, 361],
    ],
    [
      [648, 331],
      [659, 331],
      [668, 331],
      [656, 367],
      [664, 367],
      [671, 369],
      [680, 370],
      [336, 345],
      [344, 345],
      [348, 360],
      [619, 346],
      [663, 338],
      [671, 360],
    ],
    [
      [343, 345],
      [347, 358],
      [482, 342],
      [484, 354],
      [491, 369],
      [498, 349],
      [645, 349],
      [663, 374],
      [671, 372],
      [667, 331],
      [665, 355],
    ],
  ]
  const quick: XY[] = [
    [412, 220],
    [599, 168],
    [352, 266],
    [621, 283],
    [360, 330],
    [615, 310],
    [360, 388],
    [612, 390],
    [363, 439],
    [640, 449],
    [368, 485],
    [638, 502],
    [432, 532],
    [638, 544],
    [267, 273],
    [327, 243],
    [209, 333],
    [329, 294],
    [244, 394],
    [339, 421],
    [679, 349],
  ]
  const marks =
    page === 1
      ? [
          quick[0],
          quick[1],
          quick[2],
          quick[4],
          quick[6],
          quick[8],
          quick[10],
          quick[12],
          quick[14],
          quick[15],
          quick[16],
          quick[17],
          quick[18],
          quick[19],
        ]
      : split
        ? ([
            [201, 316],
            [325, 241],
            [347, 245],
            [467, 210],
            [489, 196],
            [581, 180],
            [339, 427],
            [356, 439],
            [479, 427],
            [366, 513],
            [491, 546],
            [514, 554],
            [637, 546],
            [507, 450],
            [646, 381],
            [620, 326],
          ] as XY[])
        : quick.slice(0, page === 2 ? 20 : 21)
  balls[page - 1].forEach((pt, i) => put('Ball valve', 'Ball valve ' + (i + 1), [pt]))
  marks.forEach((pt, i) => put('Quick-action valve', 'Quick-action valve ' + (i + 1), [pt]))
  return all
}
