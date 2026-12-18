import { extent } from './AssemblyContext'
import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useRef, type ComponentRef } from 'react'
import * as T from 'three'
import { layout, type Assembly, type Point } from './pipelineData'

const iso: Point = [-0.81, 1.02, 1.05]
const views: Record<string, Point> = {
  Isometric: iso,
  Top: [0, 1, 0.001],
  Front: [0, 0.18, 1],
  Side: [-1, 0.24, 0],
}
export const presets = Object.keys(views)
export type View = { name: string; serial: number; zoom?: number }
type Params = {
  pipeline: Assembly
  view: View
  focus?: string[]
  breakdown: boolean
  amount: number
  panel: boolean
  guide: boolean
  onOrbit: () => void
}

function framing(
  width: number,
  height: number,
  { pipeline, view, focus, breakdown, amount, panel, guide }: Params,
) {
  const positions = layout(pipeline, amount)
  const selected = focus?.length
  const direction = new T.Vector3(
    ...(breakdown ? ([-0.25, 1.01, 1.2] as Point) : views[view.name] || iso),
  ).normalize()
  const right = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), direction).normalize()
  const up = new T.Vector3().crossVectors(direction, right)
  const bounds = new T.Box2()
  function include(at: Point, x: number, y: number, z: number) {
    const point = new T.Vector3(...at)
    for (const dx of [-x, x])
      for (const dy of [-y, y])
        for (const dz of [-z, z]) {
          const corner = point.clone().add(new T.Vector3(dx, dy, dz))
          bounds.expandByPoint(new T.Vector2(corner.dot(right), corner.dot(up)))
        }
  }
  if (breakdown) include([-0.22, 1.45, 2.53], 4.17, 2.18, 3.94)
  else
    for (const p of pipeline.parts) {
      if (selected && !focus!.includes(p.id)) continue
      const [x, y, z] = positions[p.id]
      if (p.mesh === 'manifold') {
        const side = (p.turn ?? 0) % 2
        include([x, y + 0.23, z + (side ? 0 : 0.31)], side ? 2.1 : 3.85, 0.84, side ? 3.85 : 2.1)
      } else for (const corner of extent(p, [x, y, z])) include(corner, 0.34, 0.34, 0.34)
    }
  const small = width <= 760
  const side = panel && !small ? 314 : 0
  const bottom =
    (small ? 95 : 128) +
    (panel && small ? (breakdown ? 221 : guide ? 161 : 197) : !panel && amount > 0 ? 52 : 0)
  const top = small ? 78 : 72
  const availableWidth = Math.max(150, width - side)
  const availableHeight = Math.max(125, height - top - bottom)
  const size = bounds.getSize(new T.Vector2())
  const zoom = Math.min(
    (availableWidth * (small ? 0.9 : 0.84)) / size.x,
    (availableHeight * (selected ? 0.81 : 0.93)) / size.y,
    selected && selected === 1 ? Math.min(availableHeight, availableWidth) * 0.235 : Infinity,
  )
  const center = bounds.getCenter(new T.Vector2())
  const target = right
    .clone()
    .multiplyScalar(center.x + side / (2 * zoom))
    .addScaledVector(up, center.y + (top - bottom) / (2 * zoom))
  // Keep the orbit pivot near the selected part, including along the viewing axis.
  const pivot = breakdown
    ? new T.Vector3(0, 1.45, 2.53)
    : new T.Vector3(...positions[focus?.[0] ?? pipeline.anchor])
  if (!selected || selected === 1) target.addScaledVector(direction, pivot.dot(direction))
  return { direction, zoom, target }
}

export default function Camera(props: Params) {
  const { camera, size, invalidate } = useThree()
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const next = useRef<ReturnType<typeof framing> | null>(null)
  const first = useRef(true)
  const { view, amount, breakdown, panel, guide, focus } = props
  const active = focus?.join(',')
  useLayoutEffect(() => {
    next.current = framing(size.width, size.height, props)
    invalidate()
  }, [size.width, size.height, view.serial, amount, breakdown, panel, guide, active])
  useLayoutEffect(() => {
    if (!view.zoom) return
    next.current = null
    camera.zoom = T.MathUtils.clamp(camera.zoom * view.zoom, 6, 650)
    camera.updateProjectionMatrix()
    invalidate()
  }, [view.zoom, view.serial, camera, invalidate])

  useFrame((_, dt) => {
    const dest = next.current,
      orbit = controls.current
    if (!dest || !orbit) return
    const t = first.current ? 1 : 1 - Math.exp(-7.5 * Math.min(0.1, dt))
    first.current = false
    const from = camera.position.clone().sub(orbit.target).normalize()
    const dir = from.lerp(dest.direction, t).normalize()
    orbit.target.lerp(dest.target, t)
    camera.position.copy(orbit.target).addScaledVector(dir, 80)
    camera.zoom = T.MathUtils.lerp(camera.zoom, dest.zoom, t)
    camera.updateProjectionMatrix()
    orbit.update()
    if (
      camera.position.distanceTo(dest.direction.clone().multiplyScalar(80).add(dest.target)) <
        0.002 &&
      Math.abs(camera.zoom - dest.zoom) < 0.01
    )
      next.current = null
    else invalidate()
  }, -2)
  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enablePan={false}
      minZoom={1}
      maxZoom={650}
      minPolarAngle={0.001}
      maxPolarAngle={Math.PI - 0.02}
      onStart={() => {
        next.current = null
        props.onOrbit()
      }}
    />
  )
}
