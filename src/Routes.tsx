import { Line } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as T from 'three'
import {
  assembled,
  flowRoutes,
  pipeline,
  portsAt,
  separated,
  type Link,
  type Point,
  type Valves,
} from './pipelineData'

const up = new T.Vector3(0, 1, 0)
const v = (p: Point) => new T.Vector3(...p)
type Progress = { current: number }

function Joint({ link, progress }: { link: Link; progress: Progress }) {
  const group = useRef<T.Group>(null)
  const span = useRef<T.Group>(null)
  const start = v(portsAt(link.from, assembled))
  const endA = v(portsAt(link.from, separated)),
    endB = v(portsAt(link.to, separated))
  const delta = endB.clone().sub(endA)
  const middle = endA.lerp(endB, 0.5)
  const dot = useRef<T.Group>(null)
  useFrame(() => {
    group.current!.position.lerpVectors(start, middle, progress.current)
    span.current!.scale.setScalar(Math.max(progress.current, 0.001))
    dot.current!.visible = progress.current < 0.08
  })
  return (
    <group ref={group} position={start}>
      <group ref={span}>
        <Line
          points={[delta.clone().multiplyScalar(-0.5), delta.clone().multiplyScalar(0.5)]}
          color="#1466ec"
          dashed
          dashSize={0.12}
          gapSize={0.08}
          lineWidth={2}
        />
      </group>
      <group ref={dot}>
        <mesh renderOrder={15}>
          <sphereGeometry args={[0.079, 12, 8]} />
          <meshBasicMaterial color="#3b82ff" depthTest={false} transparent />
        </mesh>
      </group>
    </group>
  )
}

// A route runs from the upstream component's center, through both ports,
// to the downstream center. The outer pipes extend to their free ends.
function routePoints(link: Link, exploded: boolean) {
  const layout = exploded ? separated : assembled
  const [a] = link.from,
    [b] = link.to
  const p = v(portsAt(link.from, layout))
  const q = v(portsAt(link.to, layout))
  const start = a === pipeline.source ? v(portsAt([a, 'in'], layout)) : v(layout[a])
  const end =
    pipeline.parts.find((part) => part.id === b)!.ports.out?.type === 'boundary'
      ? v(portsAt([b, 'out'], layout))
      : v(layout[b])
  const turn = start.clone()
  if (a === pipeline.anchor) turn.x = p.x
  return [start, turn, p, q, end]
}

function Stream({ link, progress }: { link: Link; progress: Progress }) {
  const { base, spread, segments, points } = useMemo(() => {
    const base = routePoints(link, false),
      spread = routePoints(link, true)
    const segments = spread
      .slice(1)
      .map((p, i) => ({ length: p.distanceTo(spread[i]), index: i }))
      .filter((s) => s.length > 0.001)
    return { base, spread, segments, points: base.map((p) => p.clone()) }
  }, [link])
  const lines = useRef<T.Group>(null)
  const beads = useRef<T.Group>(null)
  const distance = useRef(0)
  useFrame(({ invalidate }, dt) => {
    distance.current += Math.min(0.15, dt) * 1.85
    points.forEach((p, i) => p.lerpVectors(base[i], spread[i], progress.current))
    let length = 0
    segments.forEach((s, i) => {
      const start = points[s.index],
        end = points[s.index + 1]
      const line = lines.current!.children[i]
      s.length = start.distanceTo(end)
      length += s.length
      line.visible = s.length > 0.001
      if (!line.visible) return
      line.position.lerpVectors(start, end, 0.5)
      line.scale.y = s.length
      line.quaternion.setFromUnitVectors(up, end.clone().sub(start).normalize())
    })
    beads.current!.children.forEach((bead, i) => {
      let pos = (distance.current + (i * length) / beads.current!.children.length) % length
      for (const { length: len, index } of segments) {
        if (pos < len) {
          bead.position.lerpVectors(points[index], points[index + 1], pos / len)
          bead.quaternion.setFromUnitVectors(
            up,
            points[index + 1].clone().sub(points[index]).normalize(),
          )
          break
        }
        pos -= len
      }
    })
    invalidate()
  })
  return (
    <group>
      <group ref={lines}>
        {segments.map((s) => (
          <mesh key={s.index} renderOrder={4}>
            <cylinderGeometry args={[0.119, 0.119, 1, 12]} />
            <meshBasicMaterial
              color="#0068f5"
              depthTest={false}
              transparent
              opacity={0.85}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>
      <group ref={beads} name={'flow-' + link.to[0]}>
        {Array.from({ length: 4 }, (_, i) => (
          <mesh key={i} renderOrder={6}>
            <coneGeometry args={[0.105, 0.29, 10]} />
            <meshBasicMaterial color="#9ef5ff" depthTest={false} transparent toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

export function Routes({
  progress,
  connections,
  flow,
  valves,
}: {
  progress: Progress
  connections: boolean
  flow: boolean
  valves: Valves
}) {
  const active = useMemo(() => flowRoutes(pipeline, valves), [valves])
  return (
    <>
      {pipeline.links.map((link) => (
        <group key={link.to[0]}>
          {connections && <Joint link={link} progress={progress} />}
          {flow && active.has(link) && <Stream link={link} progress={progress} />}
        </group>
      ))}
    </>
  )
}
