import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Car, Download, Phone, Plus, Search, ShieldOff, Smartphone, Trash2, UserPlus } from 'lucide-react'
import { useStore } from '../store'
import { api } from '../api'
import { fmtDate, fmtTL, normalizePlate, woTotals } from '../utils'
import { Badge, Empty, Field, Modal, PageHeader } from '../components/ui'
import PortalShare from '../components/PortalShare'
import VehicleFields, { blankVehicle } from '../components/VehicleFields'
import Pager, { usePaged } from '../components/Pager'
import MobileCards from '../components/MobileCards'

const blankCustomer = { name: '', phone: '', email: '', address: '', taxNo: '', note: '' }

function CustomerFields({ c, set }) {
  const on = (k) => (e) => set({ ...c, [k]: e.target.value })
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Ad Soyad / Firma"><input className="input" value={c.name} onChange={on('name')} required maxLength={200} /></Field>
      <Field label="Telefon"><input className="input" value={c.phone} onChange={on('phone')} placeholder="05xx xxx xx xx" required maxLength={30} /></Field>
      <Field label="E-posta"><input type="email" className="input" value={c.email || ''} onChange={on('email')} maxLength={200} /></Field>
      <Field label="Vergi / TC kimlik no"><input className="input font-mono" inputMode="numeric" value={c.taxNo || ''} onChange={on('taxNo')} pattern="\d{10,11}" title="10 veya 11 haneli" maxLength={11} /></Field>
      <Field label="Adres" className="sm:col-span-2"><input className="input" value={c.address || ''} onChange={on('address')} maxLength={300} /></Field>
      <Field label="Not" className="sm:col-span-2"><textarea className="input min-h-16" value={c.note || ''} onChange={on('note')} maxLength={1000} placeholder="Müşteriyle ilgili iç not (müşteriye gösterilmez)" /></Field>
    </div>
  )
}

