import { amounts, materialHeads } from './exchange'
import { ExportWorkbook } from './ExchangeUI'
import { Materials } from './Materials'
import { useState } from 'react'
import {
  active,
  issues,
  stockKey,
  result,
  stateOf,
  columns,
  schedule,
  csv,
  backup,
  type Work,
  type Result,
} from './workspace'
import { resolve } from './system'
import { cases, concerns, notes, sheet, layoutFile, mapImage } from './sources'
import { download } from './files'
import type { ReactNode } from 'react'

export type Edit = { p: Work; save: (p: Work) => void | boolean }
export function Grid({ heads, rows }: { heads: string[]; rows: ReactNode[][] }) {
  return (
    <div className="grid-scroll">
      <table>
        <thead>
          <tr>
            {heads.map((h, i) => (
              <th key={i}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((v, k) => (
                <td key={k}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
export function Activity({ p }: { p: Work }) {
  const l = active(p)
  return (
    <div className="job-stats">
      {[0, 1, -1].map((i) => {
        const r = p.job.history.find((x) => x.kind === i && x.layout === l.id)
        const draft = result(p, i)
        return (
          <div key={i}>
            <small>{draft.title}</small>
            <strong>
              {r ? stateOf(p, r) : draft.missing.length ? 'Missing inputs' : 'Ready to save'}
            </strong>
            <span>{r?.output ?? draft.output}</span>
          </div>
        )
      })}
    </div>
  )
}
export function Capture({ p, save, kind }: { kind: number } & Edit) {
  const [checked, check] = useState(false)
  const r = result(p, kind)
  const last = p.job.history.find((v) => v.kind === kind && v.layout === r.layout)
  const ready = !r.missing.length
  return (
    <div className="capture">
      {kind >= 0 && (
        <label>
          <input type="checkbox" checked={checked} onChange={(e) => check(e.target.checked)} /> I
          verified this single route, valve states, equipment and inputs
        </label>
      )}
      <button
        className="secondary"
        disabled={!ready}
        onClick={() => {
          save({ ...p, job: { ...p.job, history: [result(p, kind, checked), ...p.job.history] } })
          check(false)
        }}
      >
        Save {r.title}
      </button>
      {last && (
        <small>
          Last saved · {last.date.slice(0, 10)} · {stateOf(p, last)}
        </small>
      )}
      {!ready && (
        <small>
          {r.missing.length} inputs needed · {r.missing[0]}
        </small>
      )}
    </div>
  )
}
export function History({ p, save, report = false }: Edit & { report?: boolean }) {
  const change = (r: Result, patch: Partial<Result>) =>
    save({
      ...p,
      job: { ...p.job, history: p.job.history.map((x) => (x === r ? { ...r, ...patch } : x)) },
    })
  return (
    <>
      <h3>{report ? 'Selected results and inputs' : 'Saved results'}</h3>
      {!p.job.history.length && (
        <p>
          Save a result after completing the required inputs. Earlier values stay here when the
          route changes.
        </p>
      )}
      {p.job.history
        .filter((r) => !report || r.included)
        .map((r) => {
          const ref = cases.find((c) => c.id === r.reference)
          return (
            <section className="box" key={r.id}>
              <div className="job-row">
                <b>
                  {r.title} · {stateOf(p, r)}
                </b>
                <small>
                  {p.job.layouts.find((l) => l.id === r.layout)?.name} · R{r.revision} ·{' '}
                  {r.date.slice(0, 10)}
                </small>
                {!report && (
                  <label>
                    <input
                      type="checkbox"
                      checked={r.included}
                      onChange={(e) => change(r, { included: e.target.checked })}
                    />{' '}
                    Include in report
                  </label>
                )}
              </div>
              <div className="job-row">
                <strong>{r.output}</strong>
                {ref && (
                  <span>
                    Historical Case {ref.id} · Hf {ref.total} · p. 1
                  </span>
                )}
              </div>
              {r.kind !== -1 && (
                <p>
                  {r.verified ? 'User-verified single path' : 'Unverified inputs'} · Darcy–Weisbach
                  · g = 9.80665 m/s² · No demand on other outlets.
                </p>
              )}
              {r.verified && p.job.s2s && !report && (
                <label>
                  Confirmed worksheet mapping for this revision
                  <select
                    value={r.reference}
                    onChange={(e) => change(r, { reference: +e.target.value })}
                  >
                    <option value={0}>No confirmed mapping</option>
                    {cases.map((c) => (
                      <option key={c.id} value={c.id}>
                        Case {c.id} · {c.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <details open={report}>
                <summary>Input record</summary>
                <pre>{JSON.stringify(JSON.parse(r.inputs), null, 2)}</pre>
              </details>
            </section>
          )
        })}
    </>
  )
}
export function References({ p, save }: Edit) {
  if (!p.job.s2s) return null
  return (
    <>
      <h3>Reference Calculations</h3>
      <p>
        Historical reference ·{' '}
        <a href="./site/s2s/ref-1.webp" target="_blank" rel="noreferrer">
          {sheet} · p. 1
        </a>{' '}
        ·{' '}
        <a href="./site/s2s/ref-2.webp" target="_blank" rel="noreferrer">
          p. 2
        </a>
      </p>
      <p>
        {notes} Enter verified values separately. Map a worksheet case only after saving a verified
        scenario.
      </p>
      {cases.map((c) => (
        <details key={c.id} className="box">
          <summary>
            Case {c.id} · {c.title} · Hf {c.total}
          </summary>
          <Grid
            heads={[
              'Friction section',
              'iPad dimension',
              'Real pipe length (m)',
              'Emitters',
              'Flow rate, Q (m/s)',
              'Hf',
            ]}
            rows={[...c.rows, [c.subtotal, c.drawing, c.real, '', '', c.total]]}
          />
        </details>
      ))}
      <h3>Source review</h3>
      <p>
        Record a checked correction or confirmation. Review notes never change the printed cells or
        feed a live result.
      </p>
      {concerns.map((c, i) => (
        <label key={i}>
          {c}
          <input
            placeholder="Review decision and evidence"
            value={p.job.reviews[i] ?? ''}
            onChange={(e) =>
              save({ ...p, job: { ...p.job, reviews: { ...p.job.reviews, [i]: e.target.value } } })
            }
          />
        </label>
      ))}
    </>
  )
}
export function packFiles(p: Work) {
  return (
    <div className="job-row no-print">
      <button className="primary" onClick={() => window.print()}>
        Print / Save PDF
      </button>
      <button
        className="secondary"
        onClick={() => download('schedule.csv', csv([columns, ...schedule(p)]))}
      >
        Schedule CSV
      </button>
      <button
        className="secondary"
        onClick={() => download('estimate.csv', csv([materialHeads, ...amounts(p)]))}
      >
        Estimate CSV
      </button>
      <ExportWorkbook p={p} />
      <button
        className="secondary"
        onClick={() => download('pipes-project.json', backup(p), 'application/json')}
      >
        Project backup
      </button>
      <small>Backup keeps photo links and notes. Reattach original files after restore.</small>
    </div>
  )
}
export function Report({ p, save, children }: Edit & { children: ReactNode }) {
  const j = p.job,
    l = active(p)
  return (
    <article className="report">
      {packFiles(p)}
      <h3>Print / Export Project Pack</h3>
      <h4>
        {p.name} · {j.status}
      </h4>
      <p>
        {j.client} · {j.site} · {j.address} · {j.start || 'Start unset'} – {j.end || 'Finish unset'}
      </p>
      <p>{j.notes}</p>
      <b>
        {l.name} · R{l.rev} · Generated {new Date().toLocaleDateString()}
      </b>
      <Activity p={p} />
      {children}
      <h3>Segment and valve schedule</h3>
      <p>Traces require field confirmation. The CSV includes full notes and linked instance IDs.</p>
      <div className="print-routes">
        <Grid
          heads={[
            'Segment',
            'Label',
            'From → To',
            'Size',
            'Length m',
            'Source',
            'Zone',
            'Part / valve',
            'Status',
          ]}
          rows={schedule(p).map((r) => [
            r[0],
            r[1],
            r[5] ? r[3] + ' → ' + r[4] : '—',
            r[6],
            r[7],
            r[8],
            r[9],
            r[10] + (r[15] ? ' · ' + r[15] : ''),
            r[12],
          ])}
        />
      </div>
      <h3>Installed route</h3>
      {p.items.map((i) => (
        <p key={i.id}>
          {i.id} · {resolve(i).title} · {i.terminal} · {JSON.stringify(i.valves)} ·{' '}
          {resolve(i).parts.map(stockKey).join(', ')}
        </p>
      ))}
      <History p={p} save={save} report />
      <Materials p={p} save={save} report />
      <h3>Open review items</h3>
      <div className="review-list">
        {issues(p).map((v, i) => (
          <p key={i}>{v}</p>
        ))}
      </div>
      <h3>References</h3>
      {j.s2s && (
        <>
          <a href={mapImage(l.page || 1)} target="_blank" rel="noreferrer">
            {layoutFile} · p. {l.page || 1}
          </a>
          <p>
            {sheet} · {notes}
          </p>
          {cases.map((c) => (
            <p key={c.id}>
              Case {c.id} · {c.title} · {c.subtotal} = {c.total}
            </p>
          ))}
          {Object.entries(j.reviews).map(([i, t]) => (
            <p key={i}>
              {concerns[+i]} · {t}
            </p>
          ))}
        </>
      )}
      <p>
        Files to reattach after restoring a backup ·{' '}
        {j.files.map((f) => f.name).join(', ') || 'None'}.
      </p>
    </article>
  )
}
