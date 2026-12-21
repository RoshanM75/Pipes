import { PhotoGallery } from './Photos'
import { useState, useRef, useLayoutEffect } from 'react'
import {
  FolderOpen,
  ArrowRight,
  X,
  Map,
  ClipboardList,
  Files,
  Calculator,
  Layers3,
  Boxes,
  ClipboardCheck,
  ListChecks,
} from 'lucide-react'
import {
  active,
  duplicate,
  issues,
  newWork,
  restore,
  uid,
  type Work,
  type Job,
  type Book,
} from './workspace'
import { resolve } from './system'
import { Materials, MaterialsCheck, Closeout } from './Materials'
import { replaceWork, type Check } from './purchasing'
import { Activity, History, References, Report } from './Records'
import { binary, download } from './files'
import { mapImage, layoutFile, stockFile, sheet } from './sources'
import './projects.css'
import { SitePlan } from './SitePlan'
import { PlanMap } from './PlanMap'

const sections = [
  'Projects',
  'Overview',
  'Site Layout',
  'Calculations',
  'Materials & Stock',
  'Reports',
  'Materials Check',
  'Closeout',
]
const icons = [FolderOpen, ClipboardList, Map, Calculator, Boxes, Files, ClipboardCheck, ListChecks]
export function Projects({
  book,
  store,
  system,
  close,
  initial = 0,
  target,
  conflict,
}: {
  conflict: string
  target: { id: string; tab: number }
  book: Book
  store: (b: Book) => boolean
  system: (tab: number, id?: string) => void
  close: () => void
  initial?: number
}) {
  const [focus, pick] = useState('')
  useLayoutEffect(() => {
    pick(target.id)
    setTab(target.tab)
  }, [target])
  const dialog = useRef<HTMLDialogElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const [tab, setTab] = useState(initial),
    [name, setName] = useState(''),
    [message, tell] = useState('')
  const p = book.projects.find((v) => v.id === book.active)!,
    j = p.job,
    l = active(p)
  useLayoutEffect(() => {
    const d = dialog.current!
    d.showModal()
    return () => d.close()
  }, [])
  function go(v: number) {
    setTab(v)
    tell('')
    content.current?.scrollTo(0, 0)
  }
  function commit(b: Book) {
    const ok = store(b)
    tell(ok ? '' : 'Could not save. Check storage space or reload to recover changes.')
    return ok
  }
  function save(next: Work) {
    return commit(replaceWork(book, next))
  }
  function patch(values: Partial<Job>) {
    save({ ...p, job: { ...j, ...values } })
  }
  function open(next: Work, add = false) {
    if (
      commit({ ...book, active: next.id, projects: add ? [...book.projects, next] : book.projects })
    ) {
      pick('')
      go(1)
      setName('')
    }
  }
  function jump(c: Check) {
    if (c.kind === 'assembly') return system(1, c.id)
    if (c.kind === 'map') {
      pick(c.id)
      go(2)
      return
    }
    if (c.kind === 'plan') {
      go(c.id === 'check' ? 6 : 2)
      return
    }
    go(4)
    requestAnimationFrame(() => {
      const el = document.getElementById(c.kind + '-' + c.id)
      el?.scrollIntoView({ block: 'center' })
      el?.closest('tr,section')
        ?.querySelector<HTMLElement>('input:not([type=file]):not(:disabled),select:not(:disabled)')
        ?.focus({ preventScroll: true })
    })
  }
  const edit = { p, save }
  const pending = tab === 1 ? issues(p) : []
  async function attach(file: File) {
    const ref = { id: uid(), name: file.name }
    try {
      if (file.size > 60 * 1024 ** 2) throw Error('Maximum reference size is 60 MB.')
      await binary(ref, file)
      const old = j.files.find((f) => !f.photo && f.name === file.name && f.missing)
      patch({
        files: old ? j.files.map((f) => (f === old ? ref : f)) : [...j.files, ref],
        layouts: j.layouts.map((x) =>
          old && x.background === old.id ? { ...x, background: ref.id } : x,
        ),
      })
    } catch (e) {
      tell(String(e))
    }
  }
  return (
    <dialog className="importer job" aria-label="Projects" ref={dialog} onCancel={close}>
      <div className="job-head no-print">
        <span className="job-icon">
          <Layers3 size={21} />
        </span>
        <div>
          <small>PROJECTS · LOCAL WORKSPACE</small>
          <h3>{tab === 0 ? 'Your irrigation projects' : p.name || 'Untitled project'}</h3>
        </div>
        <button className="icon ml-auto" aria-label="Close projects" onClick={close}>
          <X />
        </button>
      </div>
      <nav className="job-tabs no-print" aria-label="Project sections">
        {[0, 1, 2, 3, 4, 6, 7, 5].map((i) => {
          const label = sections[i]
          const Icon = icons[i]
          return (
            <button
              key={i}
              disabled={i !== 0 && j.archived}
              aria-current={tab === i ? 'page' : undefined}
              onClick={() => go(i)}
            >
              <Icon size={16} />
              {label}
            </button>
          )
        })}
        <button onClick={() => system(0)}>
          System View <ArrowRight size={15} />
        </button>
      </nav>
      {(conflict || message) && (
        <p className="problem" role="alert">
          {conflict || message}
        </p>
      )}
      <div
        ref={content}
        className={'job-body ' + (tab === 2 ? 'layout-body' : '')}
        key={p.id + tab}
      >
        {tab === 0 && (
          <>
            <div className="job-banner">
              <h3>Start a project</h3>
              <p>
                Plans and attachments stay in this browser. Export a backup before clearing site
                data.
              </p>
              <div className="job-row">
                <input
                  aria-label="New project name"
                  placeholder="Project name"
                  value={name}
                  maxLength={90}
                  onChange={(e) => setName(e.target.value)}
                />
                <button
                  className="primary"
                  onClick={() => open(newWork(name.trim() || 'S2S irrigation', true), true)}
                >
                  Use S2S example
                </button>
                <button
                  className="secondary"
                  onClick={() => open(newWork(name.trim() || 'New project'), true)}
                >
                  Blank project
                </button>
                <button
                  className="secondary"
                  onClick={() =>
                    open(
                      {
                        ...newWork(name.trim() || p.name + ' route'),
                        ...structuredClone({ items: p.items, scenarios: p.scenarios }),
                      },
                      true,
                    )
                  }
                >
                  Copy active system
                </button>
              </div>
            </div>
            <h3>Project library</h3>
            {book.projects
              .slice()
              .sort((a, b) => Number(a.job.archived) - Number(b.job.archived))
              .map((v) => (
                <section className="project-tile" key={v.id}>
                  <div>
                    <strong>{v.name || 'Untitled'}</strong>
                    <p>
                      {v.job.archived ? 'Archived' : v.id === p.id ? 'Active' : v.job.status} ·{' '}
                      {v.job.layouts.length} layouts · {v.items.length} installed
                    </p>
                  </div>
                  <div className="job-row">
                    {!v.job.archived && (
                      <button className="primary" onClick={() => open(v)}>
                        Open
                      </button>
                    )}
                    <button className="secondary" onClick={() => open(duplicate(v), true)}>
                      Duplicate
                    </button>
                    <button
                      className="secondary"
                      onClick={() => {
                        const projects = book.projects.map((x) =>
                          x === v ? { ...v, job: { ...v.job, archived: !v.job.archived } } : x,
                        )
                        if (!projects.some((x) => !x.job.archived))
                          projects.push(newWork('New project'))
                        commit({
                          ...book,
                          projects,
                          active: v.id === p.id ? projects.find((x) => !x.job.archived)!.id : p.id,
                        })
                      }}
                    >
                      {v.job.archived ? 'Unarchive' : 'Archive'}
                    </button>
                  </div>
                </section>
              ))}
            <label>
              Restore a v1 backup as a separate project · reattach local files and photos
              <input
                type="file"
                accept=".json"
                onChange={async (e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (file)
                    try {
                      if (file.size > 6 * 1024 ** 2) throw Error('File too large')
                      open(restore(await file.text()), true)
                    } catch {
                      tell('Invalid project backup. Existing projects were preserved.')
                    }
                }}
              />
            </label>
          </>
        )}
        {tab === 1 && (
          <>
            <div className="job-banner">
              <small>ACTIVE LAYOUT · R{l.rev}</small>
              <h3>{l.name}</h3>
              <div className="job-row">
                <button className="primary" onClick={() => go(2)}>
                  Open Site Layout <ArrowRight size={16} />
                </button>
                <button className="secondary" onClick={() => system(0)}>
                  Installed route · {p.items.length}
                </button>
                <span>{pending.length} open review items</span>
              </div>
            </div>
            <Activity p={p} />
            <div className="job-columns">
              <div>
                <h3>Project details</h3>
                <div className="job-form">
                  <label>
                    Project name
                    <input
                      value={p.name}
                      maxLength={90}
                      onChange={(e) => save({ ...p, name: e.target.value })}
                    />
                  </label>
                  <label>
                    Status
                    <select value={j.status} onChange={(e) => patch({ status: e.target.value })}>
                      {['Planning', 'In review', 'Installing', 'Complete'].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  {(['client', 'site', 'address', 'start', 'end'] as const).map((k, i) => (
                    <label key={k}>
                      {['Client or team', 'Site name', 'Site address', 'Start date', 'End date'][i]}
                      <input
                        type={i >= 3 ? 'date' : 'text'}
                        value={j[k]}
                        onChange={(e) => patch({ [k]: e.target.value })}
                      />
                    </label>
                  ))}
                </div>
                <label>
                  Notes
                  <textarea value={j.notes} onChange={(e) => patch({ notes: e.target.value })} />
                </label>
              </div>
              <div>
                <h3>Installed route</h3>
                {p.items.map((i) => (
                  <button className="text-link" key={i.id} onClick={() => system(0, i.id)}>
                    {resolve(i).title} · {i.terminal || 'Outlet pending'}
                  </button>
                ))}
                {!p.items.length && (
                  <p>
                    Return to the catalog and choose Add to system, or accept a length on the map.
                  </p>
                )}
                <h3>References</h3>
                {j.s2s && (
                  <p>
                    <a href={mapImage(l.page || 1)} target="_blank" rel="noreferrer">
                      {layoutFile}
                    </a>{' '}
                    · {stockFile} · {sheet}
                  </p>
                )}
                <label>
                  Attach PDF or image
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      e.target.value = ''
                      if (f) void attach(f)
                    }}
                  />
                </label>
                {j.files
                  .filter((f) => !f.photo)
                  .map((f) => (
                    <button
                      key={f.id}
                      className="text-link"
                      onClick={() =>
                        binary(f)
                          .then((data) => download(f.name, data))
                          .catch((e) => tell(String(e)))
                      }
                    >
                      {f.missing ? 'Reattach · ' : ''}
                      {f.name}
                    </button>
                  ))}
                <PhotoGallery {...edit} />
                <details>
                  <summary>Open review items ({pending.length})</summary>
                  {pending.map((v, i) => (
                    <p key={i}>{v}</p>
                  ))}
                </details>
              </div>
            </div>
          </>
        )}
        {tab === 2 && <SitePlan {...edit} system={system} focus={focus} pick={pick} />}
        {tab === 3 && (
          <>
            <div className="job-row">
              <h3>
                Calculations · {l.name} · R{l.rev}
              </h3>
              <button className="primary" onClick={() => system(2)}>
                Hydraulics
              </button>
              <button className="secondary" onClick={() => system(1)}>
                Purchase estimate
              </button>
            </div>
            <Activity p={p} />
            <History {...edit} />
            <References {...edit} />
          </>
        )}
        {tab === 4 && (
          <>
            <button className="secondary" onClick={() => system(1)}>
              Edit installed prices and lengths
            </button>
            <Materials {...edit} jump={jump} book={book} />
          </>
        )}
        {tab === 6 && <MaterialsCheck {...edit} jump={jump} />}
        {tab === 7 && <Closeout {...edit} />}
        {tab === 5 && (
          <Report {...edit}>
            <PlanMap p={p} printing />
          </Report>
        )}
      </div>
    </dialog>
  )
}