// KVKK: müşterinin verilerini dışa aktarma (erişim hakkı) ve anonimleştirme (silme talebi)
function KvkkActions({ customer, onDone }) {
  const { can, setData } = useStore()
  const exportData = async () => {
    try {
      const r = await api(`/customers/${customer.id}/export`)
      const blob = new Blob([JSON.stringify(r, null, 2)], { type: 'application/json' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `musteri-verisi-${customer.name.replace(/[^\p{L}\d]+/gu, '-')}.json`
      a.click()
      URL.revokeObjectURL(a.href)
    } catch (e) { alert(e.message) }
  }
  const anonymize = async () => {
    if (!confirm(`${customer.name} adlı müşterinin kişisel verileri (ad, telefon, e-posta, adres, vergi no, not, plakalar, şasi/motor no) kalıcı olarak silinip anonimleştirilecek. İş emirleri ve tutarlar muhasebe için korunur. Bu işlem geri alınamaz. Devam edilsin mi?`)) return
    try {
      const r = await api(`/customers/${customer.id}/anonymize`, { method: 'POST' })
      setData(r.data)
      onDone()
    } catch (e) { alert(e.message) }
  }
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className="btn btn-ghost btn-sm" onClick={exportData}><Download size={14} /> Verilerini indir (KVKK)</button>
      {can('yonetim') && <button type="button" className="btn btn-sm text-zinc-500 hover:text-red-400" onClick={anonymize}><ShieldOff size={14} /> Anonimleştir</button>}
    </div>
  )
}

function CustomerModal({ id, onClose }) {
  const { data, maps, add, update, remove, can } = useStore()
  const existing = id ? data.customers.find((c) => c.id === id) : null
  const canWrite = can('musteri.yaz')
  const [form, setForm] = useState(() => (existing ? { ...blankCustomer, ...existing } : { ...blankCustomer, vehicle: { ...blankVehicle } }))
  const [newVeh, setNewVeh] = useState(null)
  const [portal, setPortal] = useState(false)
  if (id && !existing) return null

  const vehicles = id ? data.vehicles.filter((v) => v.customerId === id) : []
  const wos = id ? data.workOrders.filter((w) => w.customerId === id).sort((a, b) => b.no - a.no) : []
  const plateTaken = (p) => data.vehicles.some((v) => v.plate.replace(/\s/g, '') === normalizePlate(p).replace(/\s/g, ''))

  const save = async (e) => {
    e.preventDefault()
    const { name, phone, email, address, taxNo, note, vehicle } = form
    const body = { name, phone, email, address, taxNo, note }
    if (!id) {
      if (vehicle.plate && plateTaken(vehicle.plate)) return alert('Bu plaka zaten kayıtlı.')
      if (await add('customers', { ...body, openingDebt: form.openingDebt || 0, vehicle: vehicle.plate ? vehicle : undefined })) onClose()
    } else if (await update('customers', id, body)) onClose()
  }
  const addVehicle = async (e) => {
    e.preventDefault()
    if (plateTaken(newVeh.plate)) return alert('Bu plaka zaten kayıtlı.')
    if (await add('vehicles', { ...newVeh, customerId: id })) setNewVeh(null)
  }
  const del = async () => {
    if (wos.length) return alert('İş emri kaydı olan müşteri silinemez. Kişisel verilerini silmek için “Anonimleştir”i kullanın.')
    if (confirm(`${existing.name}, araçları ve randevuları silinsin mi?`) && (await remove('customers', id))) onClose()
  }

  return (
    <Modal open onClose={onClose} title={id ? existing.name : 'Yeni müşteri'} wide>
      <form onSubmit={save}>
        <fieldset disabled={!canWrite}>
          <CustomerFields c={form} set={setForm} />
          {!id && can('cari') && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label="Önceki borcu (₺)">
                <input type="number" min="0" step="0.01" className="input" value={form.openingDebt || ''} onChange={(e) => setForm({ ...form, openingDebt: e.target.value })} placeholder="0" />
                <span className="mt-1 block text-xs text-zinc-500">Cari hesabı otomatik açılır. Eski veresiye borcu varsa yazın; yoksa boş bırakın.</span>
              </Field>
            </div>
          )}
          {id && can('cari') && (() => {
            const bal = data.cariMoves.filter((m) => m.partyType === 'customer' && m.partyId === id).reduce((a, m) => a + (m.direction === 'debit' ? m.amount : -m.amount), 0)
            return (
              <Link to={`/panel/cari?ac=${id}`} className="mt-3 flex items-center justify-between rounded-xl border border-zinc-800 px-4 py-2.5 text-sm hover:border-zinc-600">
                <span className="text-zinc-400">Cari hesap bakiyesi</span>
                <span className={`font-bold ${bal > 0.005 ? 'text-amber-300' : 'text-zinc-300'}`}>{Math.abs(bal) < 0.005 ? 'Borcu yok' : bal > 0 ? `${fmtTL(bal)} borçlu` : `${fmtTL(-bal)} alacaklı`} →</span>
              </Link>
            )
          })()}
          {!id && (
            <div className="mt-5 border-t border-zinc-800 pt-4">
              <div className="mb-3 text-sm font-semibold text-zinc-300">İlk araç <span className="font-normal text-zinc-500">(isteğe bağlı)</span></div>
              <VehicleFields v={form.vehicle} set={(vehicle, extra) => setForm((f) => ({ ...f, vehicle, name: f.name || extra?.ownerName || '' }))} requirePlate={false} />
            </div>
          )}
        </fieldset>
        {canWrite && (
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Vazgeç</button>
            <button className="btn btn-primary">{id ? 'Kaydet' : 'Müşteri ekle'}</button>
          </div>
        )}
      </form>

      {id && (
        <>
          <div className="mt-6 flex items-center justify-between border-t border-zinc-800 pt-4">
            <div className="font-semibold">Araçlar</div>
            {canWrite && !newVeh && <button className="btn btn-ghost btn-sm" onClick={() => setNewVeh({ ...blankVehicle })}><Plus size={14} /> Araç ekle</button>}
          </div>
          <div className="mt-2 space-y-2">
            {vehicles.length === 0 && !newVeh && <div className="text-sm text-zinc-500">Kayıtlı araç yok.</div>}
            {vehicles.map((v) => (
              <Link key={v.id} to={`/panel/araclar?ac=${v.id}`} className="flex items-center gap-3 rounded-lg border border-zinc-800 px-3 py-2 text-sm hover:border-red-500/50">
                <Car size={15} className="text-zinc-500" />
                <span className="plate">{v.plate}</span>
                <span className="truncate text-zinc-300">{v.brand} {v.model}{v.year ? ` (${v.year})` : ''}</span>
                <span className="ml-auto text-xs text-zinc-500">{v.km ? `${Number(v.km).toLocaleString('tr-TR')} km` : ''}</span>
              </Link>
            ))}
            {newVeh && (
              <form onSubmit={addVehicle} className="rounded-xl border border-dashed border-zinc-700 p-4">
                <VehicleFields v={newVeh} set={setNewVeh} />
                <div className="mt-3 flex justify-end gap-2">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setNewVeh(null)}>Vazgeç</button>
                  <button className="btn btn-primary btn-sm">Aracı ekle</button>
                </div>
              </form>
            )}
          </div>

          <div className="mt-6 border-t border-zinc-800 pt-4 font-semibold">Servis geçmişi</div>
          <div className="mt-2 max-h-56 space-y-1 overflow-y-auto">
            {wos.length === 0 && <div className="text-sm text-zinc-500">Henüz iş emri yok.</div>}
            {wos.map((w) => (
              <Link key={w.id} to={`/panel/is-emirleri?ac=${w.id}`} className="flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-zinc-800/50">
                <span className="font-mono text-xs text-zinc-500">#{w.no}</span>
                <span className="text-xs text-zinc-500">{fmtDate(w.createdAt, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                <span className="plate">{maps.vehicle[w.vehicleId]?.plate}</span>
                <span className="min-w-0 flex-1 truncate text-zinc-300">{w.complaint}</span>
                <Badge map={maps.status} value={w.status} />
                <span className="w-20 text-right text-xs">{fmtTL(woTotals(w).total)}</span>
              </Link>
            ))}
          </div>

          {canWrite && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 pt-4">
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPortal(true)}><Smartphone size={14} /> {existing.portalToken || existing.portalLogin ? 'Müşteri portalı' : 'Portal oluştur'}</button>
                <KvkkActions customer={existing} onDone={onClose} />
              </div>
              <button type="button" className="btn btn-sm text-zinc-500 hover:text-red-400" onClick={del}><Trash2 size={14} /> Sil</button>
            </div>
          )}
          {portal && <PortalShare customer={existing} onClose={() => setPortal(false)} />}
        </>
      )}
    </Modal>
  )
}

