import test from 'node:test'
import assert from 'node:assert/strict'
import { newWork, active, backup, duplicate, restore } from '../src/workspace.ts'
import { saveFile, targetName } from '../src/evidence.ts'
import { feature } from '../src/traces.ts'
import { join } from '../src/purchasing.ts'

test('photos follow project copies, remain local after restore and survive orphaning', () => {
  let p = newWork('Field')
  const l = active(p)
  l.features = [feature('Female elbow', [[1, 1]], 'elbow', 'Pump side')]
  p.job.stock.rows.push({
    id: 'stock',
    name: 'Yard',
    file: 'Field',
    sku: '',
    quantity: null,
    accepted: false,
    combined: false,
    page: 0,
  })
  const photo = {
    project: p.id,
    kind: 'map',
    target: 'elbow',
    container: l.id,
    created: new Date().toISOString(),
    caption: 'Check thread',
  }
  const file = { id: 'file', name: 'site.webp', photo }
  assert.throws(() => saveFile(p, { ...file, photo: { ...photo, project: 'elsewhere' } }))
  assert.throws(() => saveFile(p, { ...file, photo: { ...photo, container: 'elsewhere' } }))
  assert.throws(() => saveFile(p, { ...file, photo: { ...photo, target: 'missing' } }))
  assert.throws(() =>
    saveFile(p, {
      ...file,
      photo: { ...photo, match: { label: 'Fitting', size: '20 mm', count: 0.5 } },
    }),
  )
  p = saveFile(p, file)
  p = saveFile(p, {
    ...file,
    id: 'count',
    photo: { ...photo, kind: 'stock', target: 'stock', container: p.job.stock.id },
  })
  const another = duplicate(p)
  assert.equal(another.job.files[0].photo.project, another.id)
  assert.equal(targetName(another, another.job.files[1].photo), 'Yard')
  const shared = join(p, { active: p.id, projects: [p], version: 1 })
  assert.equal(targetName(shared, shared.job.files[1].photo), 'Yard')
  l.features = []
  const restored = restore(backup(p))
  assert.equal(restored.job.files.length, 2)
  assert.equal(targetName(restored, restored.job.files[0].photo), undefined)
  assert.equal(targetName(restored, restored.job.files[1].photo), 'Yard')
  assert.ok(restored.job.files.every((f) => f.missing))
})
