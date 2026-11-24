import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

// Listeyi sayfalara böler; liste (ör. arama) değişince ilk sayfaya döner
export function usePaged(list, initialSize = 25) {
  const [size, setSize] = useState(initialSize)
  const [page, setPage] = useState(1)
  const pages = Math.max(1, Math.ceil(list.length / size))
  useEffect(() => { setPage(1) }, [list.length, size])
  const p = Math.min(page, pages)
  return { rows: list.slice((p - 1) * size, p * size), page: p, pages, size, setSize, setPage, total: list.length }
}

export default function Pager({ page, pages, size, setSize, setPage, total, unit = 'kayıt' }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 px-4 py-3 text-sm text-zinc-400">
      <div className="flex items-center gap-2">
        <span>{total} {unit}</span>
        <span className="text-zinc-600">·</span>
        <span>Sayfa başına</span>
        <select className="input !w-20 !py-1" value={size} onChange={(e) => setSize(Number(e.target.value))}>
          {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </div>
      <div className="flex items-center gap-2">
        <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft size={14} /> Önceki</button>
        <span className="tabular-nums">{page} / {pages}</span>
        <button className="btn btn-ghost btn-sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Sonraki <ChevronRight size={14} /></button>
      </div>
    </div>
  )
}
