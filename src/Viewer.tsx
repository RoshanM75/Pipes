import { useAssembly } from './AssemblyContext'
import { ContactShadows, Line } from '@react-three/drei'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import * as T from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { type Part, type Valves } from './pipelineData'
import { buildModel, pieceNames } from './models'
import { Routes } from './Routes'
import Camera, { type View } from './Camera'

export type ViewerProps = {
  amount: number
  flow: boolean
  connections: boolean
  valves: Valves
  dark: boolean
  selected: string | null
  step: number | null
  breakdown: boolean
  piece: number | null
  view: View
  onOrbit: () => void
  inspect: (id: string) => void
  toggle: (id: string) => void
  openStep: (i: number) => void
  onPiece: (i: number) => void
}

function Lights() {
  const { scene, gl } = useThree()
  useLayoutEffect(() => {
    const studio = new RoomEnvironment()
    const generator = new T.PMREMGenerator(gl)
    const map = generator.fromScene(studio, 0.035)
    scene.environment = map.texture
    scene.environmentIntensity = 0.75
    studio.dispose()
    generator.dispose()
    return () => {
      scene.environment = null
      map.dispose()
    }
  }, [scene, gl])
  return (
    <>
      <hemisphereLight args={['#ffffff', '#b5c6df', 0.83]} />
      <directionalLight position={[-5, 8, 3]} intensity={2.35} />
      <directionalLight position={[5, 4, -7]} color="#deecff" intensity={2.9} />
    </>
  )
}

function damp(a: number, b: number, dt: number) {
  return Math.abs(b - a) < 0.001 ? b : T.MathUtils.damp(a, b, 8, Math.min(dt, 0.12))
}
type Motion = { current: number }
function Item({
  part,
  progress,
  inside,
  settings: s,
}: {
  part: Part
  progress: Motion
  inside: Motion
  settings: ViewerProps
}) {
  const { pipeline, assembled, separated } = useAssembly()
  const model = useMemo(() => buildModel(part), [part])
  const { gl, invalidate } = useThree()
  const [hover, setHover] = useState(false)
  const isValve = ['manifold', 'valve', 'offtake'].includes(part.mesh)
  const guided = s.step !== null && pipeline.steps[s.step].targets.includes(part.id)
  const ghost = (s.selected !== null && s.selected !== part.id) || (s.step !== null && !guided)
  const start = useMemo(() => new T.Vector3(...assembled[part.id]), [part])
  const end = useMemo(() => new T.Vector3(...separated[part.id]), [part])
  useEffect(
    () => () =>
      model.traverse((obj) => {
        if (obj instanceof T.Mesh) {
          obj.geometry.dispose()
          obj.material.dispose()
        }
      }),
    [model],
  )
  useLayoutEffect(() => {
    for (const piece of model.children) {
      const index = piece.userData.index
      const dim = s.breakdown && s.piece !== null && index !== s.piece
      const handle = isValve && index === 0
      const opacity = ghost
        ? s.step === null
          ? 0.075
          : 0.128
        : dim
          ? 0.26
          : s.flow && !handle && !s.breakdown
            ? 0.53
            : 1
      piece.traverse((obj) => {
        if (!(obj instanceof T.Mesh)) return
        const m: T.MeshStandardMaterial = obj.material
        if (m.transparent !== opacity < 1) m.needsUpdate = true
        m.transparent = opacity < 1
        m.opacity = opacity
        m.depthWrite = opacity === 1
        m.emissive.set(
          guided || (s.breakdown && index === s.piece) ? 0x092656 : hover && !ghost ? 0x0a1728 : 0,
        )
      })
    }
    invalidate()
  }, [
    model,
    s.selected,
    s.flow,
    s.step,
    s.breakdown,
    s.piece,
    ghost,
    hover,
    guided,
    isValve,
    invalidate,
  ])
  useFrame((_, dt) => {
    model.position.lerpVectors(start, end, progress.current)
    if (part.mesh === 'manifold') {
      if (s.breakdown) model.position.set(0, 0, 0)
      model.rotation.y = s.breakdown ? 0 : ((part.turn ?? 0) * Math.PI) / 2
    }
    if (!isValve) return
    for (const child of model.children) {
      const { at, travel, gate } = child.userData
      if (!at) continue
      child.position.set(
        at[0] + travel[0] * inside.current,
        at[1] + travel[1] * inside.current,
        at[2] + travel[2] * inside.current,
      )
      if (gate) {
        const angle = s.valves[gate] ? 0 : Math.PI / 2
        child.rotation.y = damp(child.rotation.y, angle, dt)
        if (child.rotation.y !== angle) invalidate()
      }
    }
  })
  function click(e: ThreeEvent<MouseEvent>) {
    e.stopPropagation()
    if (e.delta > 5) return
    let node = e.object
    while (node.parent && node.parent !== model) node = node.parent
    if (s.breakdown && isValve) s.onPiece(node.userData.index)
    else if (node.userData.gate && node.userData.index === 0) s.toggle(node.userData.gate)
    else s.inspect(part.id)
  }

  if (s.breakdown && s.selected !== part.id) return null
  return (
    <group>
      <primitive
        object={model}
        name={part.id}
        onClick={click}
        onPointerOver={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation()
          gl.domElement.style.cursor = 'pointer'
          setHover(true)
        }}
        onPointerOut={() => {
          gl.domElement.style.cursor = ''
          setHover(false)
        }}
      ></primitive>
    </group>
  )
}

