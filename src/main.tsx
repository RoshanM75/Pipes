import {Breakdown} from './Breakdown'
import {loosePart} from './breakdown'
import { catalog, modules, auxiliary, type Plan } from './catalog'
import {
  identify,
  confirmedAssembly,
  loadSaved,
  storageKey,
  documentFor,
  download,
} from './importSchema'
import { AssemblyContext, useAssembly, prepare } from './AssemblyContext'
import DiagramImporter from './DiagramImporter'
import { useMemo, useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Database,
  Gauge,
  ListFilter,
  CornerDownRight,
  Pencil,
  Download,
  ArrowLeft,
  ArrowRight,
  Box,
  Boxes,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Droplets,
  Info,
  Layers,
  Maximize,
  Minimize,
  Minus,
  Moon,
  Mouse,
  MousePointer2,
  Move3d,
  PanelLeft,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Scan,
  SlidersHorizontal,
  Sun,
  Waypoints,
  X,
} from 'lucide-react'
import { outlets, type Valves } from './pipelineData'
import Viewer from './Viewer'
import Diagram from './Diagram'
import { presets, type View } from './Camera'
import { pieceNames } from './models'
import { Brand, ManifoldIcon, Thumbnail } from './Artwork'
import './style.css'
import { SystemView, type SystemActions } from './SystemView'
import { gatesFor, type Selection } from './system'

function hasWebGL2() {
  try {
    const context = document.createElement('canvas').getContext('webgl2', { antialias: true })
    context?.getExtension('WEBGL_lose_context')?.loseContext()
    return Boolean(context)
  } catch {
    return false
  }
}

const is3D = hasWebGL2()
const Display = is3D ? Viewer : Diagram

type Controls = {
  current: Selection
  choose: (i: number, backup?: boolean, normal?: boolean) => void
  saved: Plan[]
  upload: (edit?: boolean) => void
  dark: boolean
  setDark: (v: boolean) => void
}
const count = modules.length
function Workspace() {
  const [dark, setDark] = useState(false)
  const [saved, setSaved] = useState<Plan[]>(loadSaved)
  const [current, setCurrent] = useState<Selection>(() => {
    let index = 4
    try {
      const n = Number(localStorage.getItem('pipes.active'))
      if (n >= count && saved[n - count]) index = n
    } catch {}
    return { index, backup: false, normal: false }
  })
  const [importing, setImporting] = useState<'new' | 'edit' | null>(null)
  const [revision, setRevision] = useState(0)
  const { index, backup, normal } = current
  const custom = saved[index - count]
  const data = useMemo(
    () => prepare(custom ? confirmedAssembly(custom) : catalog(index, backup, normal)),
    [custom, index, backup, normal],
  )
  function choose(i: number, b = false, n = false) {
    setCurrent({ index: i, backup: b, normal: n })
    try {
      localStorage.setItem('pipes.active', String(i))
    } catch {}
  }
  function save(plan: Plan) {
    const next = saved.slice(),
      slot = importing === 'edit' ? index - count : saved.length
    next[slot] = identify(plan, saved, importing === 'edit' ? slot : undefined)
    const docs = next.map((p) => documentFor(p))
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
      if (!Array.isArray(stored) || stored.length !== saved.length) throw Error('Catalog changed')
      localStorage.setItem(storageKey, JSON.stringify(docs))
    } catch {
      throw Error(
        'Could not save. Check available storage or reload to review changes in another tab.',
      )
    }
    setSaved(next)
    setImporting(null)
    setRevision((n) => n + 1)
    choose(count + slot)
  }
  const upload = (edit = false) => setImporting(edit ? 'edit' : 'new')
  useEffect(() => {
    document.title = data.pipeline.title + ' · Pipes'
  }, [data])
  return (
    <AssemblyContext.Provider value={data}>
      <App
        key={[index, revision].join('-')}
        controls={{ current, choose, saved, upload, dark, setDark }}
      />
      {importing && (
        <div className={'app importer-skin ' + (dark ? 'dark' : '')}>
          <DiagramImporter
            close={() => setImporting(null)}
            save={save}
            knownIds={saved.map((p) => p.moduleId!)}
            existing={importing === 'edit' ? custom : undefined}
          />
        </div>
      )}
    </AssemblyContext.Provider>
  )
}

