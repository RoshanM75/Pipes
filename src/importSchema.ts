import { assemble, dimensions, portNames, type Plan, type Row } from './catalog.ts'
import { layout, shapes, type Shape, type Assembly } from './pipelineData.ts'

export const example = 'From 32 mm main → 32 × 25 reducing tee → ball valve → 25 mm pipe.'
export const storageKey = 'pipes.custom.v1'
export const maxParts = 24
const tests: [RegExp, Shape][] = [
  [/\bmanifold\b/i, 'manifold'],
  [/tank wall/i, 'wall'],
  [/tank connector/i, 'tank'],
  [/\bpump\b/i, 'pump'],
  [/\bfilter\b/i, 'filter'],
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
  if (notes.length > 5000) throw Error('Use up to 5,000 characters.')
  const runs = notes.match(/^\s*(?:runs?\s*[:=]\s*(\d+)|(\d+)\s+runs?)\s*[,;:\n]\s*/i)
  const sourceRuns = runs ? Number(runs[1] ?? runs[2]) : undefined
  const tokens = notes
    .slice(runs?.[0].length ?? 0)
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
    if (/\d\s+\d+\/\d+|\d[½¾¼]|\.\d+\.\d+|\d\s*\/\s*0\b/.test(token))
      throw Error('Enter mixed fractions as decimals and check all sizes.')
    const description = token.replace(/\b4[- ]way\b/gi, '')
    const rawSize =
      description
        .match(/[\d½¾¼][\d.\/½¾¼\sx×″"]*(?:mm|inches|inch|in\b)?/gi)
        ?.map((s) => s.trim())
        .join(' × ') ?? ''
    const sizes =
      description.match(/(?:\d+\/\d+|\d+(?:\.\d+)?|[½¾¼])\s*(?:mm|inches|inch|in\b|["″])?/gi) ?? []
    const implicitUnit = sizes.length > 0 && !sizes.some((s) => /mm|in|["″]/i.test(s))
    const size =
      sizes.map((s) => s.trim().replace(/"/g, '″')).join(' × ') + (implicitUnit ? ' mm' : '')
    const name = mesh === 'tee' && /reduc/i.test(token) ? 'Reducing tee' : shapes[mesh]
    return {
      id: 'p' + (i + 1),
      mesh,
      size,
      rawSize,
      name,
      parent: i ? 'p' + i : '',
      via: 'out',
      fitmentUnconfirmed: implicitUnit || /\?|uncertain|verify/i.test(token),
    }
  })
  rows.forEach((row, i) => {
    if (rows[i - 1]?.mesh === 'manifold') row.via = 'branch-1'
  })
  return { title: 'Custom pipeline', runs: sourceRuns ?? 1, sourceRuns, rows }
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
  if (plan.moduleId !== undefined && !/^[\w-]{1,72}$/.test(plan.moduleId))
    errors.push('Invalid custom module identifier.')
  if (
    plan.sourceRuns !== undefined &&
    (!Number.isInteger(plan.sourceRuns) || plan.sourceRuns < 1 || plan.sourceRuns > 99999)
  )
    errors.push('Invalid source run count.')
  if (
    plan.questions !== undefined &&
    (!Array.isArray(plan.questions) ||
      plan.questions.length > 24 ||
      plan.questions.some((q) => typeof q !== 'string' || !q.trim() || q.length > 250))
  )
    errors.push('Invalid review questions.')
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
    if (row.rawSize !== undefined && (typeof row.rawSize !== 'string' || row.rawSize.length > 160))
      errors.push(key + ' has an invalid source size.')
    if (row.fitmentUnconfirmed !== undefined && typeof row.fitmentUnconfirmed !== 'boolean')
      errors.push(key + ' has an invalid fitment flag.')
    if (row.size === 'Unknown') warnings.push(key + ' · No verified size. Fitment to verify.')
    if (
      ['mta', 'fta', 'manifold', 'barb', 'bush', 'tank', 'offtake'].includes(row.mesh) &&
      !dimensions(row.size).some((d) => d.unit === 'in')
    )
      warnings.push(key + ' · Thread size unknown. Fitment to verify.')
    if (['wall', 'pump', 'filter'].includes(row.mesh) && row.parent)
      errors.push(key + ' must be the supply inlet.')
    if (row.mesh === 'manifold' && !rows.some((q) => q.parent === row.id))
      errors.push(key + ' needs a connected outlet.')
    const dims = dimensions(row.size)
    if (
      row.size !== 'Unknown' &&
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
      ['tee', 'manifold'].includes(row.mesh) &&
      portNames(row).some((p) => !rows.some((q) => q.parent === row.id && q.via === p))
    )
      warnings.push(key + ' · Check branch assignment. Unconnected ports are left unused.')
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
      const atPort = (p: typeof a, port: string) => {
        const thread = ['male', 'female'].includes(p.ports[port].type)
        const list = p.dimensions!.filter((d) => d.unit === (thread ? 'in' : 'mm'))
        if (p.mesh === 'tee' && port === 'out' && list.length === 2) return list[0]
        return port === 'in' ? list[0] : list.at(-1)
      }
      const left = atPort(a, link.from[1]),
        right = atPort(b, 'in')
      if (
        ![
          'compression/pipe',
          'barb/pipe',
          'female/male',
          'compression/compression',
          'wall/wall',
        ].includes(pair) ||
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
  for (const p of data.parts) {
    const n = plan.rows.findIndex((r) => r.id === p.id) + 1
    if (
      warnings.some(
        (w) =>
          w.startsWith('Part ' + n + ' · ') ||
          w.startsWith(p.name + ' → ') ||
          w.includes(' → ' + p.name + ' · '),
      )
    )
      p.fitmentUnconfirmed = true
  }
  if (warnings.length || plan.questions?.length) {
    data.note = 'Fitment to verify'
  }
  return data
}

export function documentFor(plan: Plan, allowMissing = false) {
  const { title, runs, links, source, anchor, parts: model } = confirmedAssembly(plan, allowMissing)
  // Persist only the reviewed uncertainty. Derived warnings are checked again on load.
  const parts = model.map((p, i) => ({
    ...p,
    fitmentUnconfirmed: plan.rows[i].fitmentUnconfirmed === true,
  }))
  return {
    version: 1,
    assembly: {
      title,
      runs,
      source,
      anchor,
      parts,
      links,
      moduleId: plan.moduleId,
      questions: plan.questions,
      sourceRuns: plan.sourceRuns,
    },
  }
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
      rawSize: p.rawSize === undefined ? undefined : text(p.rawSize),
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
  const plan: Plan = {
    title: text(a.title),
    runs: a.runs as number,
    rows,
    moduleId: a.moduleId === undefined ? undefined : text(a.moduleId),
    questions: a.questions as string[] | undefined,
    sourceRuns: a.sourceRuns as number | undefined,
  }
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
    const seen = new Set<string>()
    return list.flatMap((item, i) => {
      try {
        const plan = readDocument(item)
        const id = plan.moduleId ?? 'legacy-' + i
        plan.moduleId = seen.has(id) ? crypto.randomUUID() : id
        seen.add(plan.moduleId)
        return [plan]
      } catch {
        return []
      }
    })
  } catch {
    return []
  }
}
export function identify(plan: Plan, saved: Plan[], editIndex?: number): Plan {
  const keep = editIndex !== undefined ? saved[editIndex]?.moduleId : plan.moduleId
  const duplicate = !!keep && saved.some((p, i) => i !== editIndex && p.moduleId === keep)
  return {
    ...plan,
    moduleId: !keep || duplicate ? crypto.randomUUID() : keep,
    title:
      duplicate && saved.some((p) => p.title === plan.title)
        ? plan.title.slice(0, 72) + ' (copy)'
        : plan.title,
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
