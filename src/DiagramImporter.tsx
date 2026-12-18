import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ChevronUp,
  ChevronDown,
  ArrowRight,
  Box,
  FileJson,
  FileText,
  ImagePlus,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { shapes, type Shape } from './pipelineData'
import { portNames, type Row, type Plan } from './catalog'
import { example, issues, maxParts, notesPlan, readDocument } from './importSchema'
import { parsePipingDiagram, endpoint } from './parsePipingDiagram'
import { preview } from './preview'

const sample = '25 mm HDPE pipe → 25 × 20 mm reducing socket → 20 mm HDPE pipe → 20 mm elbow'
const modes = ['Diagram', 'Text notes', 'JSON import']
export default function DiagramImporter({
  close,
  save,
  existing,
  knownIds,
}: {
  knownIds: string[]
  close: () => void
  save: (p: Plan) => void
  existing?: Plan
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [tab, setTab] = useState(0)
  const [file, setFile] = useState<File>()
  const [image, setImage] = useState('')
  const [pages, setPages] = useState(1)
  const [page, setPage] = useState(1)
  const [notes, setNotes] = useState('')
  const [plan, setPlan] = useState<Plan | undefined>(existing)
  const [draft, setDraft] = useState<{ plan: Plan; origin: string }>()
  const sequence = useRef(0)
  function stop() {
    sequence.current++
    abort.current?.abort()
    setPending(false)
    setError('')
  }
  function replace(next?: File) {
    stop()
    setImage('')
    setPages(1)
    setPage(1)
    setFile(next)
  }
  const [origin, setOrigin] = useState(existing ? 'Saved assembly' : '')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [checked, setChecked] = useState(false)
  const abort = useRef<AbortController | null>(null)
  // Close before unmount so the browser can restore focus to the button that opened Import.
  useLayoutEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => {
      sequence.current++
      abort.current?.abort()
      node.close()
    }
  }, [])
  useEffect(() => {
    if (!file) return
    let active = true
    setImage('')
    setError('')
    setPending(true)
    preview(file, page)
      .then((result) => {
        if (active) {
          setImage(result.image)
          setPages(result.pages)
        }
      })
      .catch((e) => {
        if (active) setError('Could not preview the file. ' + e.message)
      })
      .finally(() => {
        if (active) setPending(false)
      })
    return () => {
      active = false
    }
  }, [file, page])
  const result = plan ? issues(plan) : null
  function edit(p: Plan) {
    setPlan(p)
    setChecked(false)
    setError('')
  }
  function change(id: string, patch: Partial<Row>) {
    if (plan) edit({ ...plan, rows: plan.rows.map((r) => (r.id === id ? { ...r, ...patch } : r)) })
  }
  function move(index: number, direction: number) {
    if (!plan) return
    const rows = plan.rows.slice()
    rows.splice(index + direction, 0, ...rows.splice(index, 1))
    edit({ ...plan, rows })
  }
  function manual() {
    const data = notesPlan('HDPE pipe → HDPE pipe')
    setOrigin('Manual tracing · Choose both shapes and sizes')
    edit(data)
  }
  function add() {
    if (!plan) return
    const rows = plan.rows
    const free = rows
      .slice()
      .reverse()
      .flatMap((r) => portNames(r).map((via) => ({ parent: r.id, via })))
      .find((end) => !rows.some((r) => r.parent === end.parent && r.via === end.via))
    let n = 1
    while (rows.some((r) => r.id === 'p' + n)) n++
    edit({
      ...plan,
      rows: [
        ...rows,
        {
          id: 'p' + n,
          mesh: 'pipe',
          name: 'HDPE pipe',
          size: '',
          parent: free?.parent ?? '',
          via: free?.via ?? 'out',
        },
      ],
    })
  }
  function remove(row: Row) {
    if (plan)
      edit({
        ...plan,
        rows: plan.rows
          .filter((r) => r.id !== row.id)
          .map((r) => (r.parent === row.id ? { ...r, parent: row.parent, via: row.via } : r)),
      })
  }
  async function review(kind: 'demo' | 'live' | 'json', json?: File) {
    const token = ++sequence.current
    setError('')
    setPending(true)
    try {
      let data: Plan
      if (kind === 'json') {
        if (!json || !json.name.toLowerCase().endsWith('.json') || json.size > 500000)
          throw Error('Select a pipelineData.json file under 500 KB.')
        const raw = await json.text()
        if (token !== sequence.current) return
        data = readDocument(JSON.parse(raw))
        setOrigin('Imported JSON · v1')
      } else if (kind === 'live') {
        const controller = new AbortController()
        abort.current = controller
        const timer = setTimeout(() => controller.abort(), 60000)
        try {
          data = await parsePipingDiagram(
            tab === 1 ? { notes } : { image, page },
            controller.signal,
          )
        } finally {
          clearTimeout(timer)
        }
        if (token !== sequence.current) return
        setOrigin('Live result · Verify every part')
      } else {
        data = notesPlan(tab === 1 ? notes : sample)
        if (tab === 0) data.title = 'Sample · Water source to tank'
        setOrigin(tab === 1 ? 'Local text parser' : 'Demo sample · Not extracted from your file')
      }
      edit(data)
      setDraft(undefined)
    } catch (e) {
      if (token !== sequence.current) return
      setError(
        e instanceof DOMException && e.name === 'AbortError'
          ? 'Parsing timed out. Please try again.'
          : e instanceof SyntaxError
            ? 'Invalid JSON. Choose a versioned pipelineData.json file.'
            : (e as Error).message,
      )
    } finally {
      if (token === sequence.current) setPending(false)
    }
  }
  return (
    <dialog className="importer" ref={dialog} onCancel={close} aria-label="Upload Piping Diagram">
      <div className="import-head flex items-center gap-3">
        {plan && !existing && (
          <button
            className="icon"
            aria-label="Back to inputs"
            onClick={() => {
              setDraft({ plan, origin })
              setChecked(false)
              setPlan(undefined)
              setError('')
            }}
          >
            <ArrowLeft />
          </button>
        )}
        <div>
          <h2>{plan ? origin : 'Custom assembly'}</h2>
          <h3>{plan ? 'Review assembly' : 'Upload Piping Diagram'}</h3>
        </div>
        <button className="icon ml-auto" aria-label="Close importer" onClick={close}>
          <X />
        </button>
      </div>
      <div className="import-body">
        {!plan ? (
          <>
            {draft && (
              <button
                className="resume"
                onClick={() => {
                  stop()
                  setOrigin(draft.origin)
                  edit(draft.plan)
                }}
              >
                Resume draft · {draft.plan.title || 'Untitled'}
              </button>
            )}
            <div className="modes">
              {modes.map((label, i) => {
                const Icon = [ImagePlus, FileText, FileJson][i]
                return (
                  <button
                    key={label}
                    aria-pressed={i === tab}
                    onClick={() => {
                      stop()
                      setTab(i)
                      setError('')
                    }}
                  >
                    <Icon size={16} />
                    {label}
                  </button>
                )
              })}
            </div>
            {tab === 0 && (
              <>
                <label className="upload-box">
                  {image ? (
                    <img src={image} alt={'Selected diagram · page ' + page} />
                  ) : (
                    <ImagePlus size={36} />
                  )}
                  <strong>{file ? file.name : 'Choose a photo, sketch, screenshot or PDF'}</strong>
                  <span>JPEG, PNG, WebP or PDF · Up to 25 MB</span>
                  <input
                    type="file"
                    aria-label="Diagram file"
                    accept="image/png,image/jpeg,image/webp,application/pdf"
                    onChange={(e) => {
                      const next = e.target.files?.[0]
                      if (next) replace(next)
                      e.target.value = ''
                    }}
                  />
                </label>
                {file && (
                  <button className="link-button" onClick={() => replace()}>
                    Clear file
                  </button>
                )}
                {pages > 1 && (
                  <label className="page-number">
                    PDF page{' '}
                    <select
                      value={page}
                      onChange={(e) => {
                        stop()
                        setImage('')
                        setPage(+e.target.value)
                      }}
                    >
                      {Array.from({ length: pages }, (_, i) => (
                        <option key={i}>{i + 1}</option>
                      ))}
                    </select>{' '}
                    of {pages}
                  </label>
                )}
                <p className="hint">
                  Demo mode uses a fixed sample assembly. Your file stays in this browser and is not
                  analyzed in demo mode.
                </p>
              </>
            )}
            {tab === 1 && (
              <>
                <label>
                  Describe the parts in flow order
                  <textarea
                    autoFocus
                    placeholder={example}
                    value={notes}
                    maxLength={5000}
                    onChange={(e) => {
                      stop()
                      setNotes(e.target.value)
                    }}
                  />
                </label>
                <button
                  className="link-button"
                  disabled={pending}
                  onClick={() => setNotes(example)}
                >
                  Use example
                </button>
                <p className="hint">
                  Separate parts with arrows or new lines. The local parser recognizes pipes, tees,
                  elbows, valves, manifolds, reducers, tank walls, bushes, barbs and adapters.
                  Assign branches during review.
                </p>
              </>
            )}
            {tab === 2 && (
              <label className="upload-box">
                <FileJson size={36} />
                <strong>Choose pipelineData.json</strong>
                <span>Version 1 · Up to 500 KB</span>
                <input
                  aria-label="Import JSON file"
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) void review('json', f)
                    e.target.value = ''
                  }}
                />
              </label>
            )}
            {tab !== 2 && (
              <p className="hint">
                {endpoint
                  ? 'Send for live parsing shares only your notes or the displayed page with ' +
                    endpoint +
                    ' and its external AI provider. Only send content you have permission to share.'
                  : 'No live parser is configured. Use manual tracing, the sample or local text notes.'}
              </p>
            )}
          </>
        ) : (
          <>
            {tab === 0 && image && (
              <details className="reference" open={origin.startsWith('Manual')}>
                <summary>View selected reference · page {page}</summary>
                <img src={image} alt="Selected page" />
              </details>
            )}
            {!existing && plan.moduleId && knownIds.includes(plan.moduleId) && (
              <p className="warning">
                This module ID already exists. Generating will create a separate copy.
              </p>
            )}
            {plan.questions?.map((q, i) => (
              <p key={i} className="warning">
                Review question · {q}
              </p>
            ))}
            <div className="name-row">
              <label>
                Assembly title
                <input
                  value={plan.title}
                  maxLength={80}
                  onChange={(e) => edit({ ...plan, title: e.target.value })}
                />
              </label>
              <label>
                Runs
                <input
                  type="number"
                  min="1"
                  max="99999"
                  value={plan.runs || ''}
                  onChange={(e) => edit({ ...plan, runs: +e.target.value })}
                />
              </label>
            </div>
            <p className="hint">
              Each part receives flow at its inlet. Choose the upstream part and outlet. Use mm or ″
              for sizes. Choose Unknown if a dimension cannot be verified. Reordering changes guide
              order and keeps port connections.
            </p>
            {plan.sourceRuns !== undefined && (
              <p className="hint">Source runs · {plan.sourceRuns}</p>
            )}
            <details className="connection-map" open>
              <summary>Connections · {plan.rows.filter((r) => r.parent).length} links</summary>
              <div>
                {plan.rows.map((r, i) => {
                  const upstream = plan.rows.findIndex((p) => p.id === r.parent)
                  return (
                    <span key={r.id}>
                      <b>
                        {r.parent ? (upstream < 0 ? '?' : upstream + 1) + ' · ' + r.via : 'Supply'}
                      </b>
                      <ArrowRight size={13} />
                      {i + 1} · in
                    </span>
                  )
                })}
              </div>
            </details>
            {plan.rows.map((r, i) => (
              <div className="edit-row" key={r.id}>
                <div className="row-order">
                  <button
                    aria-label={'Move part ' + (i + 1) + ' up'}
                    disabled={i === 0}
                    onClick={() => move(i, -1)}
                  >
                    <ChevronUp size={15} />
                  </button>
                  <b>{i + 1}</b>
                  <button
                    aria-label={'Move part ' + (i + 1) + ' down'}
                    disabled={i === plan.rows.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <ChevronDown size={15} />
                  </button>
                </div>
                <label>
                  Name
                  <input
                    aria-label={'Part ' + (i + 1) + ' name'}
                    value={r.name}
                    maxLength={80}
                    onChange={(e) => change(r.id, { name: e.target.value })}
                  />
                </label>
                <label>
                  Shape
                  <select
                    aria-label={'Part ' + (i + 1) + ' shape'}
                    value={r.mesh}
                    onChange={(e) => {
                      const mesh = e.target.value as Shape
                      change(r.id, {
                        mesh,
                        name: r.name === shapes[r.mesh as Shape] ? shapes[mesh] : r.name,
                      })
                    }}
                  >
                    {Object.entries(shapes).map(([id, label]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="size-title">
                    Size{' '}
                    <button
                      type="button"
                      onClick={() => change(r.id, { size: r.size === 'Unknown' ? '' : 'Unknown' })}
                    >
                      {r.size === 'Unknown' ? 'Enter size' : 'Unknown'}
                    </button>
                  </span>
                  <input
                    aria-label={'Part ' + (i + 1) + ' size'}
                    className={!r.size ? 'missing' : ''}
                    placeholder="Size required"
                    maxLength={60}
                    value={r.size}
                    onChange={(e) => change(r.id, { size: e.target.value })}
                  />
                  {r.rawSize && <small className="source-size">Source · {r.rawSize}</small>}
                </label>
                <label>
                  Connect from
                  <select
                    aria-label={'Part ' + (i + 1) + ' connection'}
                    value={r.parent ? r.parent + ':' + r.via : ''}
                    onChange={(e) => {
                      const [parent, via = 'out'] = e.target.value.split(':')
                      change(r.id, { parent, via })
                    }}
                  >
                    <option value="">Supply inlet</option>
                    {r.parent &&
                      !plan.rows.some((p) => p.id === r.parent && portNames(p).includes(r.via)) && (
                        <option value={r.parent + ':' + r.via} disabled>
                          Choose another port
                        </option>
                      )}
                    {plan.rows.flatMap((p, j) =>
                      p === r
                        ? []
                        : portNames(p).map((v) => (
                            <option key={p.id + v} value={p.id + ':' + v}>
                              {j + 1}. {p.name} · {v}
                            </option>
                          )),
                    )}
                  </select>
                </label>
                <button
                  className="icon"
                  title="Remove part"
                  aria-label={'Remove part ' + (i + 1)}
                  onClick={() => remove(r)}
                >
                  <Trash2 />
                </button>
              </div>
            ))}
            <button
              className="link-button flex items-center gap-1"
              disabled={plan.rows.length >= maxParts}
              onClick={add}
            >
              <Plus size={16} />
              Add part
            </button>
            {result?.warnings.map((w) => (
              <p key={w} className="warning">
                {w}
              </p>
            ))}
            {result?.errors.map((e) => (
              <p className="problem" key={e}>
                {e}
              </p>
            ))}
          </>
        )}
      </div>
      <div className="import-foot">
        {error && (
          <p role="alert" className="problem">
            {error}
          </p>
        )}
        {pending && <span role="status">Processing…</span>}
        {plan ? (
          <div className="review-confirm">
            <label>
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => setChecked(e.target.checked)}
              />
              I’ve reviewed the sizes, connections and fitment questions.
            </label>
            <button
              className="primary"
              disabled={!checked || !!result?.errors.length}
              onClick={() => {
                try {
                  save(plan)
                } catch (e) {
                  setError((e as Error).message)
                }
              }}
            >
              <Box size={16} />
              {existing ? 'Save changes' : 'Generate assembly'}
            </button>
          </div>
        ) : (
          tab !== 2 && (
            <div className="flex flex-wrap justify-end gap-2">
              {tab === 0 && (
                <button className="secondary" disabled={pending} onClick={manual}>
                  Trace manually
                </button>
              )}
              {endpoint && (
                <button
                  className="secondary"
                  disabled={pending || !(tab === 1 ? notes.trim() : image)}
                  onClick={() => review('live')}
                >
                  Send for live parsing
                </button>
              )}
              <button
                className="primary"
                disabled={pending || (tab === 1 && !notes.trim())}
                onClick={() => review('demo')}
              >
                {tab === 0 ? 'Review demo sample' : 'Parse notes'}
                <ArrowRight size={15} />
              </button>
            </div>
          )
        )}
      </div>
    </dialog>
  )
}
