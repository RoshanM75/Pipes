import { assemble, dimensions, portNames, type Plan, type Row } from './catalog.ts'
import { layout, shapes, type Shape, type Assembly } from './pipelineData.ts'

export const example = 'From 32 mm main → 32 × 25 reducing tee → ball valve → 25 mm pipe.'
export const storageKey = 'pipes.custom.v1'
export const maxParts = 24
const tests: [RegExp, Shape][] = [
  [/off\s*take/i, 'offtake'],
  [/valve/i, 'valve'],
  [/\btee\b/i, 'tee'],
  [/elbow|bend/i, 'elbow'],
  [/barb/i, 'barb'],
  [/female adapter|\bfta\b/i, 'fta'],
  [/male adapter|\bmta\b/i, 'mta'],
  [/bush/i, 'bush'],
  [/reduc|socket/i, 'reducer'],
  [/ldpe/i, 'ldpe'],
  [/pipe|main|hdpe|line/i, 'pipe'],
]
export function notesPlan(notes: string): Plan {
  const tokens = notes
    .split(/\s*(?:→|->|=>|\bto\b|\n|;)\s*/i)
    .map((x) => x.trim())
    .filter(Boolean)
  if (tokens.length < 2) throw Error('Separate at least two parts with arrows or new lines.')
  if (tokens.length > maxParts) throw Error('Review up to ' + maxParts + ' parts at once.')
  const rows = tokens.map((token, i): Row => {
    const mesh = tests.find(([pattern]) => pattern.test(token))?.[1]
    if (!mesh)
      throw Error(
        'Unsupported fitting “' +
          token.slice(0, 60) +
          '”. Choose a supported shape or edit the notes.',
      )
    if (/(?:-\s*\d|\d\s*(?:cm|m\b|feet|ft\b|yd|mil\b|[′']))/i.test(token))
      throw Error('Use positive sizes in mm or inches.')
    const sizes =
      token.match(/(?:\d+\/\d+|\d+(?:\.\d+)?|[½¾¼])\s*(?:mm|inches|inch|in\b|["″])?/gi) ?? []
    const implicitUnit = sizes.length > 0 && !sizes.some((s) => /mm|in|["″]/i.test(s))
    const size =
      sizes.map((s) => s.trim().replace(/"/g, '″')).join(' × ') + (implicitUnit ? ' mm' : '')
    const name = mesh === 'tee' && /reduc/i.test(token) ? 'Reducing tee' : shapes[mesh]
    return {
      id: 'p' + (i + 1),
      mesh,
      size,
      name,
      parent: i ? 'p' + i : '',
      via: 'out',
      fitmentUnconfirmed: implicitUnit || /\?|uncertain|verify/i.test(token),
    }
  })
  return { title: 'Custom pipeline', runs: 1, rows }
}

// A bare first diameter may share the unit of the last diameter (25 × 20 mm).
const measure = String.raw`(?:\d+\/\d+|\d+(?:\.\d+)?|[½¾¼])`
const unit = String.raw`(?:mm|in(?:ch(?:es)?)?|["″])`
const sizePattern = new RegExp(
  '^\\s*(?:' +
    measure +
    '\\s*' +
    unit +
    '?\\s*[x×]\\s*){0,3}' +
    measure +
    '\\s*' +
    unit +
    '\\s*\\??\\s*$',
  'i',
)

export function issues(plan: Plan, allowMissing = false) {
  const errors: string[] = [],
    warnings: string[] = []
  const { rows, title, runs } = plan
  if (!title.trim() || title.length > 80) errors.push('Enter a title up to 80 characters.')
  if (!Number.isInteger(runs) || runs < 1 || runs > 99999)
    errors.push('Runs must be a whole number from 1 to 99,999.')
  if (rows.length < 2 || rows.length > maxParts) errors.push('Use 2–24 parts.')
  const byId = new Map(rows.map((row) => [row.id, row]))
  if (
    byId.size !== rows.length ||
    rows.some((r) => !/^[a-zA-Z][\w-]{0,47}$/.test(r.id) || r.id in Object.prototype)
  )
    errors.push('Parts need unique, valid identifiers.')
  if (rows.filter((r) => !r.parent).length !== 1) errors.push('Choose exactly one inlet.')
  const used = new Set<string>()
  for (const [i, row] of rows.entries()) {
    const key = 'Part ' + (i + 1)
    if (!Object.hasOwn(shapes, row.mesh)) errors.push(key + ' has an unsupported shape.')
    if (!row.name.trim() || row.name.length > 80)
      errors.push(key + ' needs a name (up to 80 characters).')
    const dims = dimensions(row.size)
    if (
      !(allowMissing && row.size === '') &&
      (!dims.length ||
        row.size.length > 60 ||
        !sizePattern.test(row.size) ||
        dims.some((d) => !(d.value > 0 && d.value <= 5000)))
    ) {
      errors.push(key + ' needs a positive size with mm or inch units.')
    }
    if (row.fitmentUnconfirmed || /[?]/.test(row.size)) warnings.push(key + ' · Fitment to verify.')
    if (
      row.mesh === 'tee' &&
      portNames(row).some((p) => !rows.some((q) => q.parent === row.id && q.via === p))
    )
      warnings.push(key + ' · Check branch assignment. Unconnected tee ports are left unused.')
    if (!row.parent) continue
    const parent = byId.get(row.parent)
    if (!parent || !portNames(parent).includes(row.via))
      errors.push(key + ' needs a valid upstream port.')
    const end = row.parent + '.' + row.via
    if (used.has(end)) errors.push(key + ' repeats an occupied outlet. Use a separate tee port.')
    used.add(end)
    const ancestors = new Set([row.id])
    for (let p = parent; p; p = byId.get(p.parent)) {
      if (ancestors.has(p.id)) {
        errors.push(key + ' creates a loop.')
        break
      }
      ancestors.add(p.id)
    }
  }
  if (!errors.length) {
    const data = assemble(plan)
    const at = layout(data, 0)
    const keys = new Set<string>()
    for (const p of data.parts) {
      const key = at[p.id].map((n) => n.toFixed(1)).join(',')
      if (keys.has(key)) errors.push('Parts overlap. Check the selected branches.')
      keys.add(key)
    }
    for (const link of data.links) {
      const a = data.parts.find((p) => p.id === link.from[0])!,
        b = data.parts.find((p) => p.id === link.to[0])!
      const pair = [a.ports[link.from[1]].type, b.ports.in.type].sort().join('/')
      const left = a.dimensions!.at(-1)!,
        right = b.dimensions![0]
      if (
        !['compression/pipe', 'barb/pipe', 'female/male', 'compression/compression'].includes(
          pair,
        ) ||
        (left && right && left.unit === right.unit && left.value !== right.value)
      ) {
        warnings.push(a.name + ' → ' + b.name + ' · Fitment to verify.')
      }
    }
  }
  return { errors: [...new Set(errors)], warnings: [...new Set(warnings)] }
}

export function confirmedAssembly(plan: Plan, allowMissing = false): Assembly {
  const { errors, warnings } = issues(plan, allowMissing)
  if (errors.length) throw Error(errors[0])
  const data = assemble(plan)
  if (warnings.length) {
    data.note = 'Fitment to verify'
  }
  return data
}

export function documentFor(plan: Plan, allowMissing = false) {
  const { title, runs, parts, links, source, anchor } = confirmedAssembly(plan, allowMissing)
  return { version: 1, assembly: { title, runs, source, anchor, parts, links } }
}

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw Error('Expected a pipeline data object.')
  return value as Record<string, unknown>
}
function text(value: unknown) {
  if (typeof value !== 'string') throw Error('Invalid or missing text field in assembly.')
  return value
}
function matching(actual: unknown, expected: unknown): boolean {
  if (typeof expected !== 'object' || !expected) return actual === expected
  if (typeof actual !== 'object' || !actual || Array.isArray(actual) !== Array.isArray(expected))
    return false
  const keys = Object.keys(expected)
  return (
    Object.keys(actual).length === keys.length &&
    keys.every(
      (k) => Object.hasOwn(actual, k) && matching(Reflect.get(actual, k), Reflect.get(expected, k)),
    )
  )
}

// Rebuild the canonical geometry. A file cannot supply executable content,
// installation instructions, external models or arbitrary coordinate systems.
export function readDocument(raw: unknown, allowMissing = false): Plan {
  const doc = object(raw)
  if (doc.version !== 1) throw Error('Unsupported pipelineData.json version. Expected version 1.')
  const a = object(doc.assembly)
  if (
    !Array.isArray(a.parts) ||
    a.parts.length < 2 ||
    a.parts.length > maxParts ||
    !Array.isArray(a.links) ||
    a.links.length !== a.parts.length - 1
  )
    throw Error('Invalid part or connection count.')
  const input = a.parts.map(object)
  const rows = input.map((p): Row => {
    const mesh = text(p.mesh)
    if (!Object.hasOwn(shapes, mesh)) throw Error('Unsupported mesh type: ' + mesh)
    if (p.fitmentUnconfirmed !== undefined && typeof p.fitmentUnconfirmed !== 'boolean')
      throw Error('Invalid fitment status.')
    return {
      id: text(p.id),
      mesh: mesh as Shape,
      name: text(p.name),
      size: text(p.size),
      parent: '',
      via: 'out',
      fitmentUnconfirmed: p.fitmentUnconfirmed === true,
    }
  })
  for (const link of a.links) {
    const { from, to } = object(link)
    if (
      !Array.isArray(from) ||
      !Array.isArray(to) ||
      from.length !== 2 ||
      to.length !== 2 ||
      to[1] !== 'in'
    )
      throw Error('Invalid connection endpoints.')
    const row = rows.find((r) => r.id === to[0])
    if (!row || row.parent || !text(from[0])) throw Error('Unknown or repeated destination port.')
    row.parent = from[0]
    row.via = text(from[1])
  }
  const plan = { title: text(a.title), runs: a.runs as number, rows }
  const data = confirmedAssembly(plan, allowMissing)
  if (a.source !== data.source || a.anchor !== data.anchor) throw Error('Invalid inlet or anchor.')
  for (const part of data.parts) {
    const original = input.find((p) => p.id === part.id)!
    if (!matching(original.ports, part.ports) || !matching(original.dimensions, part.dimensions))
      throw Error('Port or dimension mismatch for ' + part.name + '.')
  }
  return plan
}

export function loadSaved() {
  try {
    const list = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    if (!Array.isArray(list)) throw Error()
    return list.flatMap((item) => {
      try {
        return [readDocument(item)]
      } catch {
        return []
      }
    })
  } catch {
    return []
  }
}
export function download(plan: Plan) {
  const link = document.createElement('a')
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(documentFor(plan), null, 2)], { type: 'application/json' }),
  )
  link.href = url
  link.download = 'pipelineData.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
