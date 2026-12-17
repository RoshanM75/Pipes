import { useId } from 'react'
import type { Part } from './pipelineData'

export function Brand() {
  return (
    <div className="flex items-center gap-2.5 brand">
      <svg width="33" height="33" viewBox="0 0 36 36" aria-hidden>
        <rect rx="10" width="36" height="36" fill="#1662f8" />
        <path
          d="M10 28V15a6 6 0 0 1 6-6h5a6 6 0 1 1 0 12h-3"
          fill="none"
          stroke="white"
          strokeWidth="4.6"
        />
        <path
          d="M6.3 26.6h7.4M18.5 17.3v7.4"
          stroke="white"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
      Pipes
    </div>
  )
}
export function ManifoldIcon() {
  return (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M2 9h20v5H2zM10 9V5h4v4M9 5h6M4 14v5m5.3-5v5m5.4-5v5m5.3-5v5M3 19h2m3.3 0h2m3.4 0h2m3.3 0h2" />
    </svg>
  )
}

export function Thumbnail({ mesh }: { mesh: Part['mesh'] }) {
  const id = useId()
  const fill = 'url(#' + id + ')'
  return (
    <svg width="42" height="38" viewBox="0 0 52 44" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#293649" />
          <stop offset=".24" stopColor="#586577" />
          <stop offset=".5" stopColor="#202b3a" />
          <stop offset=".91" stopColor="#0b1320" />
          <stop offset="1" stopColor="#313b4a" />
        </linearGradient>
      </defs>
      {mesh === 'pipe' || mesh === 'ldpe' ? (
        <g transform="rotate(-32 26 22)">
          <rect x="6" y="15" width="39" height="14" fill={fill} />
          <ellipse cx="45" cy="22" rx="3" ry="7" fill="#273448" />
          <path
            d="M6 18h39m-39 9h39"
            stroke={mesh === 'ldpe' ? '#19b68a' : '#0d8dff'}
            strokeWidth="1.4"
          />
          <ellipse cx="6" cy="22" rx="3" ry="7" fill="#0f1725" stroke="#596374" strokeWidth="1.3" />
        </g>
      ) : mesh === 'tee' || mesh === 'elbow' ? (
        <g transform="rotate(-22 26 22)">
          <rect x="19" y="14" width="14" height="24" rx="4" fill={fill} />
          <rect x="17" y="29" width="18" height="9" rx="2" fill={fill} />
          <rect x="5" y="9" width={mesh === 'tee' ? 42 : 28} height="15" rx="6" fill={fill} />
          <rect x="4" y="7" width="12" height="19" rx="2" fill={fill} />
          {mesh === 'tee' && <rect x="36" y="7" width="12" height="19" rx="2" fill={fill} />}
          <path d="M16 9v15M19 29h14" stroke="#1683ef" strokeWidth="1.5" />
        </g>
      ) : mesh === 'offtake' || mesh === 'valve' || mesh === 'barb' ? (
        <g transform="rotate(-20 26 22)">
          <rect x="4" y="19" width="44" height="11" rx="2" fill={fill} />
          <rect x="13" y="15" width="22" height="19" rx="5" fill={fill} />
          {[6, 9, 37, 41, 45].map((x) => (
            <rect key={x} x={x} y="18" width="2" height="13" fill={fill} />
          ))}
          {mesh !== 'barb' && (
            <>
              <rect x="20" y="8" width="9" height="11" rx="2" fill="#e25212" />
              <rect x="13" y="7" width="23" height="7" rx="3.5" fill="#ff7c25" />
            </>
          )}
        </g>
      ) : mesh === 'wall' ? (
        <path d="M9 15L42 4v26L9 41Z" fill="#78b7d6" stroke="#3c85b0" strokeWidth="1.5" />
      ) : mesh === 'pump' || mesh === 'filter' ? (
        <g transform="rotate(23 26 22)">
          <rect x="5" y="8" width="29" height="28" rx="5" fill={fill} />
          <ellipse cx="30" cy="22" rx="8" ry="14" fill={mesh === 'pump' ? '#286ead' : '#536681'} />
          <rect x="28" y="15" width="17" height="14" fill={fill} />
          <ellipse cx="45" cy="22" rx="3" ry="7" fill="#101826" stroke="#566572" />
        </g>
      ) : mesh === 'manifold' ? (
        <g transform="rotate(-16 26 22)">
          <rect x="3" y="12" width="46" height="11" rx="2" fill={fill} />
          <rect x="21" y="6" width="10" height="7" rx="1.5" fill="#f76618" />
          {[9, 20, 31, 42].map((x) => (
            <g key={x}>
              <rect x={x - 4} y="19" width="8" height="13" rx="1" fill={fill} />
              <rect x={x - 3} y="31" width="6" height="4" fill={fill} />
              <circle cx={x} cy="19" r="4.5" fill="#ff6013" />
              <path d={'M' + x + ' 15v9'} stroke="#ffab59" strokeWidth="2" />
            </g>
          ))}
        </g>
      ) : (
        <g transform="rotate(-32 26 22)">
          <rect x="5" y="12" width="22" height="21" fill={fill} rx="3" />
          <rect x="24" y="14" width="14" height="17" rx="2" fill={fill} />
          <rect
            x="35"
            y={mesh === 'mta' ? 16 : 14}
            width="11"
            height={mesh === 'mta' ? 13 : 17}
            rx="1"
            fill={fill}
          />
          {[36, 38.5, 41, 43.5].map((x) => (
            <path key={x} d={'M' + x + ' 16v13'} stroke="#111827" strokeWidth="1.3" />
          ))}
          <path d="M8 14h17M9 19h17M8 25h17M9 30h15" stroke="#101826" strokeWidth="1.8" />
          <ellipse rx="4.8" ry="10" cx="6" cy="22.5" fill="#28303d" />
          <ellipse rx="3" ry="7" cx="5.5" cy="22.5" fill="#0d1521" />
          <rect x="24" y="11" width="3.5" height="23" fill={fill} rx="1" />
          <path d="M28 13v19" stroke="#1683ef" strokeWidth="1.6" />
        </g>
      )}
    </svg>
  )
}
