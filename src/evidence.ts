import { area, active, type Work, type Attachment } from './workspace.ts'
import { amount } from './purchasing.ts'

export type Target = { kind: 'map' | 'stock'; container: string; target: string }
export type Match = { label: string; size: string; count: number }
export type Photo = Target & { project: string; created: string; caption: string; match?: Match }
export function targetName(p: Work, link: Target) {
  if (link.kind === 'map') {
    const feature = p.job.layouts
      .find((l) => l.id === link.container)
      ?.features.find((f) => f.id === link.target && !area(f))
    if (feature) return feature.name || feature.kind
  } else if (link.kind === 'stock' && p.job.stock.id === link.container) {
    const row = p.job.stock.rows.find((r) => r.id === link.target)
    if (row) return row.name || 'Field count'
  }
}
export function requireTarget(p: Work, link: Target) {
  if ((link.kind === 'map' && active(p).id !== link.container) || !targetName(p, link))
    throw Error('Select a current count or map feature in this project.')
}
export function validateFile(p: Work, f: Attachment) {
  const m = f.photo
  if (f.missing !== undefined && typeof f.missing !== 'boolean')
    throw Error('Invalid file reference')
  if (m === undefined) return
  // An attachment with a deleted target remains available for relinking.
  if (
    !m ||
    m.project !== p.id ||
    !['stock', 'map'].includes(m.kind) ||
    typeof m.caption !== 'string' ||
    m.caption.length > 1000 ||
    ![m.target, m.container, m.created].every((v) => typeof v === 'string' && v.trim()) ||
    !Number.isFinite(Date.parse(m.created))
  )
    throw Error('Invalid photo reference')
  if (m.match !== undefined) {
    const v = m.match
    if (
      !v ||
      typeof v.label !== 'string' ||
      !v.label.trim() ||
      typeof v.size !== 'string' ||
      !v.size.trim() ||
      typeof v.count !== 'number' ||
      !amount(v.count, 'pcs', true)
    )
      throw Error('Invalid photo observation')
  }
}
export function targets(p: Work) {
  const l = active(p)
  return [
    ...l.features
      .filter((f) => !area(f))
      .map((f) => ({ kind: 'map' as const, container: l.id, target: f.id })),
    ...p.job.stock.rows.map((r) => ({
      kind: 'stock' as const,
      container: p.job.stock.id,
      target: r.id,
    })),
  ]
}
export function saveFile(p: Work, f: Attachment, previous?: Attachment): Work {
  validateFile(p, f)
  if (!f.photo || (previous && !p.job.files.includes(previous)))
    throw Error('Select a photo from this project.')
  if (!previous || !previous.missing || f.photo !== previous.photo) requireTarget(p, f.photo)
  const files = previous ? p.job.files.map((x) => (x === previous ? f : x)) : [...p.job.files, f]
  return { ...p, job: { ...p.job, files } }
}