function BreakdownLines() {
  return (
    <>
      {[-2.97, -0.99, 0.99, 2.97].map((x) => (
        <group key={x}>
          <Line
            points={[
              [x, 0.1, 0.39],
              [x, 3.3, 0.39],
            ]}
            color="#6992c4"
            dashed
            dashSize={0.09}
            gapSize={0.08}
          />
          <Line
            points={[
              [x, 0, 0.87],
              [x, 0, 6.2],
            ]}
            color="#6992c4"
            dashed
            dashSize={0.09}
            gapSize={0.08}
          />
        </group>
      ))}
    </>
  )
}

const pieces = [
  [3.52, 0.39],
  [2.03, 0.39],
  [0.25, 0.39],
  [0, 1.93],
  [0, 3.18],
  [0, 4.46],
  [0, 5.93],
]
type OverlayRef = RefObject<HTMLDivElement | null>

// Keep DOM controls in the app's React root. Only their projections change on orbit.
function Projections({
  overlay,
  progress,
  inside,
}: {
  overlay: OverlayRef
  progress: Motion
  inside: Motion
}) {
  const { pipeline, assembled, separated, portsAt, manifold, labels } = useAssembly()
  const pos = useMemo(() => new T.Vector3(), [])
  useFrame(({ camera, size }) => {
    camera.updateMatrixWorld()
    function place(key: string) {
      const node = overlay.current?.querySelector<HTMLElement>('[data-marker="' + key + '"]')
      if (!node) return
      pos.project(camera)
      node.style.left = ((pos.x + 1) * size.width) / 2 + 'px'
      node.style.top = ((1 - pos.y) * size.height) / 2 + 'px'
      node.style.visibility =
        key.startsWith('piece') && inside.current < 0.91 ? 'hidden' : 'visible'
    }
    pipeline.steps.forEach(({ targets: [id] }, i) => {
      pos.lerpVectors(
        new T.Vector3(...assembled[id]),
        new T.Vector3(...separated[id]),
        progress.current,
      )
      pos.add(manifold && i === 1 ? new T.Vector3(2.12, 0.48, 0) : new T.Vector3(0, 0.51, 0.15))
      place('step' + i)
    })
    labels.forEach(({ from, to }, i) => {
      const a = new T.Vector3(...portsAt(from, separated))
      const b = new T.Vector3(...portsAt(to, separated))
      pos.set(...portsAt(from, assembled)).lerp(a.lerp(b, 0.5), progress.current)
      place('joint' + i)
    })
    pieces.forEach(([y, z], i) => {
      pos.set(-4.32, y, z)
      place('piece' + i)
    })
  })
  return null
}

