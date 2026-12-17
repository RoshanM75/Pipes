import { useEffect, useState } from 'react'
import type { ViewerProps } from './Viewer'
import { layout, pipeline, outlets, portsAt, flowRoutes, type Point } from './pipelineData'
import { pieceNames } from './models'

// A fixed projection for devices that cannot create a WebGL context.
function project([x, y, z]: Point) {
  return [x * 0.8 + z * 0.62, -0.38 * x - 0.79 * y + 0.5 * z]
}
const position = (p: Point) => 'translate(' + project(p).join(' ') + ')'
const axial = 'rotate(-51.1) scale(1 .7965)'
const header = 'rotate(64.6) scale(1 .886)'
const blue = '#1662f8'

function Sleeve({
  start,
  end,
  r,
  bore = 0,
  orange = false,
}: {
  start: number
  end: number
  r: number
  bore?: number
  orange?: boolean
}) {
  const paint = orange ? 'url(#orange)' : 'url(#poly)'
  return (
    <>
      <ellipse cy={start} rx={r} ry={r * 0.62} fill={paint} />
      <rect x={-r} y={start} width={2 * r} height={end - start} fill={paint} />
      <ellipse
        cy={end}
        rx={r}
        ry={r * 0.62}
        fill={orange ? '#e94e08' : '#273343'}
        stroke={orange ? '#ff7628' : '#516073'}
        strokeWidth=".017"
      />
      {bore > 0 && <ellipse cy={end} rx={bore} ry={bore * 0.62} fill="#09121d" />}
    </>
  )
}

function Collar({
  start,
  end,
  r,
  orange = false,
}: {
  start: number
  end: number
  r: number
  orange?: boolean
}) {
  return (
    <>
      <Sleeve start={start} end={end} r={r} orange={orange} />
      {[-0.8, -0.42, 0, 0.42, 0.8].map((i) => (
        <path
          key={i}
          d={`M${i * r} ${start + 0.02 + r * 0.42 * Math.sqrt(1 - i * i)}v${end - start - 0.075}`}
          stroke={orange ? '#ff9842' : '#475466'}
          strokeWidth=".063"
          strokeLinecap="round"
        />
      ))}
    </>
  )
}

function Threads({ start }: { start: number }) {
  return (
    <>
      {[0, 1, 2, 3, 4].map((i) => (
        <Sleeve
          key={i}
          start={start + i * 0.1}
          end={start + (i + 1) * 0.1}
          r={0.409}
          bore={0.295}
        />
      ))}
    </>
  )
}

function Adapter({ male }: { male: boolean }) {
  return male ? (
    <>
      <Collar start={-0.98} end={-0.05} r={0.57} />
      <Sleeve start={-0.1} end={0.02} r={0.62} />
      <Sleeve start={0.02} end={0.085} r={0.52} />
      <ellipse cy=".085" rx=".537" ry=".34" fill="#299aff" />
      <Sleeve start={0.085} end={0.47} r={0.47} />
      <Threads start={0.47} />
    </>
  ) : (
    <>
      <Sleeve start={-0.94} end={-0.32} r={0.48} />
      <ellipse cy="-.36" rx=".56" ry=".331" fill="#299aff" />
      <Sleeve start={-0.32} end={-0.16} r={0.59} />
      <Collar start={-0.16} end={0.81} r={0.59} />
      <Sleeve start={0.81} end={0.94} r={0.5} bore={0.34} />
    </>
  )
}

function Handle({ open }: { open: boolean }) {
  return (
    <g>
      <ellipse cy=".065" rx=".52" ry=".36" fill="#b83b09" />
      <ellipse rx=".52" ry=".35" fill="url(#orange)" />
      <g
        style={{ transform: 'rotate(' + (open ? -51 : 65) + 'deg)', transition: 'transform .25s' }}
      >
        <rect x="-.13" y="-.54" width=".26" height="1.02" rx=".06" fill="#cf3c02" />
        <rect
          x="-.13"
          y="-.59"
          width=".23"
          height="1"
          rx=".045"
          fill="#ff7421"
          stroke="#ff9f5e"
          strokeWidth=".024"
        />
        <path d="M0 .19v.15" stroke="white" strokeWidth=".085" />
      </g>
    </g>
  )
}

