import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Line, OrbitControls } from '@react-three/drei'
import { useRef, useLayoutEffect, useMemo, type RefObject } from 'react'
import * as T from 'three'
import { pose, type Piece, type Definition } from './breakdown'
import type { Point } from './pipelineData'

const up = new T.Vector3(0, 1, 0)
const orient = (a: Point) => new T.Quaternion().setFromUnitVectors(up, new T.Vector3(...a))
const section = [new T.Plane(new T.Vector3(0, -1, 0), 0)]
const ink = '#263844',
  accent = '#126ef3'
type Finish = { color: string; cut?: boolean }
function Plastic({ color, cut }: Finish) {
  return (
    <meshStandardMaterial
      color={color}
      metalness={0.18}
      roughness={0.39}
      side={T.DoubleSide}
      clippingPlanes={cut ? section : []}
      emissive={color === accent ? '#072865' : '#000'}
    />
  )
}
// A turned, hollow profile. The Y axis is rotated onto its port axis by the caller.
function Sleeve({
  r = 0.46,
  hole = 0.245,
  len = 1.3,
  at = 0,
  ratio = 1,
  ...finish
}: Finish & { r?: number; hole?: number; len?: number; at?: number; ratio?: number }) {
  const a = -len / 2,
    b = len / 2,
    t = Math.min(0.025, len / 5)
  const pts = useMemo(
    () =>
      [
        [hole, a + t],
        [hole + t, a],
        [r - t, a],
        [r, a + t],
        [r * ratio, b - t],
        [r * ratio - t, b],
        [hole + t, b],
        [hole, b - t],
        [hole, a + t],
      ].map(([x, y]) => new T.Vector2(x, y)),
    [r, hole, len, ratio],
  )
  return (
    <mesh position={[0, at, 0]}>
      <latheGeometry args={[pts, 48]} />
      <Plastic {...finish} />
    </mesh>
  )
}
function Helix({ inner, ...finish }: Finish & { inner: boolean }) {
  const curve = useMemo(
    () =>
      new T.CatmullRomCurve3(
        Array.from({ length: 181 }, (_, i) => {
          const angle = (10 * Math.PI * i) / 180,
            r = inner ? 0.304 : 0.359
          return new T.Vector3(r * Math.sin(angle), -0.3 + i / 300, r * Math.cos(angle))
        }),
      ),
    [inner],
  )
  return (
    <mesh>
      <tubeGeometry args={[curve, 180, 0.036, 7, false]} />
      <Plastic {...finish} />
    </mesh>
  )
}
const lanes = [-1.56, -0.52, 0.52, 1.56]
function Shape({
  item,
  d,
  active,
  cut,
}: {
  item: Piece
  d: Definition
  active: boolean
  cut: boolean
}) {
  const color = (v: string) => (active ? accent : v)
  const manifold = d.family === 'manifold'
  const row = manifold ? lanes : [0]
  const bore = item.style === 'bore'
  const shell = { color: color(ink), cut }
  switch (item.style) {
    case 'body':
    case 'bore': {
      const pipe = ['pipe', 'ldpe'].includes(d.family)
      if (bore && !active) return null
      const fill = { color: color('#36c2f2') }
      return (
        <>
          {d.ends.map((e) => {
            const female = e.kind === 'female',
              male = e.kind === 'male' || e.kind === 'barb'
            return (
              <group key={e.name} quaternion={orient(e.axis)}>
                {bore ? (
                  <mesh position={[0, 0.64, 0]}>
                    <cylinderGeometry args={[0.22, 0.22, 1.28, 28]} />
                    <Plastic {...fill} />
                  </mesh>
                ) : (
                  <>
                    <Sleeve
                      {...shell}
                      at={0.64}
                      len={1.32}
                      r={pipe ? 0.335 : male ? 0.36 : e.kind === 'compression' ? 0.382 : 0.45}
                      hole={female ? 0.32 : 0.245}
                      ratio={d.family === 'reducer' && e.name === 'Outlet' ? 0.87 : 1}
                    />
                    {female && (
                      <>
                        <Sleeve {...shell} at={0.67} len={0.13} r={0.52} hole={0.32} />
                        <Sleeve {...shell} at={1.24} len={0.16} r={0.495} hole={0.32} />
                      </>
                    )}
                    {e.kind === 'compression' && (
                      <Sleeve {...shell} at={0.57} len={0.17} r={0.528} hole={0.245} />
                    )}
                  </>
                )}
              </group>
            )
          })}
          {!pipe && (
            <mesh>
              {manifold ? (
                <boxGeometry args={[3.95, bore ? 0.42 : 0.78, bore ? 0.4 : 0.86]} />
              ) : (
                <sphereGeometry args={[bore ? 0.22 : 0.452, 40, 28]} />
              )}
              <Plastic {...(bore ? fill : shell)} />
            </mesh>
          )}
          {manifold &&
            lanes.map((x) => (
              <group key={x} position={[x, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
                {bore ? (
                  <mesh position={[0, 0.65, 0]}>
                    <cylinderGeometry args={[0.21, 0.21, 1.3, 28]} />
                    <Plastic {...fill} />
                  </mesh>
                ) : (
                  <Sleeve {...shell} r={0.36} len={1.35} at={0.65} />
                )}
              </group>
            ))}
        </>
      )
    }
    case 'nut':
      return (
        <>
          <Sleeve
            len={0.82}
            hole={0.406}
            r={0.565}
            ratio={0.92}
            color={color('#1c2836')}
            cut={cut}
          />
          {Array.from({ length: 12 }, (_, n) => (
            <group key={n} rotation={[0, (n * Math.PI) / 6, 0]}>
              <mesh position={[0.542, 0, 0]} rotation={[0, 0, 0.055]}>
                <boxGeometry args={[0.09, 0.68, 0.11]} />
                <Plastic {...shell} />
              </mesh>
            </group>
          ))}
          <Sleeve at={0.36} len={0.11} r={0.526} hole={0.3} color={color('#35485c')} cut={cut} />
        </>
      )
    case 'grip':
      return (
        <>
          <Sleeve
            len={0.24}
            hole={0.258}
            r={0.408}
            ratio={0.9}
            color={color('#e8cf9e')}
            cut={cut}
          />
          {[-0.07, 0, 0.07].map((t) => (
            <Sleeve
              key={t}
              at={t}
              len={0.03}
              hole={0.244}
              r={0.306}
              color={color('#af7a39')}
              cut={cut}
            />
          ))}
        </>
      )
    case 'seal':
      return (
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[d.family === 'tank' ? 0.53 : 0.328, 0.069, 16, 56]} />
          <Plastic color={color('#eb6421')} cut={cut} />
        </mesh>
      )
    case 'thread':
    case 'male':
      return (
        <Helix
          color={color(item.style === 'thread' ? '#f79b37' : '#5c7288')}
          inner={item.style === 'thread'}
          cut={cut}
        />
      )
    case 'barb':
      return (
        <>
          {[-0.22, 0, 0.22].map((y) => (
            <Sleeve key={y} at={y} r={0.44} ratio={0.81} hole={0.245} len={0.2} {...shell} />
          ))}
        </>
      )
    case 'handle':
      return (
        <>
          {row.map((x) => (
            <group key={x} position={[x, 0, manifold ? 0.51 : 0]}>
              <mesh position={[0, -0.23, 0]}>
                <cylinderGeometry args={[0.16, 0.16, 0.48, 26]} />
                <Plastic {...shell} />
              </mesh>
              <mesh>
                <boxGeometry args={[manifold ? 0.91 : 1.28, 0.19, 0.32]} />
                <Plastic color={color('#fa5118')} />
              </mesh>
              <mesh>
                <cylinderGeometry args={[0.238, 0.25, 0.28, 30]} />
                <Plastic color={color('#fd702b')} />
              </mesh>
            </group>
          ))}
        </>
      )
    case 'ball':
      return (
        <>
          {row.map((x) => (
            <mesh key={x} position={[x, 0, manifold ? 0.51 : 0]}>
              <sphereGeometry args={[0.345, 32, 20]} />
              <Plastic color={color('#8a9aaa')} cut={cut} />
            </mesh>
          ))}
        </>
      )
    case 'flange':
      return <Sleeve r={0.75} hole={0.25} len={0.14} {...shell} />
    default:
      return <Sleeve r={0.37} hole={0.245} len={0.08} color={color('#617483')} cut={cut} />
  }
}
type Props = {
  definition: Definition
  selected: number
  amount: number
  cut: boolean
  choose: (n: number) => void
  reset: number
}
type Leads = RefObject<(SVGLineElement | null)[]>
function Scene({
  definition: d,
  selected,
  amount,
  cut,
  choose,
  reset,
  leads,
}: Props & { leads: Leads }) {
  const { camera, size, invalidate } = useThree()
  const long = d.ends.some((e) => e.kind === 'compression') || d.family === 'tank'
  // Keep one-sided compression groups in frame as they slide off a port.
  const nuts = d.pieces.filter((v) => v.style === 'nut')
  const center = new T.Vector3()
  for (const nut of nuts) {
    center.addScaledVector(new T.Vector3(...nut.axis), (-nut.travel * amount) / 200)
  }
  if (d.family === 'elbow') {
    center.x += 0.25
    center.z -= 0.38
  }
  const space =
    d.family === 'elbow' && d.ends.some((e) => e.kind === 'female')
      ? 6.85
      : long
        ? 7.75
        : d.family === 'manifold'
          ? 5.55
          : 4.6
  useLayoutEffect(() => {
    camera.position.set(3, 7, 8)
    camera.zoom = Math.min(size.width / space, size.height / (space * 0.66))
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
    invalidate()
  }, [camera, reset, size, space, invalidate])
  useFrame(() => {
    d.pieces.forEach((v, i) => {
      const pos = new T.Vector3(...pose(v, amount))
      if (v.style === 'bore') pos.z += 0.24
      if (v.style === 'body') pos.y += 0.28
      pos.add(center).project(camera)
      leads.current[i]?.setAttribute('x2', String(50 * (1 + pos.x)))
      leads.current[i]?.setAttribute('y2', String(50 * (1 - pos.y)))
    })
  })
  return (
    <>
      <hemisphereLight args={['#ffffff', '#87a1c0', 1.65]} />
      <directionalLight position={[-4, 6, 4]} intensity={3.2} />
      <directionalLight position={[4, 2, -4]} intensity={2.1} />
      <group position={center}>
        {d.ends.map((e) => (
          <Line
            key={e.name}
            points={[
              [0, 0, 0],
              e.axis.map((v) => v * (e.kind === 'compression' ? 3.6 : 1.84)) as Point,
            ]}
            color="#377fdb"
            dashed
            dashSize={0.09}
            gapSize={0.07}
          />
        ))}
        {d.pieces.map((piece, i) => (
          <group
            key={piece.id}
            name={piece.id}
            quaternion={orient(piece.axis)}
            position={pose(piece, amount)}
            onClick={(e) => {
              if (e.delta < 5) {
                e.stopPropagation()
                choose(i)
              }
            }}
          >
            <group
              quaternion={
                piece.style === 'body' || piece.style === 'bore'
                  ? orient(piece.axis).invert()
                  : undefined
              }
            >
              <Shape
                item={piece}
                d={d}
                active={selected === i}
                cut={cut && (!piece.travel || amount < 18)}
              />
            </group>
          </group>
        ))}
      </group>
      <OrbitControls
        key={reset}
        makeDefault
        enablePan={false}
        minZoom={15}
        maxZoom={460}
        enableDamping={false}
      />
    </>
  )
}

export function PartScene(props: Props) {
  const leads = useRef<(SVGLineElement | null)[]>([])
  const list = props.definition.pieces
  // Pin the run groups to opposite margins. Labels stay put while the camera rotates.
  const left = list.filter((v) => v.axis[0] < 0 || v.style === 'bore')
  const right = list.filter((v) => !left.includes(v))
  function at(i: number) {
    const v = list[i],
      isLeft = left.includes(v),
      side = isLeft ? left : right
    return [
      isLeft ? 7 : 93,
      side.length === 1 ? 50 : 10 + (80 * side.indexOf(v)) / (side.length - 1),
    ]
  }
  return (
    <>
      <Canvas
        orthographic
        frameloop="demand"
        dpr={[1, 1.5]}
        gl={{ antialias: true, localClippingEnabled: true }}
        onCreated={({ gl }) => {
          gl.localClippingEnabled = true
        }}
      >
        <Scene {...props} leads={leads} />
      </Canvas>
      <svg
        className="piece-leads"
        aria-hidden="true"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        {list.map((v, i) => (
          <line
            ref={(el) => {
              leads.current[i] = el
            }}
            key={v.id}
            x1={at(i)[0]}
            y1={at(i)[1]}
            stroke={props.selected === i ? '#126ef3' : '#6a8db2'}
            strokeWidth={props.selected === i ? 1.8 : 1}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      {list.map((v, i) => (
        <button
          key={v.id}
          aria-pressed={props.selected === i}
          className="piece-pin"
          title={v.name}
          aria-label={'Callout ' + (i + 1) + ' ' + v.name}
          style={{ left: at(i)[0] + '%', top: at(i)[1] + '%' }}
          onClick={() => props.choose(i)}
        >
          {i + 1}
        </button>
      ))}
    </>
  )
}