function Scene({ settings: s, overlay }: { settings: ViewerProps; overlay: OverlayRef }) {
  const { pipeline } = useAssembly()
  const progress = useRef(s.amount),
    inside = useRef(0)
  const [landed, setLanded] = useState<number | null>(s.amount)

  const focus = s.selected
    ? [s.selected]
    : s.step !== null
      ? pipeline.steps[s.step].targets
      : undefined
  useFrame(({ invalidate }, dt) => {
    progress.current = damp(progress.current, s.amount, dt)
    inside.current = damp(inside.current, Number(s.breakdown), dt)
    if (progress.current !== s.amount || inside.current !== Number(s.breakdown)) invalidate()
    const at = progress.current === s.amount ? s.amount : null
    if (landed !== at) setLanded(at)
  }, -3)
  return (
    <>
      <Lights />
      <Camera
        pipeline={pipeline}
        view={s.view}
        focus={focus}
        amount={s.amount}
        breakdown={s.breakdown}
        panel={!!focus}
        guide={s.step !== null}
        onOrbit={s.onOrbit}
      />
      {pipeline.parts.map((p) => (
        <Item key={p.id} part={p} progress={progress} inside={inside} settings={s} />
      ))}
      {s.breakdown && <BreakdownLines />}
      <Projections overlay={overlay} progress={progress} inside={inside} />
      {!s.breakdown && (
        <Routes progress={progress} connections={s.connections} flow={s.flow} valves={s.valves} />
      )}
      {!s.breakdown && !s.flow && !focus && landed === s.amount && (
        <ContactShadows
          position={[0, -0.76, 0]}
          scale={pipeline.parts.length > 12 ? 70 : 26}
          opacity={s.dark ? 0.8 : 0.5}
          color="#182534"
          resolution={512}
          blur={1.9}
          far={2.8}
          frames={1}
        />
      )}
    </>
  )
}

export default function Viewer(settings: ViewerProps) {
  const { pipeline, labels } = useAssembly()
  const overlay = useRef<HTMLDivElement>(null)
  const { selected, step, connections, flow, breakdown } = settings
  return (
    <>
      <Canvas
        orthographic
        camera={{ position: [-16, 20, 21], near: 0.01, far: 150, zoom: 45 }}
        dpr={[1, 2]}
        frameloop="demand"
        gl={{ antialias: true, alpha: true, toneMapping: T.ACESFilmicToneMapping }}
        fallback={<p>This 3D viewer requires WebGL 2. Enable hardware acceleration and reload.</p>}
      >
        <Scene settings={settings} overlay={overlay} />
      </Canvas>
      <div ref={overlay} className="markers">
        {!selected &&
          step === null &&
          !connections &&
          !flow &&
          pipeline.steps.map((item, i) => (
            <div key={'step' + i} data-marker={'step' + i}>
              <button
                className={'pin pin-' + (i % 3)}
                aria-label={'Step ' + (i + 1) + ' · ' + item.title}
                title={item.title}
                onClick={() => settings.openStep(i)}
              >
                {i + 1}
              </button>
            </div>
          ))}
        {connections &&
          labels.map(({ label }, i) => (
            <span className={'joint joint-' + i} key={'joint' + i} data-marker={'joint' + i}>
              {label}
            </span>
          ))}
        {breakdown &&
          pieceNames.map((name, i) => (
            <div key={'piece' + i} data-marker={'piece' + i}>
              <button
                className={'key-pin ' + (i === settings.piece ? 'current' : '')}
                aria-label={name}
                title={name}
                onClick={() => settings.onPiece(i)}
              >
                {i + 1}
              </button>
            </div>
          ))}
      </div>
    </>
  )
}