function Breakdown({ piece, onPiece, valves }: ViewerProps) {
  return (
    <g>
      {outlets.map((o, i) => (
        <path
          key={o.id}
          d={`M${i * 2 - 3} -3.6v7.3`}
          stroke="#80a6d5"
          strokeDasharray=".09 .07"
          strokeWidth=".025"
        />
      ))}
      {pieceNames.map((name, i) => (
        <g
          key={name}
          transform={`translate(0 ${(i - 3) * 1.23})`}
          className="pick"
          onClick={() => onPiece(i)}
          opacity={piece === null || piece === i ? 1 : 0.22}
        >
          <title>{name}</title>
          <circle cx="-4.45" r=".244" fill={blue} />
          <text fill="white" x="-4.45" y=".08" fontSize=".24" textAnchor="middle">
            {i + 1}
          </text>
          {i === 2 && (
            <g transform="rotate(-90)">
              <Sleeve start={-3.81} end={3.81} r={0.48} />
            </g>
          )}
          {outlets.map((o, j) => (
            <g key={o.id} transform={`translate(${j * 2 - 3} 0)`}>
              {i === 0 ? (
                <Handle open={valves[o.id]} />
              ) : i === 1 ? (
                <>
                  <rect fill="#8096a9" x="-.112" y="-.39" width=".224" height=".78" />
                  <Sleeve start={-0.1} end={0.07} r={0.225} />
                </>
              ) : i === 4 ? (
                <>
                  <circle r=".39" fill="url(#metal)" />
                  <ellipse cy=".15" rx=".17" ry=".14" fill="#20334c" />
                </>
              ) : i === 6 ? (
                <Collar start={-0.4} end={0.32} r={0.47} />
              ) : (
                <Sleeve start={-0.16} end={0.12} r={i === 2 ? 0.53 : 0.36} bore={0.228} />
              )}
            </g>
          ))}
        </g>
      ))}
    </g>
  )
}

