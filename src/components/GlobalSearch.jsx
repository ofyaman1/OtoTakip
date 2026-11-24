import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Car, ClipboardList, Search, User } from 'lucide-react'
import { useStore } from '../store'

const norm = (s) => String(s || '').toLocaleLowerCase('tr').replace(/\s+/g, '')

// Üst çubuktaki genel arama: müşteri, plaka/araç ve iş emri. Ctrl+K (Mac'te ⌘K) ile açılır.
export default function GlobalSearch() {
  const { data, maps } = useStore()
  const nav = useNavigate()
  const inputRef = useRef(null)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        inputRef.current?.focus()
        setOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const results = useMemo(() => {
    const n = norm(q)
    if (n.length < 2) return []
    const out = []
    const no = n.replace(/^#/, '')
    for (const w of data.workOrders) {
      if (String(w.no).startsWith(no) || norm(w.complaint).includes(n)) {
        out.push({ type: 'wo', id: w.id, icon: ClipboardList, title: `İş emri #${w.no}`, sub: `${maps.vehicle[w.vehicleId]?.plate || ''} · ${w.complaint}`, to: `/panel/is-emirleri?ac=${w.id}` })
      }
    }
    const wos = out.slice(-5).reverse()
    const vs = data.vehicles
      .filter((v) => norm(v.plate).includes(n) || norm(`${v.brand}${v.model}`).includes(n) || norm(v.vin).includes(n))
      .slice(0, 5)
      .map((v) => ({ type: 'v', id: v.id, icon: Car, title: v.plate, sub: `${v.brand} ${v.model} · ${maps.customer[v.customerId]?.name || ''}`, to: `/panel/araclar?ac=${v.id}` }))
    const cs = data.customers
      .filter((c) => norm(c.name).includes(n) || norm(c.phone).includes(n) || norm(c.email).includes(n))
      .slice(0, 5)
      .map((c) => ({ type: 'c', id: c.id, icon: User, title: c.name, sub: c.phone, to: `/panel/musteriler?ac=${c.id}` }))
    return [...cs, ...vs, ...wos]
  }, [q, data, maps])

  useEffect(() => { setActive(0) }, [q])

  const go = (r) => {
    nav(r.to)
    setQ('')
    setOpen(false)
    inputRef.current?.blur()
  }
  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
    if (e.key === 'Enter' && results[active]) go(results[active])
    if (e.key === 'Escape') { setOpen(false); inputRef.current?.blur() }
  }

  return (
    <div className="relative w-full max-w-md">
      <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
      <input
        ref={inputRef}
        className="input !rounded-full !py-1.5 !pl-9 !pr-14"
        placeholder="Müşteri, plaka, iş emri ara…"
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true) }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKeyDown}
        aria-label="Genel arama"
      />
      <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-zinc-700 px-1.5 text-[10px] text-zinc-500 sm:block">Ctrl K</kbd>
      {open && q.trim().length >= 2 && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-zinc-700 bg-zinc-900 shadow-2xl">
          {results.length === 0 && <div className="px-4 py-3 text-sm text-zinc-500">Sonuç bulunamadı.</div>}
          {results.map((r, i) => (
            <button
              key={r.type + r.id}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => go(r)}
              onMouseEnter={() => setActive(i)}
              className={`flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left ${i === active ? 'bg-zinc-800' : ''}`}
            >
              <r.icon size={16} className="shrink-0 text-red-400" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{r.title}</span>
                <span className="block truncate text-xs text-zinc-500">{r.sub}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
