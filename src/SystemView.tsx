import { protectHistory } from './purchasing'
import { PlanOverview } from './PlanOverview'
import { pilotProject } from './pilot'
import { Breakdown } from './Breakdown'
import { useRef, useState, useEffect, useImperativeHandle, type Ref } from 'react'
import {
  ArrowRight,
  Check,
  Plus,
  X,
  Trash2,
  Network,
  FileUp,
  FolderOpen,
  Map as PlanIcon,
} from 'lucide-react'
import { useAssembly } from './AssemblyContext'
import { type Plan } from './catalog'
import type { Valves } from './pipelineData'
import {
  install,
  applyVariant,
  components,
  ends,
  resolve,
  estimate,
  route,
  isPipe,
  type Installed,
  type Selection,
  type Inputs,
  projectKey,
  numeric,
} from './system'
import './system.css'
import { path } from './routing'
import { active, line, loadBook, newWork, live, type Book, type Work } from './workspace'
import { Projects } from './Projects'
import { Capture } from './Records'

function Input({
  label,
  value,
  change,
  kind = 'positive',
}: {
  label: string
  value?: string
  change: (value: string) => void
  kind?: Parameters<typeof numeric>[1]
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        step="any"
        min={kind === 'signed' ? undefined : 0}
        placeholder="—"
        value={value ?? ''}
        aria-invalid={!!value && numeric(value, kind) === undefined}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  )
}
function Instance({ item, update }: { item: Installed; update: (item: Installed) => void }) {
  const [backup, setBackup] = useState(item.backup)
  const [normal, setNormal] = useState(item.normal)
  const data = resolve(item),
    terminals = ends(data)
  return (
    <>
      {data.note && <p className="warning">{data.note}</p>}
      {!item.custom && [2, 3, 5].includes(item.index) && (
        <div className="install-options">
          {item.index === 3 && (
            <label>
              Installed port
              <select
                value={normal ? 'normal' : 'wash'}
                onChange={(e) => setNormal(e.target.value === 'normal')}
              >
                <option value="wash">Backwash</option>
                <option value="normal">Normal flow</option>
              </select>
            </label>
          )}
          <label>
            Installed variant
            <select value={backup ? 'b' : 'a'} onChange={(e) => setBackup(e.target.value === 'b')}>
              <option value="a">{item.index === 5 ? 'Option A · Valve' : 'Preferred'}</option>
              <option value="b">{item.index === 5 ? 'Option B · Adapter' : 'Backup'}</option>
            </select>
          </label>
          <button
            className="primary"
            disabled={backup === item.backup && normal === item.normal}
            onClick={() => update(applyVariant(item, backup, normal))}
          >
            Apply variant
          </button>
        </div>
      )}
      {terminals.length > 1 && (
        <label>
          Route to outlet
          <select
            value={item.terminal}
            onChange={(e) => update({ ...item, terminal: e.target.value, checked: false })}
          >
            <option value="">Choose one path</option>
            {terminals.map((p, i) => {
              const edge = data.links.find((l) => l.to[0] === p.id)
              return (
                <option key={p.id} value={p.id}>
                  {i + 1}. {p.name} · {p.size} ({edge?.from[1]})
                </option>
              )
            })}
          </select>
        </label>
      )}
      <div className="installed-gates">
        {Object.keys(item.valves).map((key, i) => (
          <label key={key}>
            <input
              type="checkbox"
              checked={item.valves[key]}
              onChange={(e) =>
                update({ ...item, valves: { ...item.valves, [key]: e.target.checked } })
              }
            />
            {
              data.parts.find((p) => Object.values(p.ports).some((port) => port.valve === key))
                ?.name
            }{' '}
            {i + 1} open
          </label>
        ))}
      </div>
      <label className="field-check">
        <input
          type="checkbox"
          checked={item.checked}
          onChange={(e) => update({ ...item, checked: e.target.checked })}
        />
        I checked the installed fittings and sizes on site
      </label>
    </>
  )
}
function start() {
  try {
    return loadBook(localStorage.getItem(projectKey))
  } catch {
    return null
  }
}
export type SystemActions = { add: () => void }
export function SystemView({
  ref,
  current,
  custom,
  valves,
  pause,
  onImport,
}: {
  ref: Ref<SystemActions>
  current: Selection
  custom?: Plan
  valves: Valves
  pause: () => void
  onImport: () => void
}) {
  const { pipeline } = useAssembly()
  const [book, setBook] = useState(start)
  const latest = useRef(book)
  const disk = useRef<string | null | undefined>(undefined)
  if (disk.current === undefined && book)
    try {
      disk.current = localStorage.getItem(projectKey)
    } catch {}
  const [overview, setOverview] = useState(false)
  const [workspace, setWorkspace] = useState(-1)
  const [target, focus] = useState({ id: '', tab: 0 })
  function locate(tab: number, id = '') {
    dialog.current?.close()
    focus({ id, tab })
    setWorkspace(tab)
  }
  const [problem, setProblem] = useState('')
  const [selected, setSelected] = useState('')
  const [tab, show] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const project = book?.projects.find((p) => p.id === book.active)
  const items = project?.items ?? []
  const item = items.find((i) => i.id === selected) ?? items.at(-1)
  const costs = estimate(items)
  function store(next: Book) {
    try {
      const stored = localStorage.getItem(projectKey)
      if (stored !== disk.current || latest.current !== book) {
        const fresh = loadBook(stored)
        disk.current = stored
        latest.current = fresh
        setBook(fresh)
        setProblem('Changes detected. Current balances reloaded. Review before retrying.')
        return false
      }
      if (book) protectHistory(book, next)
      const text = JSON.stringify(next)
      loadBook(text)
      localStorage.setItem(projectKey, text)
      latest.current = next
      disk.current = text
      setBook(next)
      setProblem('')
      return true
    } catch (error) {
      setProblem('Could not save. ' + (error as Error).message)
      return false
    }
  }
  function change(patch: Partial<Work>) {
    if (project && book)
      store({
        ...book,
        projects: book.projects.map((p) => (p === project ? { ...p, ...patch } : p)),
      })
  }
  function update(newItem: Installed) {
    if (!project) return
    const old = items.find((i) => i.id === newItem.id)
    const l = active(project)
    const features = l.features.map((f) =>
      f.instance === newItem.id &&
      line(f) &&
      old?.inputs[f.part]?.length !== newItem.inputs[f.part]?.length
        ? { ...f, lengthSource: 'System input' }
        : f,
    )
    const changed = features.some((f, i) => f !== l.features[i])
    change({
      items: items.map((i) => (i.id === newItem.id ? newItem : i)),
      job: changed
        ? {
            ...project.job,
            layouts: project.job.layouts.map((x) =>
              x === l ? { ...l, features, rev: l.rev + 1 } : x,
            ),
          }
        : project.job,
    })
  }
  function open(mode = 0, id = '') {
    pause()
    setSelected(id)
    show(mode)
    dialog.current?.showModal()
  }
  function add() {
    if (project) {
      const next = install(current, valves, custom)
      change({ items: [...items, next] })
      setSelected(next.id)
    }
    if (!dialog.current?.open) open()
  }
  useImperativeHandle(ref, () => ({ add }))
  useEffect(() => {
    const node = dialog.current
    return () => node?.close()
  }, [])
  return (
    <>
      <nav className="planner-nav" aria-label="Irrigation planner">
        <button
          aria-label="Plan Overview"
          aria-haspopup="dialog"
          onClick={() => {
            pause()
            setOverview(true)
          }}
        >
          <PlanIcon size={19} />
          <span>
            Plan Overview<small>Tanks &amp; field network</small>
          </span>
        </button>
        <button
          aria-label="Projects"
          aria-haspopup="dialog"
          onClick={() => {
            pause()
            if (book) locate(0)
            else open()
          }}
        >
          <FolderOpen size={19} />
          <span>
            Projects<small>Site plans &amp; reports</small>
          </span>
        </button>
        <button aria-label="System View" aria-haspopup="dialog" onClick={() => open()}>
          <Network size={19} />
          <span>
            System View<small>Costs &amp; hydraulics</small>
          </span>
        </button>
        <button aria-label="Import" aria-haspopup="dialog" onClick={onImport}>
          <FileUp size={19} />
          <span>
            Import<small>Image, PDF or notes</small>
          </span>
        </button>
      </nav>
      {overview && (
        <PlanOverview
          project={project}
          error={problem}
          close={() => setOverview(false)}
          system={() => {
            setOverview(false)
            open()
          }}
          edit={(id) => {
            setOverview(false)
            locate(2, id)
          }}
          create={(id) => {
            if (!book) return
            const copy = pilotProject()
            if (store({ ...book, active: copy.id, projects: [...book.projects, copy] })) {
              setOverview(false)
              locate(2, id)
            }
          }}
        />
      )}
      {book && workspace >= 0 && (
        <Projects
          conflict={problem}
          target={target}
          initial={workspace}
          book={book}
          store={store}
          system={open}
          close={() => setWorkspace(-1)}
        />
      )}
      <dialog ref={dialog} className="importer system" aria-label="System View">
        <div className="import-head flex items-center gap-2">
          <div>
            <h2>System View · Saved on this device</h2>
            <h3>{project?.name || 'Project'}</h3>
          </div>
          <button
            className="icon ml-auto"
            aria-label="Close system"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        {problem && (
          <p role="alert" className="problem">
            {problem}
          </p>
        )}
        {!project || !book ? (
          <p className="problem">
            Stored projects could not be read. Existing data has been left untouched.
          </p>
        ) : (
          <div className="import-body">
            <div className="project-tools">
              <label>
                Project
                <select
                  value={book.active}
                  onChange={(e) => store({ ...book, active: e.target.value })}
                >
                  {book.projects
                    .filter((p) => !p.job.archived)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name || 'Project'}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Project name
                <input
                  maxLength={60}
                  value={project.name}
                  onChange={(e) => change({ name: e.target.value })}
                />
              </label>
              <button
                className="secondary"
                onClick={() => {
                  const p = newWork('System ' + (book.projects.length + 1))
                  store({ ...book, active: p.id, projects: [...book.projects, p] })
                  show(0)
                }}
              >
                <Plus size={14} />
                New project
              </button>
            </div>
            <div className="job-row system-link">
              <span>
                {active(project).name} · R{active(project).rev}
              </span>
              <button
                className="link-button"
                onClick={() => {
                  locate(tab === 1 ? 4 : tab === 2 ? 3 : 2)
                }}
              >
                {['Site Layout', 'Materials & Stock', 'Calculations'][tab]} ↗
              </button>
            </div>
            <div className="modes">
              {['Installed route', 'Purchase estimate', 'Hydraulics'].map((t, i) => (
                <button key={t} aria-pressed={i === tab} onClick={() => show(i)}>
                  {t}
                </button>
              ))}
            </div>
            {!items.length ? (
              <div className="empty-route">
                <Network size={28} aria-hidden />
                <div>
                  <strong>
                    {
                      [
                        'Start your route',
                        'Estimate your first purchase',
                        'Compare operating scenarios',
                      ][tab]
                    }
                  </strong>
                  <p>
                    {
                      [
                        'Add the current module or choose another from the catalog. Each click installs one assembly.',
                        'Add a module to enter pipe lengths and prices for its parts.',
                        'Add a module to compare two flow rates and see which measurements you need.',
                      ][tab]
                    }
                  </p>
                </div>
                <button className="primary" onClick={add}>
                  <Plus size={16} />
                  Add {pipeline.title}
                </button>
              </div>
            ) : (
              <>
                {tab === 0 && (
                  <>
                    <p className="hint">
                      Tank to zone · One path through each assembly, in installation order. Check
                      fitment between modules on site.
                    </p>
                    <div className="route-strip">
                      <b>Tank</b>
                      {items.map((i, n) => (
                        <div key={i.id}>
                          <ArrowRight size={15} />
                          <button aria-pressed={i === item} onClick={() => setSelected(i.id)}>
                            {n + 1}. {resolve(i).title} {i.checked && <Check size={14} />}
                          </button>
                        </div>
                      ))}
                      <ArrowRight size={15} />
                      <b>Zone</b>
                    </div>
                    {item && (
                      <div className="installed-detail">
                        <div className="flex items-center justify-between">
                          <strong>{resolve(item).title}</strong>
                          <button
                            className="link-button"
                            onClick={() => {
                              const current = active(project)
                              change({
                                ...project,
                                items: items.filter((i) => i !== item),
                                job: {
                                  ...project.job,
                                  layouts: project.job.layouts.map((l) =>
                                    l !== current
                                      ? l
                                      : {
                                          ...l,
                                          rev: l.rev + 1,
                                          features: l.features.map((f) =>
                                            f.instance !== item.id
                                              ? f
                                              : {
                                                  ...f,
                                                  instance: '',
                                                  part: '',
                                                  gate: '',
                                                  confirmed: false,
                                                  lengthSource: '',
                                                },
                                          ),
                                        },
                                  ),
                                },
                              })
                            }}
                          >
                            <Trash2 size={14} />
                            Remove instance
                          </button>
                        </div>
                        <p className="hint">
                          {resolve(item)
                            .parts.map((p) => p.name + ' ' + p.size)
                            .join(' · ')}
                        </p>
                        {active(project)
                          .features.filter((f) => f.instance === item.id)
                          .map((f) => (
                            <button
                              className="secondary"
                              key={f.id}
                              onClick={() => locate(2, f.id)}
                            >
                              Locate {f.name} on map
                            </button>
                          ))}
                        <details className="inspect-installed">
                          <summary>Part Breakdown</summary>
                          <div className="job-row">
                            {resolve(item).parts.map((part) => (
                              <Breakdown
                                key={part.id}
                                part={part}
                                label={part.name + ' · ' + part.id}
                              />
                            ))}
                          </div>
                        </details>
                        <Instance key={item.id} item={item} update={update} />
                      </div>
                    )}
                    <p className="hint">
                      {items.filter((i) => i.checked).length} of {items.length} field checks
                      complete. Catalog previews leave installed choices unchanged.
                    </p>
                  </>
                )}
                {tab === 1 && (
                  <>
                    <div className="system-summary">
                      <strong>
                        {costs.missing ? 'Priced subtotal' : 'Total'} · {costs.subtotal.toFixed(2)}
                      </strong>
                      <span>
                        {costs.lines.length} installed parts · {costs.missing} incomplete
                      </span>
                    </div>
                    <p className="hint">
                      Gross installed prices only. Materials Check applies stock, allowances and
                      order rounding. Enter pipe prices per metre and fitting prices per piece.
                      Supply equipment and tank walls are excluded.
                    </p>
                  </>
                )}
                {tab === 2 && (
                  <>
                    <p className="hint">
                      One active path from tank to zone. Supply head includes any pump contribution.
                      Enter the signed elevation change, measured inside diameters and loss
                      coefficients. Other outlets carry no demand in this comparison.
                    </p>
                    <div className="scenario-pair">
                      {project.scenarios.map((s, i) => {
                        const result = live(project, s)
                        return (
                          <section key={i} aria-label={'Scenario ' + (i ? 'B' : 'A')}>
                            <strong>Scenario {i ? 'B' : 'A'}</strong>
                            <div className="scenario-inputs">
                              {(['flow', 'head', 'rise'] as const).map((key, j) => (
                                <Input
                                  key={key}
                                  label={['Flow (L/min)', 'Head (m)', 'Rise (m)'][j]}
                                  kind={j === 2 ? 'signed' : j === 1 ? 'nonnegative' : 'positive'}
                                  value={s[key]}
                                  change={(value) =>
                                    change({
                                      scenarios: project.scenarios.map((v, n) =>
                                        n === i ? { ...s, [key]: value } : v,
                                      ),
                                    })
                                  }
                                />
                              ))}
                            </div>
                            {active(project).features.some((f) => line(f) && f.instance) && (
                              <>
                                <label>
                                  Mapped destination
                                  <select
                                    value={s.destination ?? ''}
                                    onChange={(e) =>
                                      change({
                                        scenarios: project.scenarios.map((v, k) =>
                                          i === k ? { ...s, destination: e.target.value } : v,
                                        ),
                                      })
                                    }
                                  >
                                    <option value="">Automatic for one segment</option>
                                    {active(project)
                                      .features.filter((f) => line(f) && f.instance)
                                      .map((f) => (
                                        <option value={f.id} key={f.id}>
                                          {f.name}
                                        </option>
                                      ))}
                                  </select>
                                </label>
                                <p className="hint">
                                  One upstream path through accepted segments. Check endpoints and
                                  include any other installed modules in order.
                                </p>
                                {path(project, s).rise !== undefined && (
                                  <button
                                    className="secondary"
                                    onClick={() =>
                                      change({
                                        scenarios: project.scenarios.map((v, k) =>
                                          i === k
                                            ? { ...s, rise: String(path(project, s).rise) }
                                            : v,
                                        ),
                                      })
                                    }
                                  >
                                    Use mapped rise · {path(project, s).rise} m
                                  </button>
                                )}
                              </>
                            )}
                            <details>
                              <summary>Scenario assumptions</summary>
                              {(['name', 'zone', 'emitters', 'equipment'] as const).map(
                                (key, n) => (
                                  <label key={key}>
                                    {
                                      [
                                        'Scenario name',
                                        'Zone',
                                        'Emitter count and discharge',
                                        'Pump and equipment assumptions',
                                      ][n]
                                    }
                                    <input
                                      value={s[key] ?? ''}
                                      onChange={(e) =>
                                        change({
                                          scenarios: project.scenarios.map((v, k) =>
                                            i === k ? { ...s, [key]: e.target.value } : v,
                                          ),
                                        })
                                      }
                                    />
                                  </label>
                                ),
                              )}
                            </details>
                            {items.some((item) => Object.keys(item.valves).length > 0) && (
                              <details>
                                <summary>Scenario valve settings</summary>
                                <p className="hint">
                                  Defaults to the installed valves. Overrides affect only this
                                  scenario.
                                </p>
                                {items.map((item, n) =>
                                  Object.entries(item.valves).map(([key, defaultState]) => (
                                    <label className="field-check" key={item.id + key}>
                                      <input
                                        type="checkbox"
                                        checked={s.gates?.[item.id]?.[key] ?? defaultState}
                                        onChange={(e) =>
                                          change({
                                            scenarios: project.scenarios.map((v, k) =>
                                              k !== i
                                                ? v
                                                : {
                                                    ...s,
                                                    gates: {
                                                      ...s.gates,
                                                      [item.id]: {
                                                        ...s.gates?.[item.id],
                                                        [key]: e.target.checked,
                                                      },
                                                    },
                                                  },
                                            ),
                                          })
                                        }
                                      />
                                      {n + 1}. {key} open
                                    </label>
                                  )),
                                )}
                                <button
                                  className="text-link"
                                  onClick={() =>
                                    change({
                                      scenarios: project.scenarios.map((v, k) =>
                                        k !== i ? v : { ...s, gates: undefined },
                                      ),
                                    })
                                  }
                                >
                                  Use installed states
                                </button>
                              </details>
                            )}
                            {result.missing.length ? (
                              <details>
                                <summary>Needs input · {result.missing.length}</summary>
                                {result.missing.map((m, j) => (
                                  <p key={j}>{m}</p>
                                ))}
                              </details>
                            ) : (
                              <div className="scenario-result">
                                Loss {result.loss!.toFixed(3)} m · Remaining head{' '}
                                {result.remaining!.toFixed(3)} m
                              </div>
                            )}
                            <Capture p={project} save={change} kind={i} />
                          </section>
                        )
                      })}
                    </div>
                    <p className="hint">
                      Darcy–Weisbach pipe losses and fitting K values are shared by both scenarios.
                      This is a single-route estimate. Verify field conditions and all connections.
                    </p>
                  </>
                )}
                {tab > 0 &&
                  items.map((i, n) => {
                    const data = resolve(i),
                      { ids } = route(i)
                    return (
                      <div key={i.id} className="project-lines">
                        <strong>
                          {n + 1}. {data.title}
                        </strong>
                        {data.note && <small>{data.note}</small>}
                        {tab === 2 && !ids.size && (
                          <p className="hint">Choose an outlet in Installed route.</p>
                        )}
                        {components(data)
                          .filter((p) => tab === 1 || ids.has(p.id))
                          .map((p) => {
                            const a = i.inputs[p.id] ?? {},
                              pipe = isPipe(p)
                            const line = costs.lines.find(
                              (l) => l.item === i.id && l.part.id === p.id,
                            )
                            const field = (key: keyof Inputs, label: string) => (
                              <Input
                                label={label}
                                value={a[key]}
                                kind={
                                  key === 'price' || key === 'loss' ? 'nonnegative' : 'positive'
                                }
                                change={(value) =>
                                  update({
                                    ...i,
                                    inputs: { ...i.inputs, [p.id]: { ...a, [key]: value } },
                                  })
                                }
                              />
                            )
                            return (
                              <div className="project-row" key={p.id}>
                                <div>
                                  {p.name}
                                  <small>
                                    {p.size}
                                    {tab === 1 && !pipe ? ' · ×1' : ''}
                                  </small>
                                </div>
                                {pipe && field('length', 'Length (m)')}
                                {tab === 1 ? (
                                  <>
                                    {field('price', pipe ? 'Price / m' : 'Unit price')}
                                    <b>{line?.cost?.toFixed(2) ?? '—'}</b>
                                  </>
                                ) : (
                                  <>
                                    {field('bore', 'Inside Ø (mm)')}
                                    {pipe ? field('friction', 'Darcy f') : field('loss', 'Loss K')}
                                  </>
                                )}
                              </div>
                            )
                          })}
                      </div>
                    )
                  })}
              </>
            )}
          </div>
        )}
      </dialog>
    </>
  )
}
