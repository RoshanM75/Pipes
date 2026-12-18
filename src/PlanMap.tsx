import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { active, area, line, linked, type Work, type XY } from './workspace'
import { mapImage } from './sources'
import { cropY } from './traces'
import { preview } from './preview'
import { binary } from './files'
import { distance } from './routing'
import { Minus, Plus, Maximize } from 'lucide-react'
import './map.css'

type MapProps = {
  p: Work
  selected?: string
  pick?: (id: string) => void
  place?: (xy: XY, r: number) => void
  draft?: XY[]
  move?: (i: number, xy: XY) => void
  printing?: boolean
  scenario?: number
}

export function PlanMap({
  p,
  selected,
  pick,
  place,
  draft = [],
  move,
  printing,
  scenario = -1,
}: MapProps) {
  const l = active(p),
    c = l.calibration
  function fitted() {
    let x0 = 0,
      y0 = 0,
      x1 = 650,
      y1 = 488
    for (const f of l.features)
      for (const [x, y] of f.points) {
        x0 = Math.min(x0, x - 10)
        y0 = Math.min(y0, y - 10)
        x1 = Math.max(x1, x + 10)
        y1 = Math.max(y1, y + 10)
      }
    const z = Math.min(650 / (x1 - x0), 488 / (y1 - y0))
    return { x: (x0 + x1 - 650 / z) / 2, y: (y0 + y1 - 488 / z) / 2, z }
  }
  const [view, setView] = useState(fitted),
    [custom, changeImage] = useState(''),
    [error, tell] = useState('')
  const svg = useRef<SVGSVGElement>(null)
  const drag = useRef<{ start: XY; point: XY; id: string; vertex?: number } | undefined>(undefined)
  const [pan, offset] = useState<XY>([0, 0])
  const [vertex, setVertex] = useState<{ i: number; xy: XY }>()
  const ref = p.job.files.find((f) => f.id === l.background)
  useEffect(() => {
    let cancelled = false
    changeImage('')
    tell('')
    if (ref)
      binary(ref)
        .then((f) => preview(f, l.pdf, 60))
        .then((v) => {
          if (!cancelled) changeImage(v.image)
        })
        .catch((e) => {
          if (!cancelled) tell('Background unavailable · ' + e.message)
        })
    return () => {
      cancelled = true
    }
  }, [ref, l.pdf])
  const zoom = (factor: number) => {
    const z = Math.max(0.45, Math.min(9, view.z * factor))
    setView({ x: view.x + 325 / view.z - 325 / z, y: view.y + 244 / view.z - 244 / z, z })
  }
  function xy(e: PointerEvent<SVGSVGElement>): XY {
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      svg.current!.getScreenCTM()!.inverse(),
    )
    return [Math.round(pt.x * 10) / 10, Math.round(pt.y * 10) / 10]
  }
  function down(e: PointerEvent<SVGSVGElement>) {
    if (printing || e.button !== 0) return
    const el = (e.target as Element).closest<SVGElement>('[data-id]')
    drag.current = {
      start: [e.clientX, e.clientY],
      point: xy(e),
      id: el?.dataset.id || '',
      vertex: el?.dataset.vertex === undefined ? undefined : Number(el.dataset.vertex),
    }
    svg.current?.setPointerCapture(e.pointerId)
  }
  function moving(e: PointerEvent<SVGSVGElement>) {
    const d = drag.current
    if (!d) return
    if (d.vertex !== undefined) {
      setVertex({ i: d.vertex, xy: xy(e) })
      return
    }
    const k = 650 / svg.current!.clientWidth / view.z
    offset([(e.clientX - d.start[0]) * k, (e.clientY - d.start[1]) * k])
  }
  function up(e: PointerEvent<SVGSVGElement>) {
    const d = drag.current
    if (!d) return
    drag.current = undefined
    offset([0, 0])
    setVertex(undefined)
    if (d.vertex !== undefined) {
      if (distance(xy(e), d.point) > 0.5) move?.(d.vertex, xy(e))
      return
    }
    if (distance([e.clientX, e.clientY], d.start) > 4) {
      setView({ ...view, x: view.x - pan[0], y: view.y - pan[1] })
      return
    }
    if (place) place(d.point, 7 / view.z)
    else pick?.(d.id)
  }
  const scale = c
    ? (c.geo ? 'Survey control' : 'Calibrated') +
      ' · ' +
      (c.metres / distance(c.a, c.b)).toFixed(3) +
      ' m/px · ' +
      c.source
    : 'Uncalibrated · local pixels'
  const shown = l.features
    .filter((f) => !l.hide.includes(f.kind))
    .sort((a, b) => Number(area(b)) - Number(area(a)) || Number(line(b)) - Number(line(a)))
  const openZones = new Set(
    l.features
      .filter(
        (f) =>
          f.confirmed &&
          f.zone &&
          f.zone === p.scenarios[scenario]?.zone &&
          f.gate &&
          (p.scenarios[scenario]?.gates?.[f.instance]?.[f.gate] ??
            linked(p, f).instance?.valves[f.gate]),
      )
      .map((f) => f.zone),
  )
  return (
    <figure className="site-figure">
      <div className="map-frame">
        <svg
          ref={svg}
          aria-label="Site drawing"
          className={'site-map ' + (place ? 'placing' : '')}
          viewBox={[view.x - pan[0], view.y - pan[1], 650 / view.z, 488 / view.z].join(' ')}
          onPointerDown={down}
          onPointerMove={moving}
          onPointerUp={up}
          onPointerCancel={() => {
            drag.current = undefined
            offset([0, 0])
            setVertex(undefined)
          }}
        >
          <defs>
            <clipPath id={'extent-' + l.id}>
              <rect width="650" height="488" />
            </clipPath>
          </defs>
          {l.showSource && (
            <g
              opacity={l.opacity}
              transform={'translate(' + l.dx + ' ' + l.dy + ') scale(' + l.scale + ')'}
              clipPath={'url(#extent-' + l.id + ')'}
            >
              {ref
                ? custom && (
                    <image
                      href={custom}
                      width="650"
                      height="488"
                      preserveAspectRatio="xMidYMid meet"
                    />
                  )
                : l.page > 0 && (
                    <image
                      href={mapImage(l.page)}
                      x="-102"
                      y={-cropY[l.page]}
                      width="850"
                      height="1100"
                    />
                  )}
            </g>
          )}
          {l.showOverlay &&
            shown.map((f) => {
              const chosen = selected === f.id,
                points =
                  chosen && vertex
                    ? f.points.map((v, i) => (i === vertex.i ? vertex.xy : v))
                    : f.points
              const coords = points.map((v) => v.join(',')).join(' ')
              const [x, y] = points[0]
              const valve = f.kind.includes('valve')
              const title = f.name + ' · ' + f.kind
              const blue = f.name.startsWith('Red-blue')
              const labelX = blue ? x - 205 : x > 470 ? x - 8 : x + 8
              const labelY = y + (f.name.includes('middle') ? 18 : f.kind === 'Tank' ? -32 : -10)
              const stroke = chosen
                ? '#60dfff'
                : openZones.has(f.zone)
                  ? '#00b8ff'
                  : f.kind === 'LDPE lateral'
                    ? '#56eb71'
                    : f.kind === 'Boundary'
                      ? '#fff'
                      : '#ff3948'
              const r = (chosen ? 7 : valve ? 4.4 : 6) / Math.sqrt(view.z)
              return (
                <g key={f.id} data-id={f.id} className="map-shape">
                  <title>{title}</title>
                  {area(f) ? (
                    <polygon
                      points={coords}
                      stroke={chosen ? '#74ceff' : '#e7f4ff'}
                      strokeWidth={chosen ? 2 : 1}
                      strokeDasharray="5 4"
                      fill={chosen ? '#0caaff44' : '#bdeaff0d'}
                    />
                  ) : line(f) ? (
                    <>
                      <polyline
                        points={coords}
                        stroke="transparent"
                        strokeWidth={8 / view.z}
                        fill="none"
                      />
                      <polyline
                        points={coords}
                        stroke="#131a2a"
                        strokeOpacity=".7"
                        strokeWidth={chosen ? 6 : 3.6}
                        fill="none"
                      />
                      <polyline
                        points={coords}
                        stroke={stroke}
                        strokeWidth={chosen ? 4 : 2.4}
                        strokeDasharray={
                          f.kind === 'LDPE lateral'
                            ? '7 2'
                            : f.kind === 'HDPE submain'
                              ? '12 2'
                              : ''
                        }
                        fill="none"
                      />
                      {f.name.startsWith('Red-') && (
                        <polyline
                          points={coords}
                          fill="none"
                          stroke={f.name.includes('blue') ? '#1484ff' : '#0f1014'}
                          strokeWidth="2"
                          strokeDasharray="4 4"
                        />
                      )}
                    </>
                  ) : (
                    <g
                      transform={'translate(' + x + ' ' + y + ')'}
                      stroke="#0a2541"
                      strokeWidth={1.4 / view.z}
                    >
                      {f.kind === 'Ball valve' ? (
                        <rect
                          x={-r}
                          y={-r}
                          width={2 * r}
                          height={2 * r}
                          fill="#ffdc00"
                          transform="rotate(45)"
                        />
                      ) : (
                        <circle
                          r={r}
                          fill={
                            f.kind === 'Quick-action valve'
                              ? 'white'
                              : f.kind === 'Junction'
                                ? '#ffab46'
                                : '#51c3ff'
                          }
                        />
                      )}
                      {chosen && <circle r={r + 3} fill="none" stroke="#05ddff" strokeWidth="2" />}
                    </g>
                  )}
                  {l.labels &&
                    (chosen ||
                      f.kind === 'Crop area' ||
                      f.kind === 'Tank' ||
                      f.kind === 'HDPE main' ||
                      (f.origin !== 'Traced' && !valve)) && (
                      <text
                        x={area(f) ? points.reduce((n, v) => n + v[0], 0) / points.length : labelX}
                        y={area(f) ? points.reduce((n, v) => n + v[1], 0) / points.length : labelY}
                        textAnchor={x > 470 ? 'end' : 'start'}
                        fontSize={(chosen ? 13 : 11) / Math.sqrt(view.z)}
                      >
                        {f.name}
                      </text>
                    )}
                  {chosen &&
                    move &&
                    points.map(([a, b], i) => (
                      <circle
                        key={i}
                        data-id={f.id}
                        data-vertex={i}
                        cx={a}
                        cy={b}
                        r={5 / view.z}
                        fill="#fff"
                        stroke="#0688d6"
                        strokeWidth={2 / view.z}
                      />
                    ))}
                </g>
              )
            })}
          {draft.length > 0 && (
            <g>
              <polyline
                points={draft.map((v) => v.join(',')).join(' ')}
                fill="none"
                stroke="#71deff"
                strokeWidth="3"
              />
              {draft.map(([x, y], i) => (
                <circle key={i} cx={x} cy={y} r={4 / view.z} fill="#1ec5ff" stroke="white" />
              ))}
            </g>
          )}
        </svg>
        {!printing && (
          <div className="map-zoom">
            <button aria-label="Zoom in on site" onClick={() => zoom(1.35)}>
              <Plus />
            </button>
            <button aria-label="Zoom out on site" onClick={() => zoom(0.74)}>
              <Minus />
            </button>
            <button aria-label="Fit to site" onClick={() => setView(fitted())}>
              <Maximize />
            </button>
          </div>
        )}
      </div>
      <figcaption>
        <div className="map-key">
          <span>
            <i className="red-sample" /> HDPE
          </span>
          <span>
            <i className="green-sample" /> LDPE · dashed
          </span>
          <span>
            <i className="yellow-sample" /> Ball valve
          </span>
          <span>
            <i className="white-sample" /> Quick-action valve
          </span>
          <span>● Junction / equipment</span>
        </div>
        <b>{scale}</b> · {l.name} · R{l.rev}
        {ref && ' · ' + ref.name + ' p. ' + l.pdf}
        {error && <p role="alert">{error}</p>}
      </figcaption>
    </figure>
  )
}