function ModuleList({ controls, home }: { controls: Controls; home: () => void }) {
  const {
    current: { index },
    choose,
    saved,
    upload,
  } = controls
  const [drawer, setDrawer] = useState(false)
  const [open, setOpen] = useState(false)
  const { pipeline } = useAssembly()
  const icons = [Droplets, Database, Gauge, ListFilter, ManifoldIcon, Waypoints, CornerDownRight]
  const Icon = icons[index] ?? Box
  return (
    <section className="library">
      <button className="upload" onClick={() => upload()}>
        <Plus size={17} />
        Upload Piping Diagram
      </button>
      <div className="module-heading">
        <h2>Modules</h2>
        <button className="link-button" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Close' : 'Browse all (' + (count + saved.length) + ')'}
        </button>
      </div>
      <button
        className="module flex items-center"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-current="page"
      >
        <Icon size={18} />
        <strong>{pipeline.title}</strong>
        <span className="count ml-auto">×{pipeline.runs}</span>
        <ChevronDown size={14} />
      </button>
      {open && (
        <div className="module-list">
          {[...modules, ...saved.map((p) => [p.title, p.runs] as const)].map(([title, runs], i) => (
            <button
              key={i}
              aria-current={i === index ? 'page' : undefined}
              onClick={() => {
                setOpen(false)
                if (i === index) home()
                else choose(i)
              }}
            >
              <span>{i < count ? String(i + 1).padStart(2, '0') : '+'}</span>
              <strong>{title}</strong>
              <b>×{runs}</b>
            </button>
          ))}
        </div>
      )}
      {index >= count && (
        <div className="custom-actions">
          <button onClick={() => upload(true)}>
            <Pencil size={14} />
            Edit
          </button>
          <button onClick={() => download(saved[index - count])}>
            <Download size={14} />
            Export JSON
          </button>
        </div>
      )}
      <button className="aux-toggle" onClick={() => setDrawer(!drawer)} aria-expanded={drawer}>
        <Boxes size={16} />
        Auxiliary fittings
        <ChevronDown size={14} className="ml-auto" />
      </button>
      {drawer && (
        <div className="aux-list">
          {auxiliary.map(([name, n]) => (
            <div key={name}>
              <Breakdown label={name} part={loosePart(name.includes('tee')?'tee':name.includes('elbow')?'elbow':'valve',name,'Size pending')}/>
              <b>×{n}</b>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
function Variants({ controls }: { controls: Controls }) {
  const {
    current: { index, backup, normal },
    choose,
  } = controls
  const { pipeline } = useAssembly()
  return (
    <div className="variants">
      {index === 3 && (
        <select
          aria-label="Filter port"
          value={normal ? 'normal' : 'wash'}
          onChange={(e) => choose(index, backup, e.target.value === 'normal')}
        >
          <option value="wash">Backwash</option>
          <option value="normal">Normal flow</option>
        </select>
      )}
      {[2, 3, 5].includes(index) && (
        <select
          aria-label={index === 5 ? 'Branch' : 'Plan'}
          value={backup ? 'b' : 'a'}
          onChange={(e) => choose(index, e.target.value === 'b', normal)}
        >
          <option value="a">{index === 5 ? 'Option A · Valve' : 'Preferred'}</option>
          <option value="b">{index === 5 ? 'Option B · Adapter' : 'Backup'}</option>
        </select>
      )}
      {pipeline.note && (
        <span className="verify">
          <Info size={13} />
          {pipeline.note}
        </span>
      )}
    </div>
  )
}

function Sidebar({
  controls,
  installModule,
  valves,
  toggle,
  inspect,
  selected,
  home,
  help,
}: {
  controls: Controls
  installModule: () => void
  valves: Valves
  toggle: (id: string) => void
  inspect: (id: string) => void
  selected: string | null
  home: () => void
  help: () => void
}) {
  const { pipeline, gates, partsById, manifold } = useAssembly()
  const componentRows = manifold
    ? [['inlet'], ['mta'], ['manifold'], outlets.map((o) => o.fitting), outlets.map((o) => o.pipe)]
    : pipeline.parts.map((p) => [p.id])
  const [expanded, setExpanded] = useState<string | null>(null)
  const total = Object.values(valves).filter(Boolean).length
  return (
    <aside>
      <ModuleList controls={controls} home={home} />
      <button className="install-module" onClick={installModule} aria-haspopup="dialog">
        <Plus size={16} /> Add to system
      </button>
      <section>
        <h2>Components</h2>
        {componentRows.map((ids) => {
          const p = partsById[ids[0]],
            group = ids.length > 1,
            open = expanded === p.id
          return (
            <div key={p.id}>
              <button
                className={
                  'part flex items-center ' + (selected && ids.includes(selected) ? 'selected' : '')
                }
                aria-expanded={group ? open : undefined}
                onClick={() => (group ? setExpanded(open ? null : p.id) : inspect(p.id))}
              >
                <Thumbnail mesh={p.mesh} />
                <span className="part-label">
                  {p.name}
                  {group && p.mesh === 'pipe' ? 's' : ''}
                  <small>{p.size}</small>
                </span>
                <span className="ml-auto qty">×{ids.length}</span>
                {group && (open ? <ChevronDown size={14} /> : <ChevronRight size={14} />)}
              </button>
              {open && (
                <div className="choices">
                  {ids.map((id, i) => (
                    <button
                      className={selected === id ? 'selected' : ''}
                      key={id}
                      onClick={() => inspect(id)}
                    >
                      {p.name} · {i + 1}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </section>
      {gates.length > 0 && (
        <section className="valves">
          <div className="flex items-center justify-between">
            <h2>Valve controls</h2>
            <span className="open-count">{total} open</span>
          </div>
          {gates.map((o) => (
            <button
              key={o.id}
              className="valve flex items-center"
              role="switch"
              aria-checked={valves[o.id]}
              aria-label={o.name}
              onClick={() => toggle(o.id)}
            >
              <span className="knob">
                <i />
              </span>
              {o.name}
              <small className="ml-auto">{valves[o.id] ? 'Open' : 'Closed'}</small>
              <span className="switch" />
            </button>
          ))}
        </section>
      )}
      <button className="info flex items-center gap-2" onClick={help}>
        <Info size={15} />
        Illustrative model
      </button>
    </aside>
  )
}

function Tool({
  label,
  children,
  active,
  onClick,
}: {
  label: string
  children: ReactNode
  active?: boolean
  onClick: () => void
}) {
  return (
    <button className="tool" aria-pressed={active} onClick={onClick}>
      {children}
      {label}
    </button>
  )
}
function App({ controls }: { controls: Controls }) {
  const { pipeline, partsById, gates, manifold } = useAssembly()
  const { dark, setDark } = controls
  const initialValves = Object.fromEntries(gates.map((o) => [o.id, true]))
  const last = pipeline.steps.length - 1
  const [mobile, setMobile] = useState(innerWidth <= 920)
  const [side, setSide] = useState(!mobile)
  const [full, setFull] = useState(false)
  const [amount, setAmount] = useState(0)
  const [slider, setSlider] = useState(false)
  const [connections, setConnections] = useState(false)
  const [flow, setFlow] = useState(false)
  const [valves, setValves] = useState<Valves>(initialValves)
  const [selected, setSelected] = useState<string | null>(null)
  const [breakdown, setBreakdown] = useState(false)
  const [piece, setPiece] = useState<number | null>(null)
  const [step, setStep] = useState<number | null>(null)
  const [playing, setPlaying] = useState(false)
  const [view, setView] = useState<View>({ name: presets[0], serial: 0 })
  const [free, setFree] = useState(false)
  const [views, setViews] = useState(false)
  const system = useRef<SystemActions>(null)
  const help = useRef<HTMLDialogElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const part = selected ? partsById[selected] : null
  const branch = manifold && outlets.find((o) => o.fitting === selected || o.pipe === selected)
  const panel = step !== null || !!part
  const [previous, setPrevious] = useState(pipeline)
  if (previous !== pipeline) {
    setPrevious(pipeline)
    setValves(gatesFor(pipeline, valves))
    if (selected && previous.parts.find((p) => p.id === selected)?.mesh !== part?.mesh)
      setSelected(null)
    setStep(null)
    setPlaying(false)
    setPiece(null)
    setBreakdown(false)
    setFree(false)
    setView({ name: presets[0], serial: view.serial + 1 })
  }

  function frame(name = presets[0]) {
    setView((v) => ({ name, serial: v.serial + 1 }))
    setFree(false)
    setViews(false)
  }
  function zoom(factor: number) {
    setView((v) => ({ ...v, zoom: factor, serial: v.serial + 1 }))
  }
  function close() {
    setPlaying(false)
    setStep(null)
    setSelected(null)
    setBreakdown(false)
    setPiece(null)
    frame()
  }
  function inspect(id: string) {
    close()
    setSelected(id)
    if (mobile) setSide(false)
  }
  function openStep(index: number, auto = false) {
    close()
    setStep(index)
    setPlaying(auto)
  }
  function toggle(id: string) {
    setValves((old) => ({ ...old, [id]: !old[id] }))
  }
  function upload(edit = false) {
    setPlaying(false)
    controls.upload(edit)
  }
  function showHelp() {
    setPlaying(false)
    help.current?.showModal()
  }

  useEffect(() => {
    if (!playing || step === null) return
    const timer = setTimeout(
      () => (step === pipeline.steps.length - 1 ? setPlaying(false) : openStep(step + 1, true)),
      6500,
    )
    return () => clearTimeout(timer)
  }, [playing, step])
  useEffect(() => {
    const media = matchMedia('(max-width:920px)')
    function resize() {
      setMobile(media.matches)
      setSide(!media.matches)
    }
    function fullscreen() {
      setFull(!!document.fullscreenElement)
    }
    function outside(e: PointerEvent) {
      if (!menu.current?.contains(e.target as Node)) setViews(false)
    }
    media.addEventListener('change', resize)
    document.addEventListener('fullscreenchange', fullscreen)
    document.addEventListener('pointerdown', outside)
    return () => {
      media.removeEventListener('change', resize)
      document.removeEventListener('fullscreenchange', fullscreen)
      document.removeEventListener('pointerdown', outside)
    }
  }, [])
  useEffect(() => {
    function esc(e: KeyboardEvent) {
      if (
        e.key !== 'Escape' ||
        help.current?.open ||
        document.querySelector('dialog.importer[open]')
      )
        return
      if (views) setViews(false)
      else if (mobile && side) setSide(false)
      else if (breakdown) {
        setPiece(null)
        setBreakdown(false)
      } else if (panel) close()
      else if (slider) setSlider(false)
    }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  })
  return (
    <div
      className={
        'app ' + (dark ? 'dark ' : '') + (side ? 'side ' : '') + (panel ? 'inspecting' : '')
      }
    >
      <header className="flex items-center">
        <div className="identity flex items-center justify-between">
          <Brand />
          <button
            className="icon"
            aria-label="Toggle sidebar"
            title="Toggle sidebar"
            aria-expanded={side}
            onClick={() => setSide(!side)}
          >
            <PanelLeft />
          </button>
        </div>
        <div className="heading flex items-center">
          <h1>{pipeline.title}</h1>
          <span className="tag">
            {pipeline.spec ?? (manifold ? '20 mm HDPE' : 'Custom · ×' + pipeline.runs)}
          </span>
          <Variants controls={controls} />
        </div>
        <SystemView
          ref={system}
          current={controls.current}
          custom={controls.saved[controls.current.index - count]}
          valves={valves}
          pause={() => setPlaying(false)}
          onImport={() => upload()}
        />
        <div className="actions flex items-center">
          <div className="theme flex">
            <button
              className="icon"
              title="Bright studio"
              aria-label="Bright studio"
              aria-pressed={!dark}
              onClick={() => setDark(false)}
            >
              <Sun />
            </button>
            <button
              className="icon"
              title="Dark slate"
              aria-label="Dark slate"
              aria-pressed={dark}
              onClick={() => setDark(true)}
            >
              <Moon />
            </button>
          </div>
          <button
            className="icon help"
            title="Viewer help"
            aria-label="Viewer help"
            onClick={showHelp}
          >
            <CircleHelp />
          </button>
          {document.fullscreenEnabled && (
            <button
              className="icon full"
              aria-label={full ? 'Exit fullscreen' : 'Fullscreen'}
              title="Fullscreen"
              onClick={() =>
                full ? document.exitFullscreen() : document.documentElement.requestFullscreen()
              }
            >
              {full ? <Minimize /> : <Maximize />}
            </button>
          )}
        </div>
      </header>
      <div className="work flex">
        {side && mobile && (
          <button className="scrim" aria-label="Close sidebar" onClick={() => setSide(false)} />
        )}
        {side && (
          <Sidebar
            installModule={() => system.current?.add()}
            controls={{ ...controls, upload }}
            {...{ valves, toggle, selected, inspect }}
            help={showHelp}
            home={() => {
              close()
              if (mobile) setSide(false)
            }}
          />
        )}
        <main className="relative flex-1" aria-label="Interactive piping viewer">
          <Display
            key={[controls.current.backup, controls.current.normal].join('-')}
            {...{
              amount,
              flow,
              connections: connections && !panel,
              valves,
              dark,
              selected,
              step,
              breakdown,
              piece,
              view,
              inspect,
              toggle,
              openStep,
            }}
            onOrbit={() => setFree(true)}
            onPiece={(i) => setPiece(i === piece ? null : i)}
          />
          {!is3D ? (
            <div className="view-picker glass diagram-label" title="Enable WebGL 2 for 3D orbit">
              <Layers size={16} />
              2D diagram
            </div>
          ) : (
            <div ref={menu} className="view-picker">
              <button
                className="glass flex items-center gap-2"
                aria-expanded={views}
                onClick={() => setViews(!views)}
              >
                <Box size={17} />
                {free ? 'Custom view' : view.name}
                <ChevronDown size={14} />
              </button>
              {views && (
                <div className="glass menu">
                  {presets.map((name) => (
                    <button
                      key={name}
                      onClick={() => {
                        if (breakdown) {
                          setBreakdown(false)
                          setPiece(null)
                        }
                        frame(name)
                      }}
                    >
                      {name}
                      {!free && name === view.name && <Check size={15} />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {!panel && (
            <div className="zoom glass">
              <button
                className="icon"
                title="Zoom in"
                aria-label="Zoom in"
                onClick={() => zoom(1.25)}
              >
                <Plus />
              </button>
              <button
                className="icon"
                title="Zoom out"
                aria-label="Zoom out"
                onClick={() => zoom(0.8)}
              >
                <Minus />
              </button>
              <button
                className="icon"
                title="Fit to view"
                aria-label="Fit to view"
                onClick={() => frame(view.name)}
              >
                <Scan />
              </button>
            </div>
          )}
          {mobile && (
            <button
              className="glass mobile-valves flex gap-2 items-center"
              onClick={() => setSide(true)}
            >
              <SlidersHorizontal size={16} />
              {gates.length ? 'Valves' : 'Modules'}
            </button>
          )}
          {panel && (
            <section className={'card glass ' + (breakdown ? 'apart' : '')} aria-live="polite">
              <button className="icon close" title="Close" aria-label="Close card" onClick={close}>
                <X />
              </button>
              {part && (
                <>
                  <h2>
                    {breakdown
                      ? 'Valve breakdown'
                      : branch
                        ? 'Outlet ' + branch.number
                        : 'Part inspection'}
                  </h2>
                  <h3>{part.name}</h3>
                  {breakdown ? (
                    <>
                      <p>
                        Illustrative internals · Select a piece to highlight it across all four
                        outlets.
                      </p>
                      <div className="pieces">
                        {pieceNames.map((name, i) => (
                          <button
                            key={name}
                            aria-pressed={piece === i}
                            onClick={() => setPiece(piece === i ? null : i)}
                          >
                            <b>{i + 1}</b>
                            {name}
                          </button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <>
                      <dl>
                        <div>
                          <dt>Size</dt>
                          <dd>{part.size}</dd>
                        </div>
                        <div>
                          <dt>Assembly runs</dt>
                          <dd>×{pipeline.runs}</dd>
                        </div>
                      </dl>
                      <h4>Connection</h4>
                      <p>{part.method}</p>
                      {part.fitmentUnconfirmed && <p>Fitment to verify</p>}
                      {part.verifiedTip && <p>{part.verifiedTip}</p>}
                    </>
                  )}
                  {!breakdown&&<Breakdown part={part} pause={()=>setPlaying(false)}/>}
                  {part.mesh === 'manifold' && (
                    <button
                      className="primary flex items-center justify-center gap-2 w-full"
                      onClick={() => {
                        setBreakdown(!breakdown)
                        setPiece(null)
                        frame()
                      }}
                    >
                      {breakdown ? (
                        <>
                          <ArrowLeft size={16} />
                          Reassemble valve
                        </>
                      ) : (
                        <>
                          <Layers size={16} />
                          Breakdown
                        </>
                      )}
                    </button>
                  )}
                </>
              )}
              {step !== null && (
                <>
                  <h2>
                    Guide · Step {step + 1} of {pipeline.steps.length}
                  </h2>
                  <h3>{pipeline.steps[step]?.title}</h3>
                  <p>{pipeline.steps[step]?.text}</p>
                  <div className="progress flex gap-1">
                    {pipeline.steps.map((s, i) => (
                      <button
                        key={i}
                        aria-label={'Go to ' + s.title}
                        className={step >= i ? 'done' : ''}
                        onClick={() => openStep(i)}
                      />
                    ))}
                  </div>
                  <div className="tour flex gap-2">
                    <button
                      className="secondary flex gap-1 items-center justify-center"
                      onClick={() =>
                        step === last && !playing ? openStep(0, true) : setPlaying(!playing)
                      }
                    >
                      {playing ? (
                        <>
                          <Pause size={14} />
                          Pause
                        </>
                      ) : (
                        <>
                          <Play size={14} />
                          {step === last ? 'Replay' : 'Play'}
                        </>
                      )}
                    </button>
                    <button
                      className="primary flex-1 flex gap-1 items-center justify-center"
                      onClick={() => (step === last ? close() : openStep(step + 1))}
                    >
                      {step === last ? 'Finish' : 'Next step'}
                      <ArrowRight size={15} />
                    </button>
                  </div>
                </>
              )}
            </section>
          )}
          <div className="bottom">
            {slider && !panel && (
              <div className="glass slider flex items-center gap-3">
                <label htmlFor="spread">Explode</label>
                <input
                  id="spread"
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(amount * 100)}
                  onChange={(e) => setAmount(Number(e.target.value) / 100)}
                />
                <output>{Math.round(amount * 100)}%</output>
                <button className="icon" aria-label="Hide slider" onClick={() => setSlider(false)}>
                  <X size={15} />
                </button>
              </div>
            )}
            <nav aria-label="Viewer tools" className="dock glass flex items-center">
              <Tool
                label={amount ? 'Assemble' : 'Explode'}
                active={amount > 0}
                onClick={() => {
                  if (panel) close()
                  setSlider(!amount)
                  setAmount(amount ? 0 : 1)
                  setConnections(!amount)
                }}
              >
                {amount ? <Box /> : <Boxes />}
              </Tool>
              <Tool
                label="Guide"
                active={step !== null}
                onClick={() => (step === null ? openStep(0) : close())}
              >
                <Play />
              </Tool>
              <span />
              <Tool
                label="Connections"
                active={connections && !panel}
                onClick={() => {
                  if (panel) close()
                  setConnections(panel || !connections)
                }}
              >
                <Waypoints />
              </Tool>
              <Tool
                label="Water flow"
                active={flow && !breakdown}
                onClick={() => {
                  if (panel) close()
                  setSlider(false)
                  setFlow(breakdown || !flow)
                }}
              >
                <Droplets />
              </Tool>
              <span />
              <Tool label="Reset view" onClick={() => (breakdown ? frame() : close())}>
                <RotateCcw />
              </Tool>
            </nav>
            <div className="hints flex items-center justify-center">
              <Move3d />
              {is3D ? 'Drag to orbit' : 'Enable WebGL 2 for 3D'}
              <i />
              <Mouse />
              Scroll to zoom
              <i />
              <MousePointer2 />
              Click to inspect
            </div>
          </div>
        </main>
      </div>
      <dialog ref={help} className="card glass help-card">
        <button
          className="icon close"
          aria-label="Close help"
          onClick={() => help.current?.close()}
        >
          <X />
        </button>
        <h2>Viewer help</h2>
        <h3>Explore the assembly</h3>
        <p>
          {is3D
            ? 'Drag to orbit. Scroll or pinch to zoom.'
            : 'WebGL 2 is unavailable. The interactive 2D diagram supports zoom, part selection, valve controls and the guide.'}{' '}
          Select a part in the viewer or sidebar to inspect it. The numbered markers open guide
          steps.
        </p>
        <p>
          Open System View to manage a route, estimate purchases and compare hydraulics. Choose
          Import to work from a photo, PDF, notes or a saved assembly.
        </p>
        <p>
          Choose Water flow to see direction. Use the switches on assemblies with valves. Choose
          Browse all to change modules.
        </p>
        <p>
          Explode separates joints. For the valve internals, select the manifold body and choose
          Breakdown. Press Escape to go back.
        </p>
        <p>
          <strong>Illustrative model.</strong> Dimensions, internal pieces and flow are schematic.
          The model shows connections, not installation or pressure specifications.
        </p>
      </dialog>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<Workspace />)
