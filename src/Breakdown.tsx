import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Boxes, ChevronLeft, ChevronRight, RotateCcw, X } from 'lucide-react'
import type { Part } from './pipelineData'
import { breakdown, pose, type Definition } from './breakdown'
import { PartScene } from './PartScene'
import { stockImage } from './sources'
import './breakdown.css'
let capable: boolean | undefined
function webgl() {
  if (capable === undefined)
    try {
      const test = document.createElement('canvas').getContext('webgl2')
      capable = !!test
      test?.getExtension('WEBGL_lose_context')?.loseContext()
    } catch {
      capable = false
    }
  return capable
}
function Profile({
  d,
  amount,
  selected,
  choose,
  cut,
}: {
  d: Definition
  amount: number
  selected: number
  choose: (v: number) => void
  cut: boolean
}) {
  return (
    <svg className="part-plan" viewBox="-4 -3 8 6" aria-label="Inspection diagram">
      {d.ends.map((port) => (
        <g
          key={port.name}
          transform={'rotate(' + (Math.atan2(port.axis[2], port.axis[0]) * 180) / Math.PI + ')'}
        >
          <line x1={0} x2={3.6} stroke="#83a6c4" strokeDasharray=".08 .08" strokeWidth=".02" />
          <rect
            width={1.32}
            height={0.86}
            y={-0.43}
            rx={0.07}
            fill={selected === 0 ? '#146df4' : '#253747'}
          />
          {cut && <rect width={1.35} height={0.42} y={-0.21} fill="#58c9e8" />}
        </g>
      ))}
      {d.pieces.map((v, i) => {
        const [x, y, z] = pose(v, amount)
        return (
          <g
            key={v.id}
            onClick={() => choose(i)}
            transform={'translate(' + x + ' ' + (z - y) + ')'}
            cursor="pointer"
          >
            {i > 0 && v.style !== 'bore' && (
              <rect
                width=".28"
                height="1.1"
                rx=".07"
                x="-.14"
                y="-.55"
                fill={selected === i ? '#1168f7' : v.style === 'seal' ? '#ee6727' : '#617991'}
                transform={'rotate(' + (Math.atan2(v.axis[2], v.axis[0]) * 180) / Math.PI + ')'}
              />
            )}
            <circle
              r=".18"
              cy={i % 2 ? 0.72 : -0.72}
              fill={i === selected ? '#126ef3' : '#283d53'}
            />
            <text
              y={(i % 2 ? 0.72 : -0.72) + 0.074}
              textAnchor="middle"
              fill="white"
              fontSize=".21"
            >
              {i + 1}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
function Inspect({ part, close, sku }: { part: Part; close: () => void; sku?: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const d = useMemo(
    () => breakdown(part, sku ?? part.glb ?? part.name + ' · ' + part.size),
    [part, sku],
  )
  const [piece, select] = useState(-1),
    [amount, scrub] = useState(0),
    [cut, section] = useState(false),
    [reset, frame] = useState(0)
  useLayoutEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])
  const current = d.pieces[piece]
  function choose(i: number) {
    select(i)
    if (['thread', 'bore', 'seal', 'ball', 'grip'].includes(d.pieces[i]?.style)) section(true)
  }
  const movable = d.pieces.some((v) => v.travel > 0)
  return (
    <dialog
      ref={dialog}
      className="importer part-dialog"
      aria-label="Part Breakdown"
      onCancel={(e) => {
        e.stopPropagation()
        close()
      }}
    >
      <div className="import-head job-row">
        <div>
          <h2>PART BREAKDOWN · {webgl() ? '3D' : '2D'} INSPECTION</h2>
          <h3>{part.name}</h3>
          <p>{part.size}</p>
        </div>
        <button className="icon ml-auto" aria-label="Close breakdown" onClick={close}>
          <X />
        </button>
      </div>
      <div className="break-body">
        <div className="break-visual">
          <div className="part-stage">
            {webgl() ? (
              <PartScene
                definition={d}
                amount={amount}
                reset={reset}
                choose={choose}
                selected={piece}
                cut={cut}
              />
            ) : (
              <Profile d={d} amount={amount} selected={piece} choose={choose} cut={cut} />
            )}
          </div>
          <div className="part-tools">
            {movable && (
              <button className="primary" onClick={() => scrub(amount ? 0 : 100)}>
                {amount ? 'Reassemble' : 'Explode'}
              </button>
            )}
            <button className="secondary" aria-pressed={cut} onClick={() => section(!cut)}>
              Cutaway
            </button>
            <button className="secondary" onClick={() => frame(reset + 1)}>
              <RotateCcw size={15} /> Reset camera
            </button>
          </div>
          {movable ? (
            <label className="scrub">
              Separation
              <input
                type="range"
                min="0"
                max="100"
                value={amount}
                onChange={(e) => scrub(+e.target.value)}
              />
              <b>{amount}%</b>
            </label>
          ) : (
            <p>One-piece or exterior view. Use Cutaway to inspect the available surfaces.</p>
          )}
          <p>{d.description}</p>
        </div>
        <div className="part-menu">
          <div className="piece-caption">
            <small>
              {current?.status || d.pieces[0].status} ·{' '}
              {piece < 0
                ? amount
                  ? 'Separated view'
                  : 'Assembled reference'
                : piece + 1 + ' of ' + d.pieces.length}
            </small>
            <strong>{current?.name ?? 'Inspect a port or piece'}</strong>
            <p>
              {current?.purpose ??
                'Choose a number or use the list. The sequence is for inspection only.'}
            </p>
            <div className="part-tools">
              <button className="secondary" disabled={piece <= 0} onClick={() => choose(piece - 1)}>
                <ChevronLeft size={16} /> Previous
              </button>
              <button
                className="secondary"
                disabled={piece === d.pieces.length - 1}
                onClick={() => choose(piece + 1)}
              >
                Next <ChevronRight size={16} />
              </button>
            </div>
          </div>
          <div className="part-options">
            {d.pieces.map((v, i) => (
              <button key={v.id} aria-pressed={piece === i} onClick={() => choose(i)}>
                <b>{i + 1}</b>
                {v.name}
                <small>{v.travel ? 'Moves' : 'Fixed'}</small>
              </button>
            ))}
          </div>
          <p>
            Representative internals and separation distances. Check the exact SKU with the
            manufacturer.
          </p>
          {d.pages.length > 0 && (
            <p>
              Stock photos · exterior reference{' '}
              {d.pages.map((page) => (
                <a key={page} target="_blank" rel="noreferrer" href={stockImage(page)}>
                  {' '}
                  p. {page} ↗
                </a>
              ))}
            </p>
          )}
        </div>
      </div>
    </dialog>
  )
}
export function Breakdown({
  part,
  sku,
  label = 'Part Breakdown',
  pause,
}: {
  part: Part
  sku?: string
  label?: string
  pause?: () => void
}) {
  const [open, set] = useState(false)
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className="part-launch"
        onClick={() => {
          pause?.()
          set(true)
        }}
      >
        <Boxes size={16} />
        {label}
      </button>
      {open &&
        createPortal(
          <Inspect part={part} sku={sku} close={() => set(false)} />,
          document.querySelector('.app')!,
        )}
    </>
  )
}
