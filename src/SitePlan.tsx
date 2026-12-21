import { Photos } from './Photos'
import { Breakdown } from './Breakdown'
import { mappedPart } from './breakdown'
import { useState } from 'react'
import { Undo2, Redo2, Copy, Printer } from 'lucide-react'
import {
  active,
  area,
  line,
  linked,
  tools,
  blankLayout,
  duplicateLayout,
  editLayout,
  issues,
  materials,
  stateOf,
  switchLayout,
  schedule,
  columns,
  type Feature,
  type Work,
  type XY,
  type Layout,
  type Kind,
} from './workspace'
import { resolve, numeric } from './system'
import {
  accept,
  draw,
  replace,
  measured,
  position,
  warnings,
  junction,
  distance,
  snap,
  span,
} from './routing'
import { alternatives, layoutFile, ldpe, mapImage } from './sources'
import { feature } from './traces'
import { PlanMap } from './PlanMap'
import { Grid, type Edit } from './Records'
type Tools = Kind | 'Select' | 'Calibrate' | 'Split segment'
type Props = Edit & {
  system: (tab: number, id?: string) => void
  focus: string
  pick: (v: string) => void
}
function Comparison({ p }: { p: Work }) {
  return (
    <>
      <h3>Layout comparison</h3>
      <Grid
        heads={[
          'Layout',
          'R',
          'Accepted m',
          'Installed parts',
          'Shortfall',
          'Hydraulics',
          'Open items',
        ]}
        rows={p.job.layouts.map((l) => {
          const view = switchLayout(p, l.id)
          const lengths = l.features.map((f) => linked(view, f).length || 0)
          const h = p.job.history.find((r) => r.layout === l.id && r.kind !== -1 && r.included)
          const needs = materials(view).filter((x) => x.buy > 0)
          return [
            l.name,
            l.rev,
            lengths.reduce((a, b) => a + b, 0).toFixed(2),
            view.items.reduce((n, i) => n + resolve(i).parts.length, 0),
            needs.map((x) => x.key + ' × ' + x.buy).join(', ') || '—',
            h ? stateOf(view, h) + ' · ' + h.output : 'No saved case',
            issues(view).length,
          ]
        })}
      />
      {p.job.s2s && (
        <>
          <h3>Source estimates · pending review</h3>
          <p>
            {layoutFile} · Handwritten figures are independent of accepted routes. The parallel plan
            uses more HDPE and centralizes the valves.
          </p>
          <Grid
            heads={[
              'Alternative',
              'Pages',
              'HDPE',
              'Ball',
              'Quick-action',
              'Tees',
              'Elbows',
              'LDPE',
            ]}
            rows={alternatives.map((a, i) => [
              a.name,
              a.pages,
              a.hdpe,
              ...a.counts,
              i ? 'Same as series' : '~900 m',
            ])}
          />
          <p>{ldpe.map((s, i) => 'S' + (i + 1) + ' · ' + s).join(' / ')}</p>
          <p className="review-flag">
            S4 · 26 × 2 + 27 gives 79, printed as 106. Check before use. No assumed A–D to S1–S10
            mapping.
          </p>
        </>
      )}
    </>
  )
}
export function SitePlan({ p, save, system, focus, pick }: Props) {
  const l = active(p)
  const [preview, setPreview] = useState(l.id),
    [field, setField] = useState(false)
  const choice = p.job.layouts.find((v) => v.id === preview) ?? l
  const viewing = switchLayout(p, choice.id)
  const [past, setPast] = useState<Work[]>([]),
    [future, setFuture] = useState<Work[]>([])
  const [tool, setTool] = useState<Tools>('Select'),
    [draft, setDraft] = useState<XY[]>([])
  const [label, setLabel] = useState(''),
    [magnet, setMagnet] = useState(true),
    [message, tell] = useState('')
  const [metres, setMetres] = useState(''),
    [evidence, note] = useState(''),
    [lat, setLat] = useState(''),
    [lon, setLon] = useState(''),
    [bearing, setBearing] = useState('')
  const [scenario, setScenario] = useState(-1)
  const selected = l.features.find((f) => f.id === focus)
  const [length, setLength] = useState('')
  const [source, setSource] = useState('Field measurement')
  const [zone, setZone] = useState('')
  const action = tool !== 'Select'
  const reset = (kind: Tools = 'Select') => {
    setDraft([])
    setTool(kind)
    tell('')
  }
  const choose = (id: string) => {
    pick(id)
    setLength('')
    reset()
  }
  function commit(next: Work) {
    setPast([...past.slice(-23), p])
    setFuture([])
    save(next)
    tell('')
  }
  function layout(values: Partial<Layout>, physical = true) {
    const next = editLayout(p, { ...l, ...values }, physical)
    if (physical) commit(next)
    else save(next)
  }
  function restore(next: Work) {
    // Undo only the drawing and generated pipes. Keep unrelated job details and history.
    const prev = active(next)
    const known = new Map(next.items.map((i) => [i.id, i]))
    const ids = new Set([...l.features, ...prev.features].filter(line).map((f) => f.instance))
    const items = p.items
      .filter((i) => !i.site)
      .map((i) => (ids.has(i.id) ? (known.get(i.id) ?? i) : i))
    save(editLayout({ ...p, items: [...items, ...next.items.filter((i) => i.site)] }, prev))
    choose('')
  }
  function update(values: Partial<Feature>) {
    if (!selected) return
    let next = replace(p, { ...selected, ...values })
    const item = linked(p, selected).instance
    if (item?.site)
      next = {
        ...next,
        items: next.items.map((i) =>
          i.id === item.id
            ? {
                ...item,
                site: {
                  ...item.site!,
                  label: values.name ?? selected.name,
                  size: values.size ?? selected.size,
                },
              }
            : i,
        ),
      }
    commit(next)
  }
  function changeLayout(next: Work, id: string) {
    save(switchLayout(next, id))
    setPreview(id)
    choose('')
    setPast([])
    setFuture([])
  }
  function finish(points = draft, r = 7) {
    if (tool === 'Select' || tool === 'Split segment' || tool === 'Calibrate') return
    const f = feature(
      tool,
      points,
      undefined,
      label.trim() || tool + ' ' + (l.features.filter((v) => v.kind === tool).length + 1),
    )
    if ((area(f) && points.length < 3) || (line(f) && (points.length < 2 || !span(points)))) {
      tell('Mark more distinct points.')
      return
    }
    f.zone = zone
    const drawn = draw(l, f, magnet, r)
    if (
      line(f) &&
      l.features.some((o) => line(o) && JSON.stringify(o.points) === JSON.stringify(drawn.points))
    ) {
      tell('This segment already exists. Reuse its ID for a shared main.')
      return
    }
    layout({ features: [...l.features, drawn] })
    choose(f.id)
    setLabel('')
  }
  function place(point: XY, r: number) {
    if (tool === 'Calibrate') {
      setDraft(draft.length === 2 ? [point] : [...draft, point])
      return
    }
    if (tool === 'Junction' || tool === 'Split segment') {
      try {
        const next = junction(p, point, r, tool === 'Split segment' ? focus : undefined)
        if (
          next.items.length < p.items.length &&
          !confirm('Splitting clears the accepted length. Confirm both new lengths separately?')
        )
          return
        commit(next)
        choose(active(next).features.at(-1)!.id)
      } catch (e) {
        tell(String(e))
      }
      return
    }
    if (tool === 'Select') return
    const f = feature(tool, [point])
    if (line(f) || area(f)) setDraft([...draft, magnet ? (snap(l, point, r)?.xy ?? point) : point])
    else finish([point], r)
  }
  function move(i: number, point: XY) {
    if (!selected) return
    const f = selected,
      a = i === 0,
      b = i === f.points.length - 1
    const target = magnet
      ? snap({ ...l, features: l.features.filter((x) => x !== f) }, point)
      : undefined
    const pt = target?.xy ?? point
    layout({
      features: l.features.map((o) => {
        if (o === f)
          return {
            ...o,
            points: o.points.map((v, k) => (k === i ? pt : v)),
            from: line(o) && a ? (target?.id ?? o.id + '-a') : o.from,
            to: line(o) && b ? (target?.id ?? o.id + '-b') : o.to,
          }
        if (!line(o)) return o
        return {
          ...o,
          points: o.points.map((v, k) =>
            (k === 0 && o.from === f.id) || (k === o.points.length - 1 && o.to === f.id) ? pt : v,
          ),
        }
      }),
    })
  }
  const cal = l.calibration,
    site = choice.id === l.id
  const f = selected,
    info = f && linked(p, f),
    m = f && measured(l, f)
  const detail = info?.part ?? (f && mappedPart(f))
  const flags = f ? warnings(p, f) : []
  const blend = (v: number) => Number(v.toFixed(2))
  return (
    <>
      <div className={field ? 'map-bar compact-field no-print' : 'map-bar no-print'}>
        <label>
          Layout alternative
          <select
            aria-label="Layout alternative"
            value={choice.id}
            onChange={(e) => {
              setPreview(e.target.value)
              reset()
            }}
          >
            {p.job.layouts.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
                {v.id === l.id ? ' · Active' : ''}
              </option>
            ))}
          </select>
        </label>
        {!site ? (
          <button className="primary" onClick={() => changeLayout(p, preview)}>
            Set active layout
          </button>
        ) : (
          <>
            <button
              className="secondary"
              onClick={() => {
                const next = duplicateLayout(p)
                save(next)
                setPreview(next.job.layouts.at(-1)!.id)
              }}
            >
              <Copy size={15} /> Duplicate layout
            </button>
            <button
              className="secondary"
              onClick={() => {
                const next = blankLayout('Plan ' + (p.job.layouts.length + 1))
                save({ ...p, job: { ...p.job, layouts: [...p.job.layouts, next] } })
                setPreview(next.id)
              }}
            >
              New plan
            </button>
            <button className="secondary" aria-pressed={field} onClick={() => setField(!field)}>
              {field ? 'Edit plan' : 'Field view'}
            </button>
          </>
        )}
        <button className="secondary" onClick={() => window.print()}>
          <Printer size={15} /> Print map
        </button>
      </div>
      <div className={'site-grid ' + (field ? 'field' : '')}>
        <div>
          {site && !field && (
            <div className="map-bar no-print">
              <select
                aria-label="Drawing tool"
                value={tool}
                onChange={(e) => reset(e.target.value as Tools)}
              >
                {['Select', ...tools, 'Calibrate'].map((v) => (
                  <option key={v}>{v}</option>
                ))}
                {tool === 'Split segment' && <option>Split segment</option>}
              </select>
              <button
                className="secondary"
                aria-label="Undo layout edit"
                disabled={!past.length}
                onClick={() => {
                  setFuture([p, ...future])
                  restore(past.at(-1)!)
                  setPast(past.slice(0, -1))
                }}
              >
                <Undo2 size={16} />
              </button>
              <button
                className="secondary"
                aria-label="Redo layout edit"
                disabled={!future.length}
                onClick={() => {
                  setPast([...past, p])
                  restore(future[0])
                  setFuture(future.slice(1))
                }}
              >
                <Redo2 size={16} />
              </button>
              <label>
                <input
                  type="checkbox"
                  checked={magnet}
                  onChange={(e) => setMagnet(e.target.checked)}
                />{' '}
                Snap ends
              </label>
              {action && (
                <button className="secondary" onClick={() => reset()}>
                  Cancel
                </button>
              )}
              {action &&
                tool !== 'Calibrate' &&
                tool !== 'Split segment' &&
                tool !== 'Junction' && (
                  <>
                    <input
                      value={label}
                      placeholder="Feature name"
                      aria-label="Feature name"
                      onChange={(e) => setLabel(e.target.value)}
                    />
                    {draft.length > 0 && (
                      <button className="primary" onClick={() => finish()}>
                        Finish drawing
                      </button>
                    )}
                  </>
                )}
            </div>
          )}
          {action && site && (
            <p className="no-print">
              {tool === 'Calibrate'
                ? 'Mark two surveyed points, then enter the known distance.'
                : tool === 'Junction'
                  ? 'Tap a crossing to explicitly connect intersecting routes.'
                  : tool === 'Split segment'
                    ? 'Tap the selected route where it divides.'
                    : 'Tap to place points. Finish a route or area with Finish drawing.'}
            </p>
          )}
          <PlanMap
            key={choice.id}
            p={viewing}
            selected={site ? focus : ''}
            pick={site ? choose : undefined}
            place={action && site && !field ? place : undefined}
            draft={draft}
            move={site && !action && !field ? move : undefined}
            scenario={scenario}
          />
          {!field && choice.page > 0 && (
            <p>
              <a href={mapImage(choice.page)} target="_blank" rel="noreferrer">
                {layoutFile} · page {choice.page} ↗
              </a>{' '}
              · Approximate traces, pending field review.
            </p>
          )}
        </div>
        <section className="map-inspector no-print">
          {!site ? (
            <div className="box">
              <b>Preview · R{choice.rev}</b>
              <p>Choose Set active layout to edit this option. Your current plan stays saved.</p>
            </div>
          ) : (
            <>
              {message && <p role="alert">{message}</p>}
              <label>
                Feature or route
                <select value={focus} onChange={(e) => choose(e.target.value)}>
                  <option value="">Select on the drawing</option>
                  {l.features.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name} · {x.id.slice(0, 8)}
                    </option>
                  ))}
                </select>
              </label>
              {tool === 'Calibrate' && (
                <div className="box">
                  <b>{draft.length}/2 control points</b>
                  <label>
                    Trusted distance (m)
                    <input
                      type="number"
                      value={metres}
                      onChange={(e) => setMetres(e.target.value)}
                    />
                  </label>
                  <label>
                    Measurement source
                    <input value={evidence} onChange={(e) => note(e.target.value)} />
                  </label>
                  <button
                    className="primary"
                    disabled={
                      draft.length !== 2 ||
                      !distance(draft[0], draft[1]) ||
                      !numeric(metres) ||
                      !evidence.trim()
                    }
                    onClick={() => {
                      layout({
                        calibration: {
                          a: draft[0],
                          b: draft[1],
                          metres: +metres,
                          source: evidence,
                        },
                      })
                      reset()
                    }}
                  >
                    Confirm scale
                  </button>
                </div>
              )}
              {f && (
                <div className="chosen">
                  <h3>{f.name}</h3>
                  <small>
                    {f.id} · {f.kind} · {f.origin} · {f.status}
                  </small>
                  <p>{position(l, f.points[0])}</p>
                  {site && !area(f) && (
                    <Photos
                      p={p}
                      save={save}
                      key={p.id + l.id + f.id}
                      link={{ kind: 'map', container: l.id, target: f.id }}
                    />
                  )}
                  {line(f) && (
                    <>
                      <b>
                        {f.from} → {f.to}
                      </b>
                      <p>
                        Next ·{' '}
                        {l.features
                          .filter((o) => o !== f && [o.id, o.from].includes(f.to))
                          .map((v) => v.name)
                          .join(', ') || 'Endpoint ' + f.to}
                      </p>
                      <p>
                        {m ? blend(m) + ' m measured' : 'No scale'} ·{' '}
                        {info?.length
                          ? info.length + ' m accepted · ' + (f.lengthSource || 'System input')
                          : 'No accepted length'}
                      </p>
                    </>
                  )}
                  {f.kind === 'Junction' && (
                    <p>
                      Branches ·{' '}
                      {l.features
                        .filter((o) => [o.from, o.to].includes(f.id))
                        .map((o) => o.name)
                        .join(', ') || 'Unconnected'}
                    </p>
                  )}
                  {flags.map((v) => (
                    <p className="review-flag" key={v}>
                      {v}
                    </p>
                  ))}
                  {detail && <Breakdown part={detail} />}
                  {info?.instance && (
                    <button className="secondary" onClick={() => system(0, f.instance)}>
                      Open in System View
                    </button>
                  )}
                  {info?.part && (
                    <p>
                      {info.part.name} · {info.part.size}
                    </p>
                  )}
                  {!field && (
                    <>
                      <label>
                        Label
                        <input value={f.name} onChange={(e) => update({ name: e.target.value })} />
                      </label>
                      <div className="job-form">
                        <label>
                          Zone
                          <input
                            value={f.zone}
                            list="zones"
                            onChange={(e) => {
                              setZone(e.target.value)
                              update({ zone: e.target.value, confirmed: false })
                            }}
                          />
                        </label>
                        <datalist id="zones">
                          {Array.from(new Set(l.features.map((v) => v.zone)))
                            .filter(Boolean)
                            .map((z) => (
                              <option key={z}>{z}</option>
                            ))}
                        </datalist>
                        <label>
                          Installation status
                          <select
                            value={f.status}
                            onChange={(e) =>
                              update({ status: e.target.value as Feature['status'] })
                            }
                          >
                            {['Planned', 'Verified', 'As-built'].map((v) => (
                              <option key={v}>{v}</option>
                            ))}
                          </select>
                        </label>
                      </div>
                      {!area(f) && (
                        <>
                          <label>
                            Nominal size
                            <input
                              placeholder="e.g. 20 mm"
                              disabled={!!info?.part && !info.instance?.site}
                              value={info?.part && !info.instance?.site ? info.part.size : f.size}
                              onChange={(e) => update({ size: e.target.value })}
                            />
                          </label>
                          {!info?.instance?.site && (
                            <label>
                              Installed part or port
                              <select
                                value={f.instance ? f.instance + '|' + f.part : ''}
                                onChange={(e) => {
                                  const [instance = '', part = ''] = e.target.value.split('|')
                                  update({
                                    instance,
                                    part,
                                    gate: '',
                                    confirmed: false,
                                    lengthSource: '',
                                  })
                                }}
                              >
                                <option value="">
                                  {line(f) ? 'Create pipe on acceptance' : 'Map only'}
                                </option>
                                {p.items.flatMap((i, n) =>
                                  i.site
                                    ? []
                                    : resolve(i)
                                        .parts.filter(
                                          (v) =>
                                            (!line(f) ||
                                              v.mesh ===
                                                (f.kind === 'LDPE lateral' ? 'ldpe' : 'pipe')) &&
                                            (!line(f) ||
                                              !l.features.some(
                                                (o) =>
                                                  o !== f &&
                                                  line(o) &&
                                                  o.instance === i.id &&
                                                  o.part === v.id,
                                              )),
                                        )
                                        .map((v) => (
                                          <option key={i.id + v.id} value={i.id + '|' + v.id}>
                                            {n + 1}. {v.name} · {v.id} · {v.size}
                                          </option>
                                        )),
                                )}
                              </select>
                            </label>
                          )}
                          {info?.instance && Object.keys(info.instance.valves).length > 0 && (
                            <>
                              <label>
                                Valve port
                                <select
                                  value={f.gate}
                                  onChange={(e) =>
                                    update({ gate: e.target.value, confirmed: false })
                                  }
                                >
                                  <option value="">Unmapped</option>
                                  {Object.keys(info.instance.valves).map((k) => (
                                    <option key={k}>{k}</option>
                                  ))}
                                </select>
                              </label>
                              <label>
                                <input
                                  type="checkbox"
                                  disabled={!f.zone || !f.gate}
                                  checked={f.confirmed}
                                  onChange={(e) => update({ confirmed: e.target.checked })}
                                />{' '}
                                Confirm valve to zone mapping
                              </label>
                            </>
                          )}
                        </>
                      )}
                      {line(f) && (
                        <>
                          <label>
                            Elevation change (m)
                            <input
                              type="number"
                              value={f.elevation}
                              onChange={(e) => update({ elevation: e.target.value })}
                            />
                          </label>
                          <label>
                            Length override (m)
                            <input
                              type="number"
                              placeholder={m ? String(blend(m)) : 'Measure on site'}
                              value={length}
                              onChange={(e) => setLength(e.target.value)}
                            />
                          </label>
                          <label>
                            Length source
                            <select value={source} onChange={(e) => setSource(e.target.value)}>
                              <option>Field measurement</option>
                              <option>Surveyed</option>
                              <option>Verified drawing</option>
                            </select>
                          </label>
                          <div className="job-row">
                            <button
                              className="primary"
                              onClick={() => {
                                try {
                                  commit(
                                    accept(
                                      p,
                                      f,
                                      length || (m ? String(blend(m)) : ''),
                                      length ? source : 'Calibrated · ' + cal?.source,
                                    ),
                                  )
                                  setLength('')
                                } catch (e) {
                                  tell(String(e))
                                }
                              }}
                            >
                              Accept length
                            </button>
                            <button className="secondary" onClick={() => reset('Split segment')}>
                              Split segment
                            </button>
                          </div>
                        </>
                      )}
                      <label>
                        Notes and constraints
                        <textarea
                          value={f.notes}
                          onChange={(e) => update({ notes: e.target.value })}
                        />
                      </label>
                      <button
                        className="secondary"
                        onClick={() => {
                          if (
                            info?.instance?.site &&
                            !confirm('Remove this pipe and its installed length?')
                          )
                            return
                          commit(
                            editLayout(
                              {
                                ...p,
                                items: p.items.filter((i) => !i.site || i.id !== f.instance),
                              },
                              { ...l, features: l.features.filter((o) => o !== f) },
                            ),
                          )
                          choose('')
                        }}
                      >
                        Remove feature
                      </button>
                    </>
                  )}
                </div>
              )}
              {!field && (
                <>
                  <details open={!f}>
                    <summary>Layers &amp; source</summary>
                    <label>
                      Layout name
                      <input
                        value={l.name}
                        onChange={(e) => layout({ name: e.target.value }, false)}
                      />
                    </label>
                    {(['showSource', 'showOverlay', 'labels'] as const).map((k, i) => (
                      <label key={k}>
                        <input
                          type="checkbox"
                          checked={l[k]}
                          onChange={(e) => layout({ [k]: e.target.checked }, false)}
                        />
                        {['Original source', 'Editable overlay', 'Labels'][i]}
                      </label>
                    ))}
                    <label>
                      Background
                      <select
                        value={l.background}
                        onChange={(e) =>
                          layout({ background: e.target.value, pdf: 1, calibration: undefined })
                        }
                      >
                        <option value="">{l.page ? 'Marked-up page' : 'Local grid'}</option>
                        {p.job.files.map((file) => (
                          <option key={file.id} value={file.id}>
                            {file.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    {l.background && (
                      <label>
                        PDF page
                        <input
                          type="number"
                          min={1}
                          value={l.pdf}
                          onChange={(e) =>
                            layout({
                              pdf: Math.max(1, Math.floor(+e.target.value)),
                              calibration: undefined,
                            })
                          }
                        />
                      </label>
                    )}
                    <label>
                      Opacity
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step=".05"
                        value={l.opacity}
                        onChange={(e) => layout({ opacity: +e.target.value }, false)}
                      />
                    </label>
                    <div className="job-form">
                      {(['dx', 'dy', 'scale'] as const).map((k, i) => (
                        <label key={k}>
                          {['Offset X', 'Offset Y', 'Image scale'][i]}
                          <input
                            type="number"
                            step={i === 2 ? 0.05 : 1}
                            value={l[k]}
                            onChange={(e) =>
                              layout(
                                {
                                  [k]: i === 2 ? Math.max(0.05, +e.target.value) : +e.target.value,
                                },
                                false,
                              )
                            }
                          />
                        </label>
                      ))}
                    </div>
                    <details>
                      <summary>Feature layers</summary>
                      {tools.map((k) => (
                        <label key={k}>
                          <input
                            type="checkbox"
                            checked={!l.hide.includes(k)}
                            onChange={(e) =>
                              layout(
                                {
                                  hide: e.target.checked
                                    ? l.hide.filter((v) => v !== k)
                                    : [...l.hide, k],
                                },
                                false,
                              )
                            }
                          />
                          {k}
                        </label>
                      ))}
                    </details>
                  </details>
                  <details>
                    <summary>Scale &amp; survey controls</summary>
                    <button className="secondary" onClick={() => reset('Calibrate')}>
                      Mark two points
                    </button>
                    {cal && (
                      <>
                        <p>
                          Set the surveyed position of the first control and the true bearing to the
                          second. Local approximation for small sites.
                        </p>
                        <label>
                          Latitude
                          <input
                            type="number"
                            value={lat}
                            onChange={(e) => setLat(e.target.value)}
                          />
                        </label>
                        <label>
                          Longitude
                          <input
                            type="number"
                            value={lon}
                            onChange={(e) => setLon(e.target.value)}
                          />
                        </label>
                        <label>
                          Bearing (°)
                          <input
                            type="number"
                            value={bearing}
                            onChange={(e) => setBearing(e.target.value)}
                          />
                        </label>
                        <button
                          className="secondary"
                          disabled={
                            !lat ||
                            !lon ||
                            !bearing ||
                            Math.abs(+lat) >= 89.9 ||
                            Math.abs(+lon) > 180 ||
                            +bearing < 0 ||
                            +bearing >= 360
                          }
                          onClick={() =>
                            layout({
                              calibration: {
                                ...cal,
                                geo: { lat: +lat, lon: +lon, bearing: +bearing },
                              },
                            })
                          }
                        >
                          Confirm surveyed transform
                        </button>
                        <button
                          className="text-link"
                          onClick={() => layout({ calibration: undefined })}
                        >
                          Clear calibration
                        </button>
                      </>
                    )}
                  </details>
                </>
              )}
              <label>
                Highlight confirmed open zones
                <select value={scenario} onChange={(e) => setScenario(+e.target.value)}>
                  <option value={-1}>None</option>
                  {p.scenarios.map((s, i) => (
                    <option key={i} value={i}>
                      {s.name || 'Scenario ' + (i ? 'B' : 'A')} · {s.zone || 'No zone'}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
        </section>
      </div>
      <div className="no-print">
        {!field && <Comparison p={p} />}
        <details>
          <summary>Route schedule · {choice.name}</summary>
          <Grid heads={columns} rows={schedule(viewing)} />
        </details>
      </div>
    </>
  )
}
