import { useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ChevronRight,
  CopyPlus,
  ExternalLink,
  FileImage,
  FolderOpen,
  Map,
  Network,
  X,
} from 'lucide-react'
import { catalog } from './catalog'
import { Breakdown } from './Breakdown'
import { loosePart, mappedPart } from './breakdown'
import type { Shape } from './pipelineData'
import { PilotDrawing, Original } from './PilotDrawing'
import {
  devices,
  fields,
  findNode,
  findRun,
  groupTotal,
  groups,
  hdpeEstimate,
  isTerminal,
  type Run,
  ldpeTotal,
  runs,
  sheets,
  titleOf,
  upstream,
} from './pilot'
import { active, line, linked, type Work } from './workspace'
import { PlanMap } from './PlanMap'
import './overview.css'

const tabs = ['Whole plan', 'A · Tanks', 'B · Field', 'Drawings', 'Active project']
type Select = (id: string) => void
const laterals = runs.filter((r) => r.role === 'lateral')
const fieldParts: [string, Shape, string][] = [
  ['Ball valve', 'valve', '#329af0'],
  ['HDPE equal tee', 'tee', '#f1ab43'],
  ['HDPE equal elbow', 'elbow', '#9451ac'],
  ['HDPE / LDPE reducing tee', 'tee', '#7dde7a'],
  ['HDPE / LDPE reducing elbow', 'elbow', '#ffdc52'],
]
const stationIDs = ['source', 'socket', 'bend', 'T1', 'T2', 'T3', 'T4', 'pump', 'sand', 'manifold']
function isStation(id: string) {
  const r = findRun(id)
  return r
    ? ['station', 'service'].includes(r.role)
    : !!findNode(id) && !['entry', 'centre', 'west'].includes(id)
}
function FieldList({ choose }: { choose: Select }) {
  return (
    <div className="po-list">
      {fields.map((f) => (
        <button key={f.id} onClick={() => choose(f.id)}>
          <i style={{ background: f.colour }} />
          <b>{f.id}</b> {f.name}
          <span>{ldpeTotal(f.id)} m</span>
          <ChevronRight />
        </button>
      ))}
    </div>
  )
}
function StationList({ choose }: { choose: Select }) {
  return (
    <div className="po-list">
      {[
        ['source', 'Supply', '25 → 20 mm HDPE'],
        ['T1', 'Storage', '4 linked tanks'],
        ['pump', 'Pump', 'Tank 4 outlet'],
        ['sand', 'Sand filter', 'Normal & wash'],
        ['manifold', 'Manifold', 'To field inlet'],
      ].map(([id, name, info], i) => (
        <button key={id} onClick={() => choose(id)}>
          <em>{i + 1}</em>
          <b>{name}</b>
          <span>{info}</span>
          <ChevronRight />
        </button>
      ))}
    </div>
  )
}
function Inset({ open }: { open: () => void }) {
  return (
    <button onClick={open} className="po-inset">
      <svg viewBox="425 185 306 151" aria-label="Tank and filter detail from Section A">
        <image href={sheets[0].file} width="777" height="517" />
      </svg>
      <span>Service piping detail · open original ↗</span>
    </button>
  )
}
function ConnectionParts({ id, run }: { id: string; run?: Run }) {
  const tank = id.startsWith('T') || id.startsWith('bridge-') || id === 'inlet'
  const equipment = ['suction', 'pressure', 'filtered', 'pump', 'sand', 'wash'].includes(id)
  const branch = run?.role === 'lateral'
  if (!tank && !equipment && !branch) return null
  const module = tank
    ? 1
    : branch
      ? isTerminal(run, false)
        ? 6
        : 5
      : ['suction', 'pump', 'pressure'].includes(id)
        ? 2
        : 3
  const assembly = catalog(module, false, module === 3 && id !== 'wash')
  return (
    <details className="po-parts">
      <summary>
        {branch ? 'HDPE to LDPE connection' : tank ? 'Tank wall connection' : 'Adapter details'}
      </summary>
      <p>{assembly.title} · catalog example. Verify threads, valves and sizes on site.</p>
      {assembly.parts
        .filter((part) => !['wall', 'pump', 'filter'].includes(part.mesh) && part.id !== 'through')
        .map((part) => (
          <div key={part.id}>
            <Breakdown part={part} label={part.name + ' · ' + part.size} />
          </div>
        ))}
    </details>
  )
}
function Parts() {
  return (
    <details className="po-parts">
      <summary>Field fitting legend</summary>
      <p>
        Section B symbols. The map shows indicative tee and elbow positions. Confirm valve
        locations, reducers and sizes. The reducing connections open the catalog’s threaded branch
        examples.
      </p>
      {fieldParts.map(([name, mesh, colour]) => (
        <div key={name}>
          <i style={{ background: colour }} />
          <Breakdown
            part={
              name.includes('reducing')
                ? catalog(mesh === 'tee' ? 5 : 6).parts.find((p) => p.id === 'junction')!
                : loosePart(mesh, name, 'Illustrative · verify size')
            }
            label={name}
          />
        </div>
      ))}
    </details>
  )
}
type InspectProps = { selected: string; choose: Select; view: number; source: (n: number) => void }
function Inspect({ selected: id, choose, view, source }: InspectProps) {
  const area = fields.find((a) => a.id === id)
  const device = findNode(id),
    run = findRun(id)
  const options = [...devices, ...runs, ...fields].filter(
    (v) => view === 0 || (view === 1 ? isStation(v.id) : !isStation(v.id) && v.id !== 'handoff'),
  )
  const connected = runs.filter(
    (v) =>
      v.id !== id &&
      (run
        ? [run.from, run.to].includes(v.from) || [run.from, run.to].includes(v.to)
        : [v.from, v.to].includes(id)),
  )
  const note = device?.note ?? run?.note
  const trace = upstream(id)
  const primary = stationIDs.filter((key) => trace.has(key))
  const kind = run?.role
  const component = device?.mesh
    ? loosePart(
        device.mesh,
        device.mesh === 'tank' ? 'Tank connector' : device.name,
        device.size ?? 'Verify size',
        device.id,
      )
    : run && kind !== 'link' && kind !== 'service'
      ? loosePart(
          kind === 'lateral' ? 'ldpe' : 'pipe',
          kind === 'lateral' ? 'LDPE pipe' : 'HDPE pipe',
          run.size ?? 'Verify size',
          run.id,
        )
      : undefined
  return (
    <>
      <label className="po-select">
        Inspect a connection
        <select value={id} onChange={(e) => choose(e.target.value)}>
          <option value="">Select a tank, pipe or field area</option>
          {options.map((v) => (
            <option value={v.id} key={v.id}>
              {v.id} · {v.name}
            </option>
          ))}
        </select>
      </label>
      {!id ? (
        <>
          {view !== 2 && (
            <>
              <h3>From source to manifold</h3>
              <StationList choose={choose} />
            </>
          )}
          {view !== 1 && (
            <>
              <h3>LDPE by area</h3>
              <FieldList choose={choose} />
            </>
          )}
          {view === 1 && (
            <>
              <h3>Service lines</h3>
              <div className="po-list">
                {['sediment', 'overflow-line', 'wash', 'out'].map((i) => (
                  <button key={i} onClick={() => choose(i)}>
                    {titleOf(i)}
                    <ChevronRight />
                  </button>
                ))}
              </div>
              <p>
                Numbers 1–10 follow the tank wall marks. Blue dots show adapter positions. Check the
                lower-right tank ports against the original drawing.
              </p>
              <Inset open={() => source(0)} />
            </>
          )}
          {view === 2 && (
            <>
              <h3>Pipe allowances</h3>
              <p>
                HDPE ≈297 m is the pink estimate across the field. The eight blue LDPE groups sum to{' '}
                {ldpeTotal()} m. Choose an area to see its rows.
              </p>
            </>
          )}
        </>
      ) : (
        <div className="po-detail">
          <button className="po-back" onClick={() => choose('')}>
            ← All connections
          </button>
          {area ? (
            <>
              <h2>
                <i style={{ background: area.colour }} />
                {area.id} · {area.name}
              </h2>
              <p>
                {laterals.filter((r) => r.zone === id).length} LDPE laterals · {ldpeTotal(id)} m
                planned
              </p>
              <h3>Blue annotations</h3>
              {groups
                .filter((g) => g.area === id)
                .map((g) => (
                  <div key={g.metres} className="po-sum">
                    <span>
                      {g.metres} m × {g.rows.length} rows
                    </span>
                    <strong>{groupTotal(g)} m</strong>
                  </div>
                ))}
              <h3>Trace a row to the tanks</h3>
              <div className="po-rows">
                {laterals
                  .filter((r) => r.zone === id)
                  .map((r) => (
                    <button key={r.id} onClick={() => choose(r.id)}>
                      {r.id}
                      <small>{r.metres} m</small>
                    </button>
                  ))}
              </div>
            </>
          ) : (
            <>
              <h2>{titleOf(id)}</h2>
              {run && (
                <div className="po-tags">
                  {run.zone && <button onClick={() => choose(run.zone!)}>{run.zone}</button>}
                  {kind === 'lateral' ? (
                    <b>{run.metres} m · LDPE allowance</b>
                  ) : kind === 'service' ? (
                    'Service line'
                  ) : kind === 'link' ? (
                    'Unconfirmed route'
                  ) : (
                    'HDPE · ' + (run.size ?? 'verify size')
                  )}
                </div>
              )}
              <p>{note}</p>
              {run && (
                <div className="po-ends">
                  {[
                    ['From', run.from],
                    ['To', run.to],
                  ].map(([name, key]) => (
                    <div key={name}>
                      <small>{name}</small>
                      {findNode(key) ? (
                        <button onClick={() => choose(key)}>{titleOf(key)}</button>
                      ) : (
                        <strong>{key}</strong>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {component && <Breakdown part={component} />}
              <ConnectionParts key={id} id={id} run={run} />
              {(kind === 'service' || id === 'T4' || id === 'sand') && (
                <Inset open={() => source(0)} />
              )}
              {kind === 'lateral' && run && (
                <p>
                  Proposed transitions · supply {isTerminal(run, false) ? 'elbow' : 'tee'} and
                  opposite {isTerminal(run, true) ? 'elbow' : 'tee'}. Verify both ends.
                </p>
              )}
              {connected.length > 0 && (
                <>
                  <h3>Connected runs</h3>
                  <div className="po-list">
                    {connected.map((r) => (
                      <button key={r.id} onClick={() => choose(r.id)}>
                        {r.name}
                        <ChevronRight />
                      </button>
                    ))}
                  </div>
                </>
              )}
              {primary.length > 1 && (
                <>
                  <h3>Supply path</h3>
                  <div className="po-path">
                    {primary.map((key) => (
                      <button key={key} onClick={() => choose(key)}>
                        {titleOf(key)}
                      </button>
                    ))}
                    {trace.has('handoff') && (
                      <button onClick={() => choose('handoff')}>Field link · verify</button>
                    )}
                    {run?.zone && <button onClick={() => choose(run.zone!)}>{run.zone}</button>}
                  </div>
                  <p>
                    Highlight shows the proposed connection path. Actual flow depends on water
                    levels, valves and pump operation.
                  </p>
                </>
              )}
            </>
          )}
        </div>
      )}
      {view !== 1 && <Parts />}
      <button
        className="po-ref"
        onClick={() =>
          source(
            id
              ? isStation(id)
                ? 0
                : kind === 'lateral' || area
                  ? 2
                  : 1
              : view === 1
                ? 0
                : view === 2
                  ? 2
                  : 1,
          )
        }
      >
        <FileImage size={15} />
        View source drawing
        <ArrowRight size={15} />
      </button>
    </>
  )
}
function LivePlan({ project, edit, system }: { project: Work; edit: Select; system: () => void }) {
  const [id, pick] = useState('')
  const l = active(project)
  const selection = l.features.find((f) => f.id === id)
  const part = selection && (linked(project, selection).part ?? mappedPart(selection))
  const totals = (low: boolean) =>
    l.features
      .filter((f) => line(f) && low === (f.kind === 'LDPE lateral'))
      .reduce((n, f) => n + (linked(project, f).length ?? 0), 0)
  return (
    <>
      <div className="po-board po-current">
        {l.features.length || l.background || l.page ? (
          <PlanMap p={project} selected={id} pick={pick} />
        ) : (
          <div className="po-empty">
            <Map size={40} />
            <h2>No layout drawn yet</h2>
            <p>Start in Site Layout or make an editable copy of the pilot from Whole plan.</p>
          </div>
        )}
      </div>
      <div className="po-panel">
        <small>ACTIVE PROJECT · REVISION {l.rev}</small>
        <h2>{project.name}</h2>
        <p>
          {l.name} · {l.features.filter(line).length} mapped runs · {project.items.length} installed
          items
        </p>
        <h3>Accepted lengths</h3>
        {[false, true].map((low) => (
          <div key={String(low)} className="po-sum">
            <span>{low ? 'LDPE' : 'HDPE'}</span>
            <strong>{Number(totals(low).toFixed(2))} m</strong>
          </div>
        ))}
        {l.features.length > 0 && (
          <label className="po-select">
            Map feature
            <select value={id} onChange={(e) => pick(e.target.value)}>
              <option value="">Choose a feature</option>
              {l.features.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {selection && (
          <>
            <h3>{selection.name}</h3>
            <p>
              {selection.kind} · {selection.status} · {selection.origin}
            </p>
            <p>{selection.notes}</p>
            {part && <Breakdown part={part} />}
          </>
        )}
        <div className="po-commands">
          <button className="primary" disabled={project.job.archived} onClick={() => edit(id)}>
            Open Site Layout <ArrowRight size={15} />
          </button>
          <button className="secondary" onClick={system}>
            System View
          </button>
        </div>
      </div>
    </>
  )
}
export function PlanOverview({
  project,
  close,
  create,
  edit,
  system,
  error,
}: {
  project?: Work
  close: () => void
  create: Select
  edit: Select
  system: () => void
  error: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [view, go] = useState(0),
    [sheet, show] = useState(1),
    [selected, set] = useState(''),
    [back, remember] = useState(0)
  const scroller = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  useLayoutEffect(() => {
    scroller.current?.scrollTo(0, 0)
    ref.current?.querySelector('.po-body')?.scrollTo(0, 0)
  }, [view, selected, sheet])
  function choose(id: string) {
    if (id && (id === 'handoff' || (view === 1 && !isStation(id)) || (view === 2 && isStation(id))))
      go(0)
    set(id)
  }
  function source(n: number) {
    remember(view)
    show(n)
    go(3)
  }
  function tab(n: number) {
    if (n === 3) {
      source(view === 1 ? 0 : view === 2 ? 2 : 1)
      return
    }
    if (n !== 0) set('')
    go(n)
  }
  const image = sheets[sheet]
  return (
    <dialog ref={ref} className="importer po" aria-label="Plan Overview" onCancel={close}>
      <div className="po-head">
        <div className="po-logo">
          <Network size={23} />
        </div>
        <div>
          <small>{view === 4 ? 'SAVED WORKSPACE' : 'IRRIGATION PILOT  /  A + B'}</small>
          <h2>Plan Overview</h2>
        </div>
        {view < 3 && project && (
          <button className="secondary po-copy" onClick={() => create(selected)}>
            <CopyPlus size={16} />
            Create editable copy
          </button>
        )}
        <button className="icon" title="Close" aria-label="Close plan overview" onClick={close}>
          <X />
        </button>
      </div>
      <nav className="po-tabs" aria-label="Plan views">
        {tabs.map((label, i) => (
          <button
            key={label}
            disabled={i === 4 && !project}
            aria-current={view === i ? 'page' : undefined}
            onClick={() => {
              if (view !== i) tab(i)
            }}
          >
            {i === 3 && <FileImage size={15} />}
            {i === 4 && <FolderOpen size={15} />}
            {label}
          </button>
        ))}
      </nav>
      {(error || !project) && (
        <p className="problem" role="alert">
          {error || 'Saved projects could not be read. You can still explore the pilot.'}
        </p>
      )}
      <div className="po-body">
        {view === 4 && project ? (
          <LivePlan project={project} edit={edit} system={system} />
        ) : view === 3 ? (
          <>
            <div className="po-board">
              <Original index={sheet} />
              <div className="po-key">
                <strong>{image.title}</strong>
                <a target="_blank" rel="noreferrer" href={image.file}>
                  Original image <ExternalLink size={14} />
                </a>
              </div>
            </div>
            <div className="po-panel">
              <h2>Source drawings</h2>
              <p>Compare the planned connections and row lengths with the supplied sheets.</p>
              <div className="po-list po-files">
                {sheets.map((s, i) => (
                  <button key={s.name} aria-pressed={i === sheet} onClick={() => show(i)}>
                    <img src={s.file} alt="" />
                    <b>{s.title}</b>
                    <ChevronRight />
                  </button>
                ))}
              </div>
              <h3>{image.name}</h3>
              <p>{image.notes}</p>
              <button className="po-ref" onClick={() => go(back)}>
                ← Return to plan
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="po-board">
              <div className="po-stats">
                <div>
                  <small>Storage</small>
                  <strong>4 tanks</strong>
                </div>
                <div>
                  <small>Field HDPE</small>
                  <strong>≈{hdpeEstimate} m</strong>
                </div>
                <div>
                  <small>Field LDPE</small>
                  <strong>≈{ldpeTotal()} m</strong>
                </div>
                <div>
                  <small>Laterals</small>
                  <strong>{laterals.length} rows</strong>
                </div>
              </div>
              <PilotDrawing view={view} selected={selected} choose={choose} />
              <p className="po-notice">
                Planning estimates · Sections drawn at different scales. Verify the manifold
                outlets, field link and fittings on site.
              </p>
            </div>
            <div className="po-panel" ref={scroller}>
              <Inspect view={view} selected={selected} choose={choose} source={source} />
            </div>
          </>
        )}
      </div>
    </dialog>
  )
}
