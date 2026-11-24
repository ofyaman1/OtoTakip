import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Search } from 'lucide-react'
import { useStore } from '../store'
import { fmtDate, fmtTL, woTotals } from '../utils'
import { isClosed } from '../config'
import { Badge, Empty, Field, Modal, PageHeader } from '../components/ui'
import MobileCards from '../components/MobileCards'
import VehiclePicker from '../components/VehiclePicker'
import StaffSelect from '../components/StaffSelect'
import WorkOrderDetail from './WorkOrderDetail'
import { useWorkOrderActions } from './woActions'

export default function WorkOrders() {
  const { data, maps, user, can } = useStore()
  const { create } = useWorkOrderActions()
  const [params, setParams] = useSearchParams()
  const openId = params.get('ac')
  const [filter, setFilter] = useState('acik')
  const [q, setQ] = useState('')
  const [form, setForm] = useState(null)
  // Ustalar varsayılan olarak yalnızca kendi işlerini görür
  const [onlyMine, setOnlyMine] = useState(user.role === 'usta')

  const setOpen = (id) => setParams(id ? { ac: id } : {})

  const query = q.trim().toLocaleLowerCase('tr')
  const list = data.workOrders
    .filter((w) => !onlyMine || w.assignedTo === user.id)
    .filter((w) => (filter === 'tum' ? true : filter === 'acik' ? !isClosed(maps.status, w.status) : w.status === filter))
    .filter((w) => {
      if (!query) return true
      const hay = `${w.no} ${maps.vehicle[w.vehicleId]?.plate} ${maps.customer[w.customerId]?.name} ${w.complaint}`.toLocaleLowerCase('tr')
      return hay.includes(query) || hay.replace(/\s/g, '').includes(query.replace(/\s/g, ''))
    })
    .sort((a, b) => b.no - a.no)

  const save = async (e) => {
    e.preventDefault()
    const id = await create(form)
    if (!id) return
    setForm(null)
    setOpen(id)
  }

  const tabs = [['acik', 'Açık'], ...Object.entries(maps.status).map(([k, s]) => [k, s.label]), ['tum', 'Tümü']]

  return (
    <>
      <PageHeader title="İş Emirleri" desc="Araç kabulünden teslimata tüm servis kayıtları">
        {can('isemri.ac') && (
          <button className="btn btn-primary" onClick={() => setForm({ customerId: '', vehicleId: '', complaint: '', km: '', assignedTo: null })}><Plus size={16} /> Yeni İş Emri</button>
        )}
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1 rounded-xl bg-zinc-900 p-1">
          {tabs.map(([k, l]) => (
            <button key={k} onClick={() => setFilter(k)} className={`cursor-pointer rounded-lg px-3 py-1.5 text-sm font-medium ${filter === k ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'}`}>{l}</button>
          ))}
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-400">
          <input type="checkbox" className="accent-red-600" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} /> Bana atananlar
        </label>
        <div className="relative ml-auto w-full sm:w-72">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input className="input !pl-9" placeholder="Plaka, müşteri, iş emri no…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      <div className="card overflow-x-auto">
        {list.length === 0 ? (
          <div className="p-5"><Empty>Kayıt bulunamadı.</Empty></div>
        ) : (
          <>
          <MobileCards
            items={list}
            onOpen={(w) => setOpen(w.id)}
            render={(w) => ({
              title: <>#{w.no} · <span className="plate">{maps.vehicle[w.vehicleId]?.plate}</span></>,
              sub: `${maps.customer[w.customerId]?.name || ''} · ${w.complaint}`,
              right: <><div className="font-bold">{fmtTL(woTotals(w).total)}</div>{w.paid && <div className={`text-[11px] ${w.onAccount ? 'text-amber-300' : 'text-emerald-400'}`}>{w.onAccount ? 'Cariye işlendi' : 'Ödendi'}</div>}</>,
              meta: <><Badge map={maps.status} value={w.status} /><span>{fmtDate(w.createdAt)}</span>{w.assignedTo && <span>{maps.staff[w.assignedTo]?.name}</span>}</>,
            })}
          />
          <table className="hidden w-full sm:table">
            <thead className="border-b border-zinc-800"><tr><th className="th">No</th><th className="th">Tarih</th><th className="th">Plaka</th><th className="th">Müşteri</th><th className="th">Şikâyet</th><th className="th">Usta</th><th className="th">Durum</th><th className="th text-right">Tutar</th></tr></thead>
            <tbody className="divide-y divide-zinc-800">
              {list.map((w) => (
                <tr key={w.id} className="cursor-pointer hover:bg-zinc-800/40" onClick={() => setOpen(w.id)}>
                  <td className="td font-mono text-zinc-400">#{w.no}</td>
                  <td className="td text-zinc-400">{fmtDate(w.createdAt)}</td>
                  <td className="td"><span className="plate">{maps.vehicle[w.vehicleId]?.plate}</span></td>
                  <td className="td font-medium">{maps.customer[w.customerId]?.name}</td>
                  <td className="td max-w-64 truncate text-zinc-400">{w.complaint}</td>
                  <td className="td text-zinc-300">{w.assignedTo ? maps.staff[w.assignedTo]?.name : <span className="text-zinc-600">—</span>}</td>
                  <td className="td"><Badge map={maps.status} value={w.status} /></td>
                  <td className="td text-right font-semibold">
                    {fmtTL(woTotals(w).total)}
                    {w.paid && <div className={`text-[11px] font-medium ${w.onAccount ? 'text-amber-300' : 'text-emerald-400'}`}>{w.onAccount ? 'Cariye işlendi' : 'Ödendi'}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </>
        )}
      </div>

      {openId && <WorkOrderDetail woId={openId} onClose={() => setOpen(null)} />}

      <Modal open={!!form} onClose={() => setForm(null)} title="Yeni İş Emri">
        {form && (
          <form onSubmit={save} className="space-y-4">
            <VehiclePicker customerId={form.customerId} vehicleId={form.vehicleId} onChange={(p) => setForm({ ...form, ...p, km: maps.vehicle[p.vehicleId]?.km ?? form.km })} />
            <Field label="Müşteri şikâyeti / yapılacak iş"><textarea className="input min-h-20" value={form.complaint} onChange={(e) => setForm({ ...form, complaint: e.target.value })} required /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Güncel KM"><input type="number" min="0" className="input" value={form.km} onChange={(e) => setForm({ ...form, km: e.target.value })} /></Field>
              <Field label="Sorumlu usta"><StaffSelect value={form.assignedTo} onChange={(assignedTo) => setForm({ ...form, assignedTo })} /></Field>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn btn-ghost" onClick={() => setForm(null)}>Vazgeç</button>
              <button className="btn btn-primary" disabled={!form.vehicleId}>Oluştur</button>
            </div>
          </form>
        )}
      </Modal>
    </>
  )
}
