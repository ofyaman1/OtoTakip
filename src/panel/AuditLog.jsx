import { useCallback, useEffect, useState } from 'react'
import { Search, X } from 'lucide-react'
import { useStore } from '../store'
import { api } from '../api'
import { Empty, Field, PageHeader } from '../components/ui'
import AuditEntry, { ACTIONS, ENTITY_LABELS, fmtDay } from '../components/AuditEntry'

const EMPTY_FILTERS = { userId: '', entity: '', action: '', from: '', to: '', q: '' }

// Yerel tarih (YYYY-MM-DD) -> o günün başlangıcı (ISO, UTC)
const dayStartIso = (d, plusDays = 0) => {
  const x = new Date(d + 'T00:00:00')
  x.setDate(x.getDate() + plusDays)
  return x.toISOString()
}

export default function AuditLog() {
  const { data } = useStore()
  const [f, setF] = useState(EMPTY_FILTERS)
  const [q, setQ] = useState('') // arama kutusu (gecikmeli uygulanır)
  const [items, setItems] = useState([])
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Aramayı yazmayı bitirince uygula
  useEffect(() => {
    const t = setTimeout(() => setF((p) => ({ ...p, q })), 350)
    return () => clearTimeout(t)
  }, [q])

  const load = useCallback(async (before) => {
    setLoading(true)
    setError('')
    const p = new URLSearchParams({ limit: '50' })
    if (f.userId) p.set('userId', f.userId)
    if (f.entity) p.set('entity', f.entity)
    if (f.action) p.set('action', f.action)
    if (f.from) p.set('from', dayStartIso(f.from))
    if (f.to) p.set('to', dayStartIso(f.to, 1))
    if (f.q.trim()) p.set('q', f.q.trim())
    if (before) p.set('before', before)
    try {
      const r = await api('/audit?' + p)
      setItems((prev) => (before ? [...prev, ...r.items] : r.items))
      setHasMore(r.hasMore)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [f])

  useEffect(() => { load() }, [load])

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const active = Object.entries(f).some(([k, v]) => k !== 'q' && v) || q

  // Günlere göre grupla
  const groups = []
  for (const e of items) {
    const day = fmtDay(e.at)
    if (groups.at(-1)?.day !== day) groups.push({ day, items: [] })
    groups.at(-1).items.push(e)
  }

  return (
    <>
      <PageHeader title="İşlem Geçmişi" desc="Serviste kim, ne zaman, neyi değiştirdi. Kayıtlar değiştirilemez ve silinemez." />

      <div className="card mb-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
        <Field label="Personel">
          <select className="input" value={f.userId} onChange={set('userId')}>
            <option value="">Tümü</option>
            {data.staff.map((s) => <option key={s.id} value={s.id}>{s.name}{s.active ? '' : ' (pasif)'}</option>)}
          </select>
        </Field>
        <Field label="Kayıt türü">
          <select className="input" value={f.entity} onChange={set('entity')}>
            <option value="">Tümü</option>
            {Object.entries(ENTITY_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </Field>
        <Field label="İşlem">
          <select className="input" value={f.action} onChange={set('action')}>
            <option value="">Tümü</option>
            {Object.entries(ACTIONS).map(([k, a]) => <option key={k} value={k}>{a.label}</option>)}
          </select>
        </Field>
        <Field label="Başlangıç"><input type="date" className="input" value={f.from} onChange={set('from')} /></Field>
        <Field label="Bitiş"><input type="date" className="input" value={f.to} onChange={set('to')} /></Field>
        <Field label="Ara">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input className="input !pl-8" placeholder="Plaka, isim, #no…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </Field>
        {active && (
          <button className="btn btn-ghost btn-sm justify-self-start sm:col-span-2 lg:col-span-6" onClick={() => { setF(EMPTY_FILTERS); setQ('') }}>
            <X size={14} /> Filtreleri temizle
          </button>
        )}
      </div>

      {error && <div className="mb-4 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>}

      {!loading && items.length === 0 && !error && <Empty>{active ? 'Filtrelere uyan kayıt yok.' : 'Henüz kayıt yok.'}</Empty>}

      <div className="space-y-6">
        {groups.map((g) => (
          <section key={g.day} className="card">
            <div className="border-b border-zinc-800 px-5 py-3 text-sm font-bold text-zinc-300">{g.day}</div>
            <div className="divide-y divide-zinc-800/70 px-5">
              {g.items.map((e) => <AuditEntry key={e.id} e={e} />)}
            </div>
          </section>
        ))}
      </div>

      <div className="mt-6 text-center">
        {loading && <span className="text-sm text-zinc-500">Yükleniyor…</span>}
        {!loading && hasMore && <button className="btn btn-ghost" onClick={() => load(items.at(-1).id)}>Daha eski kayıtları yükle</button>}
      </div>
    </>
  )
}