export default function Customers() {
  const { data, can } = useStore()
  const [params, setParams] = useSearchParams()
  const open = params.get('ac') // müşteri id veya "yeni"
  const setOpen = (v) => setParams(v ? { ac: v } : {})
  const [q, setQ] = useState('')

  const vehiclesOf = {}
  for (const v of data.vehicles) (vehiclesOf[v.customerId] ||= []).push(v)
  const woCount = {}
  for (const w of data.workOrders) woCount[w.customerId] = (woCount[w.customerId] || 0) + 1

  const query = q.trim().toLocaleLowerCase('tr')
  const list = data.customers
    .filter((c) => {
      if (!query) return true
      const hay = `${c.name} ${c.phone} ${c.email || ''} ${(vehiclesOf[c.id] || []).map((v) => v.plate).join(' ')}`.toLocaleLowerCase('tr')
      return hay.includes(query) || hay.replace(/\s/g, '').includes(query.replace(/\s/g, ''))
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'tr'))
  const paged = usePaged(list)

  useEffect(() => { if (open && open !== 'yeni' && !data.customers.some((c) => c.id === open)) setOpen(null) }, [open, data.customers]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <PageHeader title="Müşteriler" desc={`${data.customers.length} müşteri · ${data.vehicles.length} araç`}>
        {can('musteri.yaz') && <button className="btn btn-primary" onClick={() => setOpen('yeni')}><UserPlus size={16} /> Yeni Müşteri</button>}
      </PageHeader>
      <div className="relative mb-4 sm:w-96">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
        <input className="input !pl-9" placeholder="İsim, telefon, e-posta veya plaka…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="card overflow-x-auto">
        {list.length === 0 ? (
          <div className="p-5"><Empty>{query ? 'Eşleşen müşteri yok.' : 'Henüz müşteri yok.'}</Empty></div>
        ) : (
          <>
            <MobileCards
              items={paged.rows}
              onOpen={(c) => setOpen(c.id)}
              render={(c) => ({
                title: c.name,
                sub: c.phone,
                right: <span className="text-xs text-zinc-500">{woCount[c.id] || 0} iş emri</span>,
                meta: (vehiclesOf[c.id] || []).length || c.portalToken ? <>
                  {(vehiclesOf[c.id] || []).map((v) => <span key={v.id} className="plate">{v.plate}</span>)}
                  {c.portalToken && <span className="font-semibold text-emerald-400">Portal açık</span>}
                </> : null,
                // Arama butonu kartın dışında: karta dokunmak detayı, butona dokunmak aramayı açar
                actions: c.phone?.replace(/\D/g, '').length >= 7 && (
                  <a href={`tel:${c.phone.replace(/\s/g, '')}`} className="btn btn-ghost btn-sm"><Phone size={13} /> Ara</a>
                ),
              })}
            />
            <table className="hidden w-full sm:table">
              <thead className="border-b border-zinc-800"><tr><th className="th">Ad Soyad / Firma</th><th className="th">Telefon</th><th className="th">Araçlar</th><th className="th text-right">İş emri</th><th className="th">Portal</th></tr></thead>
              <tbody className="divide-y divide-zinc-800">
                {paged.rows.map((c) => (
                  <tr key={c.id} className="cursor-pointer hover:bg-zinc-800/40" onClick={() => setOpen(c.id)}>
                    <td className="td font-medium">{c.name}{c.email && <div className="text-xs text-zinc-500">{c.email}</div>}</td>
                    <td className="td"><a href={`tel:${c.phone.replace(/\s/g, '')}`} onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1 text-zinc-300 hover:text-red-400"><Phone size={13} /> {c.phone}</a></td>
                    <td className="td"><div className="flex flex-wrap gap-1">{(vehiclesOf[c.id] || []).map((v) => <span key={v.id} className="plate">{v.plate}</span>)}</div></td>
                    <td className="td text-right text-zinc-400">{woCount[c.id] || 0}</td>
                    <td className="td">{c.portalToken ? <span className="text-xs font-semibold text-emerald-400">Açık</span> : <span className="text-xs text-zinc-600">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pager {...paged} unit="müşteri" />
          </>
        )}
      </div>
      {open && <CustomerModal key={open} id={open === 'yeni' ? null : open} onClose={() => setOpen(null)} />}
    </>
  )
}