export default function Diagram(s: ViewerProps) {
  const [zoom, setZoom] = useState(1)
  useEffect(
    () => setZoom((old) => (s.view.zoom ? Math.max(0.55, Math.min(2.4, old * s.view.zoom)) : 1)),
    [s.view],
  )
  const origins = layout(pipeline, s.amount)
  const focus = s.selected ? [s.selected] : s.step !== null ? pipeline.steps[s.step].targets : null
  const live = flowRoutes(pipeline, s.valves)
  const width = 11.55 + 4.1 * s.amount,
    height = 8.6 + 3.3 * s.amount
  const viewBox = s.breakdown
    ? '-5 -4.45 9.5 9'
    : `${1.36 - width / 2} ${0.66 - height / 2} ${width} ${height}`
  const pinOffsets = [
    [0.72, -1.2],
    [-0.48, -1.48],
    [-1.22, 0.78],
  ]
  return (
    <div
      className={'drawing' + (focus ? ' detail' : '') + (s.amount ? ' separated' : '')}
      onWheel={(e) =>
        setZoom((old) => Math.min(2.4, Math.max(0.55, old * Math.exp(-e.deltaY * 0.001))))
      }
    >
      <svg
        viewBox={viewBox}
        width="100%"
        height="100%"
        style={{ transform: 'scale(' + zoom + ')' }}
        aria-label="Interactive manifold diagram"
      >
        <defs>
          <filter id="shadow" x="-20%" y="-20%" width="150%" height="160%">
            <feDropShadow
              dx="0"
              dy=".33"
              stdDeviation=".16"
              floodColor="#19263a"
              floodOpacity=".22"
            />
          </filter>
          <linearGradient id="poly">
            {['#101722', '#364455', '#5c6e80', '#2b3544', '#101721', '#212e3d'].map((color, i) => (
              <stop key={color} stopColor={color} offset={i / 5} />
            ))}
          </linearGradient>
          <linearGradient id="orange">
            <stop stopColor="#ee4900" />
            <stop offset=".4" stopColor="#ff9139" />
            <stop offset="1" stopColor="#ff5609" />
          </linearGradient>
          <radialGradient id="metal" cx=".3" cy=".2" r=".8">
            <stop stopColor="white" />
            <stop offset="1" stopColor="#7a91ab" />
          </radialGradient>
        </defs>
        {s.breakdown ? (
          <Breakdown {...s} />
        ) : (
          <>
            <g filter="url(#shadow)">
              {pipeline.parts.map((p) => (
                <g
                  key={p.id}
                  transform={position(origins[p.id])}
                  opacity={focus && !focus.includes(p.id) ? 0.18 : 1}
                  className="pick"
                  onClick={() => s.inspect(p.id)}
                >
                  <title>{p.name}</title>
                  {p.mesh === 'manifold' ? (
                    <>
                      <g transform={axial}>
                        <Collar start={-1.4} end={-0.52} r={0.59} orange />
                      </g>
                      <g transform={header}>
                        <Sleeve start={-3.81} end={3.81} r={0.52} />
                      </g>
                      {outlets.map((o) => (
                        <g key={o.id} transform={position([p.ports[o.port].position[0], 0, 0])}>
                          <g transform={axial}>
                            <Sleeve start={0} end={1.02} r={0.525} />
                            <Collar start={1} end={1.55} r={0.51} />
                            <Threads start={1.55} />
                          </g>
                          <g
                            transform="translate(.23 -.42)"
                            onClick={(e) => {
                              e.stopPropagation()
                              s.toggle(o.id)
                            }}
                          >
                            <title>{'Outlet ' + o.number}</title>
                            <ellipse cy=".1" rx=".58" ry=".42" fill="#1d2834" />
                            <Handle open={s.valves[o.id]} />
                          </g>
                        </g>
                      ))}
                    </>
                  ) : (
                    <g transform={axial}>
                      {p.mesh === 'pipe' ? (
                        <>
                          <Sleeve start={-1.43} end={1.43} r={0.335} bore={0.25} />
                          <path d="M-.195 -1.3v2.86" stroke="#279dff" strokeWidth=".04" />
                        </>
                      ) : (
                        <Adapter male={p.mesh === 'mta'} />
                      )}
                    </g>
                  )}
                </g>
              ))}
            </g>
            {s.connections &&
              pipeline.links.map(({ from, to, label }, i) => {
                const [x, y] = project(portsAt(from, origins)),
                  [u, v] = project(portsAt(to, origins))
                return (
                  <g key={to[0]} pointerEvents="none">
                    <path
                      d={`M${x} ${y}L${u} ${v}`}
                      stroke={blue}
                      strokeDasharray=".1 .08"
                      strokeWidth=".031"
                    />
                    <circle cx={x} cy={y} r=".058" fill={blue} />
                    {i < 4 && (
                      <text
                        x={(x + u) / 2 + (i < 2 ? 0.44 : -0.6)}
                        y={(y + v) / 2 + (i < 2 ? -0.39 : 0.53)}
                        fill="var(--primary)"
                        stroke="var(--paper)"
                        paintOrder="stroke"
                        strokeWidth=".11"
                        textAnchor="middle"
                        fontWeight="600"
                        fontSize=".245"
                      >
                        {label}
                      </text>
                    )}
                  </g>
                )
              })}
            {s.flow &&
              [...live].map((link) => {
                const [a] = link.from,
                  [b] = link.to
                const begin = a === pipeline.source ? portsAt([a, 'in'], origins) : origins[a]
                const end = b.startsWith('pipe-') ? portsAt([b, 'out'], origins) : origins[b]
                const bend = portsAt(link.from, origins)
                const d = `M${project(begin)} L${project([bend[0], 0, begin[2]])} L${project(end)}`
                return (
                  <g key={b} pointerEvents="none" fill="none" strokeLinecap="round">
                    <path d={d} stroke="#087bfb" strokeWidth=".18" />
                    <path
                      d={d}
                      stroke="#9ef8ff"
                      strokeWidth=".095"
                      strokeDasharray=".15 .55"
                      className="water"
                    />
                  </g>
                )
              })}
            {!focus &&
              !s.flow &&
              !s.connections &&
              pipeline.steps.map((step, i) => {
                const [dx, dy] = pinOffsets[i]
                const origin = origins[step.targets[0]]
                return (
                  <g
                    key={i}
                    className="pick"
                    transform={position(i === 1 ? [2.15, 0.45, 0] : [origin[0], 0.47, origin[2]])}
                    onClick={() => s.openStep(i)}
                  >
                    <title>{step.title}</title>
                    <path d={`M0 0L${dx} ${dy}`} stroke={blue} strokeWidth=".027" />
                    <circle r=".068" fill={blue} stroke="white" strokeWidth=".017" />
                    <circle cx={dx} cy={dy} r=".253" fill={blue} stroke="white" strokeWidth=".04" />
                    <text
                      x={dx}
                      y={dy + 0.089}
                      fill="white"
                      fontSize=".25"
                      fontWeight="650"
                      textAnchor="middle"
                    >
                      {i + 1}
                    </text>
                  </g>
                )
              })}
          </>
        )}
      </svg>
    </div>
  )
}
