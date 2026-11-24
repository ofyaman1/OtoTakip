// Basit, erişilebilir grafikler (SVG/HTML). Renkler doğrulanmış koyu tema paletinden:
// seri 1 mavi #3987e5, seri 2 turuncu #d95926 (zemin #18181b üzerinde tüm kontrollerden geçer).
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Table2, BarChart3 } from 'lucide-react'

export const SERIES = ['#3987e5', '#d95926']
const GRID = '#2c2c2a'
const AXIS = '#383835'
const MUTED = '#898781'

function useWidth() {
  const ref = useRef(null)
  const [w, setW] = useState(600)
  // İlk ölçüm çizimden önce (grafik bir an geniş görünüp sonra küçülmesin)
  useLayoutEffect(() => {
    if (ref.current) setW(Math.max(260, Math.round(ref.current.getBoundingClientRect().width)))
  }, [])
  // Sonraki boyut değişiklikleri (döndürme, pencere boyutu)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

// 0'dan başlayan "yuvarlak" eksen üst sınırı ve 4 bölme
function niceMax(v) {
  if (v <= 0) return 1
  const p = 10 ** Math.floor(Math.log10(v))
  const n = v / p
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10
  return step * p
}

// Yalnızca üst köşeleri yuvarlatılmış çubuk (taban düz, eksene oturur)
const barPath = (x, y, w, h, r = 4) => {
  if (h <= 0) return ''
  const rr = Math.min(r, w / 2, h)
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`
}

export function Legend({ series }) {
  if (series.length < 2) return null
  return (
    <div className="mb-3 flex flex-wrap gap-4 text-xs text-zinc-400">
      {series.map((s, i) => (
        <span key={s.name} className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color || SERIES[i] }} /> {s.name}
        </span>
      ))}
    </div>
  )
}

/**
 * Dikey (gruplu) çubuk grafik. data: [{ label, values: [n, n?] }], series: [{ name }]
 */
export function BarChart({ data, series, format = (v) => v, height = 220, shortFormat }) {
  const [ref, width] = useWidth()
  const [hover, setHover] = useState(null)
  const m = { t: 8, r: 8, b: 26, l: 56 }
  const iw = width - m.l - m.r, ih = height - m.t - m.b
  const max = niceMax(Math.max(0, ...data.flatMap((d) => d.values)))
  const y = (v) => m.t + ih - (v / max) * ih
  const groupW = iw / Math.max(1, data.length)
  const n = series.length
  const gap = 2 // bitişik çubuklar arasında zemin boşluğu
  const barW = Math.max(3, Math.min(26, (groupW * 0.7 - gap * (n - 1)) / n))
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max)
  const sf = shortFormat || format
  // Etiketler sığmıyorsa seyreltilir
  const every = Math.ceil(data.length / Math.max(1, Math.floor(iw / 48)))

  return (
    // Ölçülen kutu kapsayıcının genişliğini almalı; içerik onu genişletmemeli (yoksa ölçüm hep ilk değerde kalır)
    <div ref={ref} className="relative w-full min-w-0 overflow-hidden">
      <Legend series={series} />
      <svg width={width} height={height} className="block" role="img" aria-label={series.map((s) => s.name).join(', ')}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={m.l} x2={width - m.r} y1={y(t)} y2={y(t)} stroke={t === 0 ? AXIS : GRID} strokeWidth="1" />
            <text x={m.l - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize="11" fill={MUTED} style={{ fontVariantNumeric: 'tabular-nums' }}>{sf(t)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const gx = m.l + i * groupW
          const start = gx + (groupW - (barW * n + gap * (n - 1))) / 2
          return (
            <g key={d.label}>
              {d.values.map((v, j) => (
                <path key={j} d={barPath(start + j * (barW + gap), y(v), barW, m.t + ih - y(v))} fill={series[j].color || SERIES[j]} opacity={hover === null || hover === i ? 1 : 0.45} />
              ))}
              {/* Seyreltme son elemandan sayılır: en güncel dönem her zaman etiketli */}
              {(data.length - 1 - i) % every === 0 && <text x={gx + groupW / 2} y={height - 8} textAnchor="middle" fontSize="11" fill={MUTED}>{d.label}</text>}
              {/* Çubuktan geniş görünmez hedef: tüm sütun */}
              <rect x={gx} y={m.t} width={groupW} height={ih} fill="transparent" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} />
            </g>
          )
        })}
      </svg>
      {hover !== null && (
        <div
          className="pointer-events-none absolute z-10 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs shadow-xl"
          style={{ left: Math.min(width - 170, Math.max(0, m.l + hover * groupW + groupW / 2 - 80)), top: 24 }}
        >
          <div className="mb-1 font-semibold text-zinc-200">{data[hover].fullLabel || data[hover].label}</div>
          {series.map((s, j) => (
            <div key={s.name} className="flex items-center justify-between gap-4 text-zinc-400">
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: s.color || SERIES[j] }} />{s.name}</span>
              <span className="font-semibold text-zinc-100 tabular-nums">{format(data[hover].values[j])}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/** Yatay çubuklar (sıralama): tek seri, değer etiketi çubuğun sonunda */
export function HBarList({ rows, format = (v) => v, color = SERIES[0], empty = 'Veri yok.' }) {
  if (!rows.length) return <div className="py-6 text-center text-sm text-zinc-500">{empty}</div>
  const max = Math.max(...rows.map((r) => r.value)) || 1
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label} className="group" title={`${r.label}: ${format(r.value)}${r.hint ? ` · ${r.hint}` : ''}`}>
          <div className="mb-1 flex justify-between gap-3 text-xs">
            <span className="truncate text-zinc-300">{r.label}</span>
            <span className="shrink-0 font-semibold text-zinc-100 tabular-nums">{format(r.value)}{r.hint && <span className="ml-1 font-normal text-zinc-500">{r.hint}</span>}</span>
          </div>
          <div className="h-2 rounded-full bg-zinc-800/70">
            <div className="h-2 rounded-full transition-[filter] group-hover:brightness-125" style={{ width: `${Math.max(2, (r.value / max) * 100)}%`, background: color }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

/** Grafik kartı: başlık + grafik / tablo görünümü geçişi (erişilebilirlik için tablo her zaman var) */
export function ChartCard({ title, desc, table, children, className = '' }) {
  const [asTable, setAsTable] = useState(false)
  return (
    <section className={`card min-w-0 p-5 ${className}`}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="font-bold">{title}</h3>
          {desc && <p className="text-xs text-zinc-500">{desc}</p>}
        </div>
        {table && (
          <button className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-white" onClick={() => setAsTable(!asTable)}>
            {asTable ? <><BarChart3 size={13} /> Grafik</> : <><Table2 size={13} /> Tablo</>}
          </button>
        )}
      </div>
      {asTable ? (
        <div className="max-h-72 overflow-auto">
          <table className="w-full text-sm">
            <thead><tr>{table.head.map((h, i) => <th key={h} className={`th ${i ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-zinc-800">
              {table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={`td ${j ? 'text-right tabular-nums' : ''}`}>{c}</td>)}</tr>)}
            </tbody>
          </table>
        </div>
      ) : children}
    </section>
  )
}
