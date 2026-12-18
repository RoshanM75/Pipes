import { createContext, useContext } from 'react'
import {
  add,
  pipeline as showcase,
  layout,
  portsAt as getPort,
  type Assembly,
  type Layout,
  type Link,
  type Point,
  type Part,
} from './pipelineData'

export function prepare(pipeline: Assembly) {
  const partsById = Object.fromEntries(pipeline.parts.map((p) => [p.id, p]))
  const assembled = layout(pipeline, 0),
    separated = layout(pipeline, 1)
  const portsAt = (end: Link['from'], origins: Layout) => getPort(end, origins, partsById)
  function path(link: Link, at: Layout) {
    const [a] = link.from,
      [b] = link.to
    const p = portsAt(link.from, at),
      q = portsAt(link.to, at)
    const start = a === pipeline.source ? portsAt([a, 'in'], at) : at[a]
    const end =
      !pipeline.links.some((l) => l.from[0] === b) && partsById[b].ports.out
        ? portsAt([b, 'out'], at)
        : at[b]
    const turn: Point =
      partsById[a].mesh === 'manifold' || partsById[a].ports.left
        ? partsById[a].ports[link.from[1]].axis[0]
          ? [at[a][0], 0, p[2]]
          : [p[0], 0, at[a][2]]
        : at[a]
    return [start, at[a], turn, p, q, at[b], end]
  }
  const gates = pipeline.parts.flatMap((p) =>
    Object.values(p.ports)
      .filter((port) => port.valve)
      .map((port, i) => ({
        id: port.valve!,
        name: p.mesh === 'manifold' ? 'Outlet ' + (i + 1) : p.name,
      })),
  )
  const manifold = pipeline === showcase
  return {
    pipeline,
    assembled,
    separated,
    partsById,
    portsAt,
    path,
    gates,
    manifold,
    labels: manifold ? pipeline.links.slice(0, 4) : pipeline.links,
  }
}
export const AssemblyContext = createContext<ReturnType<typeof prepare> | null>(null)
export const useAssembly = () => useContext(AssemblyContext)!
export function extent(p: Part, origin: Point) {
  const radius = p.mesh === 'wall' ? 1.68 : p.mesh === 'filter' ? 1.4 : p.mesh === 'pump' ? 1 : 0.69
  return [
    add(origin, [-radius, -radius, -0.4]),
    add(origin, [radius, radius, 0.4]),
    ...Object.values(p.ports).map((port) => add(origin, port.position)),
  ]
}
