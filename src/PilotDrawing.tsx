import { useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { Maximize, Minus, Plus } from 'lucide-react'
import {
  boundary,
  devices,
  fields,
  fieldPoint,
  isTerminal,
  ldpeTotal,
  runs,
  sheets,
  upstream,
  type Device,
  type Run,
} from './pilot'
import type { XY } from './workspace'
const coords = (a: XY[]) => a.map((p) => p.join(',')).join(' ')
const red = '#d03e3d',
  blue = '#1859b3',
  purple = '#9451ac',
  ink = '#183552'
type Props = { view: number; selected: string; choose: (id: string) => void }
function symbol(d: Device) {
  switch (d.kind) {
    case 'Tank':
      return (
        <>
          <circle r="46" fill="#dfe9f0" cy="3" />
          <circle r="45" stroke="#305c83" strokeWidth="3" fill="white" />
          <circle r="38" stroke="#9cc6e2" fill="url(#po-water)" />
          <circle r="27" stroke="#97c6db" fill="none" strokeDasharray="2 3" />
          <text textAnchor="middle" y="6" fontSize="18" fontWeight="750" fill={ink}>
            {d.id}
          </text>
        </>
      )
    case 'Pump':
      return (
        <g stroke={ink} fill="#fff" strokeWidth="2.8">
          <path d="M-23 18H23M-17 17V6H14V17" strokeLinecap="round" />
          <circle r="18" />
          <path d="M-10 -8L10 -8L0 11Z" fill="#1472bd" stroke="none" />
          <path d="M-34 -7H-19V7H-34ZM-30 -7V7" fill="#b7d8ef" />
        </g>
      )
    case 'Filter':
      return (
        <g stroke={ink} strokeWidth="2.5">
          <rect x="-18" y="-26" width="36" height="52" rx="14" fill="white" />
          <path d="M-14 0H14V11Q13 22 0 22T-14 11Z" fill="#ebbe72" stroke="none" />
          <path d="M-11 -4H11M-7 -12H7" stroke="#70b3d4" strokeWidth="3" />
          <path d="M-8 -26V-30H8V-26" fill={ink} />
        </g>
      )
    case 'Manifold':
      return (
        <g stroke={ink} strokeWidth="3">
          <rect x="-38" y="-8" width="76" height="16" rx="6" fill="#42658a" />
          {[-27, -9, 9, 27].map((x) => (
            <g key={x} transform={'translate(' + x + ' 0)'}>
              <path d="M0 8v16" strokeWidth="6" />
              <rect x="-6" width="12" height="6" y="11" strokeWidth="1.3" rx="1.5" fill="#efa245" />
            </g>
          ))}
        </g>
      )
    case 'Junction':
      return (
        <rect
          x="-6"
          y="-6"
          width="12"
          height="12"
          rx="2"
          fill="#f1ab43"
          stroke={ink}
          strokeWidth="2"
        />
      )
  }
  if (d.id === 'source')
    return (
      <g>
        <circle r="19" fill="#155fa0" />
        <path d="M0 -12Q-18 10 0 11Q18 10 0 -12" fill="white" />
      </g>
    )
  if (d.id === 'socket')
    return (
      <path d="M-9 -10H9V-3L6 3V11H-6V3L-9 -3Z" fill="#7151a9" stroke="white" strokeWidth="2" />
    )
  if (d.id === 'bend')
    return (
      <path
        d="M0 -9V0H9"
        stroke={purple}
        strokeWidth="10"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    )
  return <circle r="6" fill={ink} stroke="white" strokeWidth="2" />
}
function pipeColour(r: Run) {
  if (r.role === 'lateral') return blue
  if (r.role === 'service') return purple
  if (r.role === 'link') return '#956019'
  return red
}
function Frame({ view, children, source }: { view: number; children: ReactNode; source?: number }) {
  const box =
    source !== undefined
      ? [0, 0, sheets[source].w, sheets[source].h]
      : [
          [0, 0, 1012, 606],
          [0, 49, 416, 552],
          [394, 24, 612, 582],
        ][view]
  const [x, y, w, h] = box
  const [zoom, setZoom] = useState(1),
    [pan, setPan] = useState<XY>([0, 0])
  const drag = useRef<{ x: number; y: number; start: XY; scale: number } | undefined>(undefined)
  const moved = useRef(false)
  function clamp(p: XY, z = zoom): XY {
    return p.map((v, i) => {
      const limit = ((i ? h : w) * (1 - 1 / z)) / 2
      return Math.max(-limit, Math.min(limit, v))
    }) as XY
  }
  function scale(z: number) {
    setZoom(z)
    setPan(clamp(pan, z))
  }
  function down(e: PointerEvent<SVGSVGElement>) {
    if (e.button !== 0) return
    moved.current = false
    drag.current = {
      x: e.clientX,
      y: e.clientY,
      start: pan,
      scale: e.currentTarget.getScreenCTM()?.a || 1,
    }
    // Capture on the picked shape so click targets survive touch panning.
    ;(e.target as Element).setPointerCapture(e.pointerId)
  }
  function move(e: PointerEvent<SVGSVGElement>) {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y
    if (Math.hypot(dx, dy) > 5) moved.current = true
    if (moved.current) setPan(clamp([d.start[0] - dx / d.scale, d.start[1] - dy / d.scale]))
  }
  return (
    <div className="po-canvas" data-view={view}>
      <svg
        aria-label={source !== undefined ? sheets[source].title : 'Irrigation network'}
        viewBox={[
          x + (w * (1 - 1 / zoom)) / 2 + pan[0],
          y + (h * (1 - 1 / zoom)) / 2 + pan[1],
          w / zoom,
          h / zoom,
        ].join(' ')}
        className="po-svg"
        style={{ cursor: zoom > 1 ? 'grab' : 'default', touchAction: zoom > 1 ? 'none' : 'pan-y' }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={() => (drag.current = undefined)}
        onPointerCancel={() => (drag.current = undefined)}
        onClickCapture={(e) => {
          if (moved.current) e.stopPropagation()
        }}
      >
        <defs>
          <clipPath id="po-extent">
            <rect x={x} y={y} width={w} height={h} />
          </clipPath>
        </defs>
        <g clipPath="url(#po-extent)">{children}</g>
      </svg>
      <div className="po-zoom">
        <button
          title="Zoom in"
          aria-label="Zoom in"
          disabled={zoom >= 5}
          onClick={() => scale(Math.min(5, zoom * 1.4))}
        >
          <Plus />
        </button>
        <button
          title="Zoom out"
          aria-label="Zoom out"
          disabled={zoom === 1}
          onClick={() => scale(Math.max(1, zoom / 1.4))}
        >
          <Minus />
        </button>
        <button title="Fit plan" aria-label="Fit plan" onClick={() => scale(1)}>
          <Maximize />
        </button>
      </div>
    </div>
  )
}
export function Original({ index }: { index: number }) {
  const s = sheets[index]
  return (
    <Frame key={index} view={0} source={index}>
      <image width={s.w} height={s.h} href={s.file} />
    </Frame>
  )
}
export function PilotDrawing({ view, selected, choose }: Props) {
  const [base, setBase] = useState(false),
    [fittings, showFittings] = useState(true)
  const path = upstream(selected)
  const field = fields.find((a) => a.id === selected)
  const visible = (r: Run) =>
    view === 0 ||
    (view === 1
      ? ['station', 'service'].includes(r.role)
      : !['station', 'service', 'link'].includes(r.role))
  const shown = runs.filter(visible)
  const sources = devices.filter(
    (d) => view === 0 || ['entry', 'west', 'centre'].includes(d.id) === (view === 2),
  )
  const activeZone = (r: Run) => field?.id === r.zone && !!r.zone
  const stroke = (r: Run) =>
    r.role === 'lateral'
      ? 1.9
      : r.role === 'service' || r.role === 'far'
        ? 3.3
        : r.role === 'main'
          ? 6
          : 4.8
  const focus = !!selected && !field
  return (
    <>
      <Frame key={view} view={view}>
        <defs>
          <linearGradient id="po-water" x1="0" y1="0" x2="0.3" y2="1">
            <stop stopColor="#effbff" />
            <stop offset="1" stopColor="#bbdff5" />
          </linearGradient>
          <clipPath id="po-aerial">
            <rect x="404" y="51" width="590" height="539" rx="22" />
          </clipPath>
        </defs>
        {view !== 1 && (
          <>
            {base && (
              <image
                x="298"
                y="13"
                width="1062"
                height="583"
                href={sheets[2].file}
                clipPath="url(#po-aerial)"
                opacity=".76"
              />
            )}
            <polygon
              points={coords(boundary.map(fieldPoint))}
              fill={base ? 'none' : '#eef3ed'}
              stroke="#6f8390"
              strokeWidth="1.5"
              strokeDasharray="6 4"
            />
            {fields.map((f) => (
              <polygon
                key={f.id}
                data-plan={f.id}
                points={coords(f.polygon.map(fieldPoint))}
                fill={f.colour}
                fillOpacity={base ? 0.18 : field && field !== f ? 0.11 : 0.47}
                stroke={f.colour}
                strokeWidth={field === f ? 5 : 1.4}
                onClick={() => choose(f.id)}
              />
            ))}
          </>
        )}
        {view !== 2 && (
          <>
            <rect
              x="70"
              y="61"
              width="272"
              height="267"
              rx="20"
              fill="#e9f3fa"
              stroke="#a3c4da"
              strokeDasharray="5 4"
              strokeWidth="1.7"
            />
            <rect
              x="206"
              y="340"
              width="120"
              height="158"
              rx="16"
              fill="#e8eff6"
              stroke="#a3c4da"
              strokeDasharray="5 4"
              strokeWidth="1.7"
            />
          </>
        )}
        {view === 0 && (
          <g fontSize="15" fontWeight="710" fill={ink}>
            <text x="69" y="39">
              A / Tank station
            </text>
            <text x="432" y="39">
              B / Field network
            </text>
          </g>
        )}
        {!!selected &&
          shown
            .filter((r) => path.has(r.id) || activeZone(r))
            .map((r) => (
              <polyline
                key={r.id}
                fill="none"
                stroke="#ffbb2f"
                strokeWidth={stroke(r) + 6}
                opacity={field ? 0.42 : 0.8}
                points={coords(r.points)}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))}
        {shown.map((r) => (
          <g
            key={r.id}
            data-plan={r.id}
            onClick={() => choose(r.id)}
            opacity={
              (focus && !path.has(r.id)) || (field && r.zone && field.id !== r.zone) ? 0.39 : 1
            }
          >
            <title>
              {r.name}
              {r.metres ? ' · ' + r.metres + ' m' : ''}
            </title>
            <polyline
              fill="none"
              stroke="transparent"
              strokeWidth={r.role === 'lateral' ? 10 : 12}
              points={coords(r.points)}
            />
            <polyline
              fill="none"
              stroke={selected === r.id ? ink : pipeColour(r)}
              strokeWidth={stroke(r) + (selected === r.id ? 2 : 0)}
              strokeDasharray={r.role === 'link' ? '9 7' : r.role === 'service' ? '5 4' : undefined}
              points={coords(r.points)}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </g>
        ))}
        {fittings &&
          shown
            .filter((r) => r.role === 'lateral')
            .map((r) => (
              <g key={r.id} data-taps={r.id} onClick={() => choose(r.id)}>
                {r.points.map(([x, y], i) => {
                  const elbow = isTerminal(r, i === 1)
                  return (
                    <circle
                      key={i}
                      cx={x}
                      cy={y}
                      r={selected === r.id ? 5.5 : 3.25}
                      fill={elbow ? '#ffdc52' : '#7dde7a'}
                      stroke="#233f4d"
                      strokeWidth="1"
                    />
                  )
                })}
              </g>
            ))}
        {sources.map((d) => (
          <g
            key={d.id}
            data-plan={d.id}
            transform={'translate(' + d.xy.join(' ') + ')'}
            onClick={() => choose(d.id)}
          >
            <title>{d.name}</title>
            {path.has(d.id) && (
              <circle
                r={
                  d.kind === 'Tank'
                    ? 50
                    : d.kind === 'Manifold'
                      ? 41
                      : ['pump', 'sand'].includes(d.id)
                        ? 30
                        : 14
                }
                fill="#ffe8a5"
                stroke="#e49b0c"
                strokeWidth={selected === d.id ? 4 : 2}
              />
            )}
            <circle fill="transparent" r="10" />
            {symbol(d)}
          </g>
        ))}
        {view !== 2 && (
          <>
            {fittings && (
              <>
                {[
                  [90, 263, -7, -13],
                  [135, 218, -14, -2],
                  [135, 171, -14, 9],
                  [180, 126, 7, -11],
                  [234, 126, -9, -11],
                  [279, 171, 15, 10],
                  [279, 218, 15, -3],
                  [324, 263, 8, -13],
                  [268, 307, -14, 12],
                  [290, 307, 15, 10],
                ].map(([x, y, dx, dy], i) => (
                  <g
                    key={i}
                    data-plan={'T' + (i < 2 ? 1 : i < 4 ? 2 : i < 6 ? 3 : 4)}
                    onClick={() => choose('T' + (i < 2 ? 1 : i < 4 ? 2 : i < 6 ? 3 : 4))}
                  >
                    <circle
                      cx={x}
                      cy={y}
                      r="5.7"
                      fill="#69ce90"
                      stroke="#245548"
                      strokeWidth="1.5"
                    />
                    <text
                      className="po-label"
                      x={x + dx}
                      y={y + dy}
                      fontSize="12"
                      textAnchor="middle"
                    >
                      {i + 1}
                    </text>
                  </g>
                ))}
                {[
                  [72, 263, 'inlet'],
                  [268, 341, 'suction'],
                  [268, 407, 'pressure'],
                  [268, 497, 'filtered'],
                  [347, 263, 'sediment'],
                ].map(([x, y, id]) => (
                  <circle
                    data-plan={id}
                    key={id}
                    cx={x}
                    cy={y}
                    r="4.5"
                    fill="#0d6ecc"
                    stroke="white"
                    strokeWidth="1.4"
                    onClick={() => choose(String(id))}
                  />
                ))}
              </>
            )}
            <g className="po-label" fontSize="14" fill={ink}>
              <text x="40" y="82" textAnchor="middle">
                Source
              </text>
              <text x="51" y="156" fontSize="12">
                25 mm
              </text>
              <text x="46" y="215" fontSize="12">
                20 mm
              </text>
              <text x="40" y="287" textAnchor="middle" fontSize="12">
                Elbow
              </text>
              <text x="226" y="377" textAnchor="end">
                Water pump
              </text>
              <text x="240" y="459" textAnchor="end">
                Sand filter
              </text>
              <text x="220" y="545" textAnchor="end">
                Manifold
              </text>
              <g fill="#814790" fontSize="12">
                <text transform="translate(362 244) rotate(-90)">Sediment</text>
                <text x="331" y="344" textAnchor="middle">
                  Overflow
                </text>
                <text x="328" y="436" textAnchor="middle">
                  Backwash
                </text>
              </g>
              {view === 0 ? (
                <text x="354" y="566" fill="#855419" fontSize="13">
                  Link to verify
                </text>
              ) : (
                <text x="268" y="586" textAnchor="middle" fontSize="12">
                  To Section B · outlets to verify
                </text>
              )}
            </g>
          </>
        )}
        {view !== 1 && (
          <>
            {fields.map((f) => {
              const [x, y] = fieldPoint(f.label)
              return (
                <g
                  key={f.id}
                  transform={'translate(' + x + ' ' + y + ')'}
                  data-plan={f.id}
                  onClick={() => choose(f.id)}
                >
                  <rect
                    x="-51"
                    y="-16"
                    width="102"
                    height="32"
                    rx="9"
                    stroke={field === f ? '#f5b62c' : 'white'}
                    strokeWidth={field === f ? 4 : 1.5}
                    fill={ink}
                  />
                  <circle cx="-37" r="5" fill={f.colour} />
                  <text y="5" x="7" textAnchor="middle" fontSize="13" fontWeight="680" fill="white">
                    {f.id} · {ldpeTotal(f.id)} m
                  </text>
                </g>
              )
            })}
            <text className="po-label" x="469" y="302" textAnchor="end" fontSize="13" fill={ink}>
              Inlet
            </text>
          </>
        )}
      </Frame>
      <div className="po-key">
        <span>
          <i />
          HDPE
        </span>
        {view !== 1 && (
          <span>
            <i className="po-low" />
            LDPE
          </span>
        )}
        {view !== 2 && (
          <span>
            <i className="po-service" />
            Service
          </span>
        )}
        {view === 0 && (
          <span>
            <i className="po-link" />
            Provisional
          </span>
        )}
        <label>
          <input
            type="checkbox"
            checked={fittings}
            onChange={(e) => showFittings(e.target.checked)}
          />
          Fittings
        </label>
        {view !== 1 && (
          <label>
            <input type="checkbox" checked={base} onChange={(e) => setBase(e.target.checked)} />
            Drawing overlay
          </label>
        )}
      </div>
    </>
  )
}
