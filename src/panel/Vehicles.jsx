import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Plus, Search, Trash2 } from 'lucide-react'
import { useStore } from '../store'
import { fmtDate, fmtTL, normalizePlate, woTotals } from '../utils'
import { Badge, Empty, Field, Modal, PageHeader } from '../components/ui'
import VehicleFields, { blankVehicle, pickVehicle } from '../components/VehicleFields'
import Pager, { usePaged } from '../components/Pager'
import MobileCards from '../components/MobileCards'
import { computeReminders } from '../reminders'

function VehicleModal({ id, onClose }) {
  const { data, maps, add, update, remove, can } = useStore()
  const existing = id ? data.vehicles.find((v) => v.id === id) : null
  const canWrite = can('musteri.yaz')
  const [form, setForm] = useState(() => (existing ? { ...blankVehicle, ...existing } : { ...blankVehicle, customerId: '' }))
  if (id && !existing) return null

  const wos = id ? data.workOrders.filter((w) => w.vehicleId === id).sort((a, b) => b.no - a.no) : []
  const reminders = id ? computeReminders(data, maps.status, { includeAll: true }).filter((r) => r.vehicle.id === id) : []
  // Ruhsattaki sahip adı kayıtlı tek bir müşteriyle birebir eşleşirse otomatik seçilir
  const ownerMatch = (name) => {
    const n = (s) => String(s || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim()
    if (!n(name)) return ''
    const hits = data.customers.filter((c) => n(c.name) === n(name))
    return hits.length === 1 ? hits[0].id : ''
  }
  const plateTaken = (p) => data.vehicles.some((v) => v.id !== id && v.plate.replace(/\s/g, '') === normalizePlate(p).replace(/\s/g, ''))

  const save = async (e) => {
    e.preventDefault()
    if (plateTaken(form.plate)) return alert('Bu plaka zaten kayıtlı.')
    const body = { customerId: form.customerId, ...pickVehicle(form) }
    if (await (id ? update('vehicles', id, body) : add('vehicles', body))) onClose()
  }
  const del = async () => {
    if (wos.length) return alert('İş emri kaydı olan araç silinemez.')
    if (confirm(`${existing.plate} silinsin mi?`) && (await remove('vehicles', id))) onClose()
  }

  return (
    <Modal open onClose={onClose} title={id ? `${existing.plate} · ${existing.brand} ${existing.model}` : 'Yeni araç'} wide>
      <form onSubmit={save}>
        <fieldset disabled={!canWrite} className="space-y-4">
          <Field label="Sahibi (müşteri)">
            <select className="input" value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })} required>
              <option value="">Müşteri seçin…</option>
              {[...data.customers].sort((a, b) => a.name.localeCompare(b.name, 'tr')).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <VehicleFields v={form} set={(veh, extra) => setForm({ ...veh, customerId: veh.customerId || ownerMatch(extra?.ownerName) || '' })} />
        </fieldset>
        {canWrite && (
          <div className="mt-4 flex items-center justify-between gap-2">
            {id ? <button type="button" className="btn btn-sm text-zinc-500 hover:text-red-400" onClick={del}><Trash2 size={14} /> Sil</button> : <span />}
            <div className="flex gap-2">
              <button type="button" className="btn btn-ghost" onClick={onClose}>Vazgeç</button>
              <button className="btn btn-primary">{id ? 'Kaydet' : 'Araç ekle'}</button>
            </div>
          </div>
        )}
      </form>

      {id && (
        <>
          {reminders.length > 0 && (
            <>
              <div className="mt-6 border-t border-zinc-800 pt-4 font-semibold">Periyodik hizmetler</div>
              <div className="mt-2 space-y-1">
                {reminders.map((r) => (
                  <div key={r.key} className="flex items-center justify-between rounded-lg bg-zinc-950/50 px-3 py-2 text-sm">
                    <span>{r.service.name}</span>
                    <span className={r.daysLeft < 0 ? 'text-red-400' : r.daysLeft <= r.service.remindDays ? 'text-amber-400' : 'text-zinc-400'}>
                      {fmtDate(r.dueDate, { day: 'numeric', month: 'short', year: 'numeric' })} · {r.daysLeft >= 0 ? `${r.daysLeft} gün kaldı` : `${-r.daysLeft} gün geçti`}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
          <div className="mt-6 border-t border-zinc-800 pt-4 font-semibold">Servis geçmişi</div>
          <div className="mt-2 max-h-64 space-y-1 overflow-y-auto">
            {wos.length === 0 && <div className="text-sm text-zinc-500">Henüz iş emri yok.</div>}
            {wos.map((w) => (
              <Link key={w.id} to={`/panel/is-emirleri?ac=${w.id}`} className="block rounded-lg px-2 py-2 hover:bg-zinc-800/50">
                <div className="flex items-center gap-3 text-sm">
                  <span className="font-mono text-xs text-zinc-500">#{w.no}</span>
                  <span className="text-xs text-zinc-500">{fmtDate(w.createdAt, { day: 'numeric', month: 'short', year: 'numeric' })}{w.km ? ` · ${Number(w.km).toLocaleString('tr-TR')} km` : ''}</span>
                  <span className="min-w-0 flex-1 truncate">{w.complaint}</span>
                  <Badge map={maps.status} value={w.status} />
                  <span className="w-20 text-right text-xs">{fmtTL(woTotals(w).total)}</span>
                </div>
                {w.items.length > 0 && <div className="mt-0.5 truncate pl-12 text-xs text-zinc-500">{w.items.map((i) => i.name).join(', ')}</div>}
              </Link>
            ))}
          </div>
        </>
      )}
    </Modal>
  )
}

export default function Vehicles() {
  const { data, maps, can } = useStore()
  const [params, setParams] = useSearchParams()
  const open = params.get('ac')
  const setOpen = (v) => setParams(v ? { ac: v } : {})
  const [q, setQ] = useState('')

  const query = q.trim().toLocaleLowerCase('tr')
  const list = data.vehicles
    .filter((v) => {
      if (!query) return true
      const hay = `${v.plate} ${v.brand} ${v.model} ${v.vin || ''} ${maps.customer[v.customerId]?.name || ''}`.toLocaleLowerCase('tr')
      return hay.includes(query) || hay.replace(/\s/g, '').includes(query.replace(/\s/g, ''))
    })
    .sort((a, b) => a.plate.localeCompare(b.plate, 'tr'))
  const paged = usePaged(list)

  useEffect(() => { if (open && open !== 'yeni' && !data.vehicles.some((v) => v.id === open)) setOpen(null) }, [open, data.vehicles]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <PageHeader title="Araçlar" desc={`${data.vehicles.length} araç`}>
        {can('musteri.yaz') && <button className="btn btn-primary" onClick={() => setOpen('yeni')}><Plus size={16} /> Yeni Araç</button>}
      </PageHeader>
      <div className="relative mb-4 sm:w-96">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
        <input className="input !pl-9" placeholder="Plaka, marka, model, şasi no, müşteri…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="card overflow-x-auto">
        {list.length === 0 ? (
          <div className="p-5"><Empty>{query ? 'Eşleşen araç yok.' : 'Henüz araç yok. Yeni araç ekleyerek başlayın.'}</Empty></div>
        ) : (
          <>
            <MobileCards
              items={paged.rows}
              onOpen={(v) => setOpen(v.id)}
              render={(v) => ({
                title: <><span className="plate mr-2">{v.plate}</span>{v.brand} {v.model}</>,
                sub: maps.customer[v.customerId]?.name,
                right: v.km ? <span className="text-xs text-zinc-400">{Number(v.km).toLocaleString('tr-TR')} km</span> : null,
                meta: v.year || v.fuel || v.color ? [v.year, v.fuel, v.color].filter(Boolean).map((x) => <span key={x}>{x}</span>) : null,
              })}
            />
            <table className="hidden w-full sm:table">
              <thead className="border-b border-zinc-800"><tr><th className="th">Plaka</th><th className="th">Araç</th><th className="th">Müşteri</th><th className="th">Yıl</th><th className="th">Yakıt</th><th className="th text-right">KM</th></tr></thead>
              <tbody className="divide-y divide-zinc-800">
                {paged.rows.map((v) => (
                  <tr key={v.id} className="cursor-pointer hover:bg-zinc-800/40" onClick={() => setOpen(v.id)}>
                    <td className="td"><span className="plate">{v.plate}</span></td>
                    <td className="td">{v.brand} {v.model}{v.color && <div className="text-xs text-zinc-500">{v.color}</div>}</td>
                    <td className="td text-zinc-300">{maps.customer[v.customerId]?.name}</td>
                    <td className="td text-zinc-400">{v.year || '—'}</td>
                    <td className="td text-zinc-400">{v.fuel || '—'}</td>
                    <td className="td text-right text-zinc-400">{v.km ? Number(v.km).toLocaleString('tr-TR') : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pager {...paged} unit="araç" />
          </>
        )}
      </div>
      {open && <VehicleModal key={open} id={open === 'yeni' ? null : open} onClose={() => setOpen(null)} />}
    </>
  )
}
