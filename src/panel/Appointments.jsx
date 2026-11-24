import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, ClipboardList, MessageCircle, Plus, Trash2, TriangleAlert } from 'lucide-react'
import { appointmentMessage, sendWhatsApp } from '../messages'
import { useStore } from '../store'
import { APPT_STATUS, dateStr, fmtDate, today } from '../utils'
import { Badge, Empty, Field, Modal, PageHeader } from '../components/ui'
import VehiclePicker from '../components/VehiclePicker'
import { useWorkOrderActions } from './woActions'

const blank = (date) => ({ date, time: '09:00', customerId: '', vehicleId: '', note: '' })

export default function Appointments() {
  const { data, maps, add, update, remove, can } = useStore()
  const canWrite = can('randevu.yaz')
  const { create } = useWorkOrderActions()
  const nav = useNavigate()
  const [sel, setSel] = useState(today())
  const [weekStart, setWeekStart] = useState(today())
  const [form, setForm] = useState(null)

  const days = Array.from({ length: 7 }, (_, i) => dateStr(i, new Date(weekStart + 'T00:00:00')))
  const list = data.appointments.filter((a) => a.date === sel).sort((a, b) => a.time.localeCompare(b.time))
  const conflict = form && data.appointments.some((a) => a.date === form.date && a.time === form.time && a.status !== 'iptal')

  const save = async (e) => {
    e.preventDefault()
    if (!(await add('appointments', { ...form, status: 'bekliyor' }))) return
    setSel(form.date)
    setForm(null)
  }

  const toWorkOrder = async (a) => {
    const id = await create({ customerId: a.customerId, vehicleId: a.vehicleId, complaint: a.note || 'Randevu', km: maps.vehicle[a.vehicleId]?.km })
    if (!id) return
    await update('appointments', a.id, { status: 'geldi' })
    nav(`/panel/is-emirleri?ac=${id}`)
  }

  const shiftWeek = (n) => setWeekStart(dateStr(n, new Date(weekStart + 'T00:00:00')))

  return (
    <>
      <PageHeader title="Randevular" desc="Günlük randevu planı ve araç kabul">
        {canWrite && <button className="btn btn-primary" onClick={() => setForm(blank(sel))}><Plus size={16} /> Yeni Randevu</button>}
      </PageHeader>

      <div className="card mb-6 flex items-center gap-2 p-3">
        <button className="btn btn-ghost btn-sm" onClick={() => shiftWeek(-7)} aria-label="Önceki hafta"><ChevronLeft size={16} /></button>
        <div className="grid flex-1 grid-cols-7 gap-2">
          {days.map((d) => {
            const n = data.appointments.filter((a) => a.date === d && a.status !== 'iptal').length
            const active = d === sel
            return (
              <button
                key={d}
                onClick={() => setSel(d)}
                className={`cursor-pointer rounded-xl px-1 py-2 text-center transition ${active ? 'bg-red-600 text-white' : 'hover:bg-zinc-800'} ${d === today() && !active ? 'ring-1 ring-red-500/60' : ''}`}
              >
                <div className={`text-[11px] uppercase ${active ? 'text-red-100' : 'text-zinc-500'}`}>{fmtDate(d, { weekday: 'short' })}</div>
                <div className="text-lg font-bold">{fmtDate(d, { day: 'numeric' })}</div>
                <div className={`text-[11px] ${active ? 'text-red-100' : n ? 'text-red-400' : 'text-zinc-600'}`}>{n ? `${n} randevu` : '—'}</div>
              </button>
            )
          })}
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => shiftWeek(7)} aria-label="Sonraki hafta"><ChevronRight size={16} /></button>
      </div>

      <section className="card">
        <div className="border-b border-zinc-800 px-5 py-4 font-bold">{fmtDate(sel, { weekday: 'long', day: 'numeric', month: 'long' })}</div>
        <div className="divide-y divide-zinc-800">
          {list.length === 0 && <div className="p-5"><Empty>Bu gün için randevu yok.</Empty></div>}
          {list.map((a) => {
            const v = maps.vehicle[a.vehicleId]
            const c = maps.customer[a.customerId]
            return (
              <div key={a.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                <span className="w-14 font-mono text-lg font-bold text-red-400">{a.time}</span>
                <div className="min-w-40 flex-1">
                  <div className="font-semibold">{c?.name}</div>
                  <div className="text-xs text-zinc-500">{c?.phone} · {a.note || 'Not yok'}</div>
                </div>
                <div className="text-sm text-zinc-400"><span className="plate mr-2">{v?.plate}</span>{v?.brand} {v?.model}</div>
                {canWrite && (
                  <select className="input !w-36 !py-1.5" value={a.status} onChange={(e) => update('appointments', a.id, { status: e.target.value })}>
                    {Object.entries(APPT_STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
                  </select>
                )}
                <Badge map={APPT_STATUS} value={a.status} />
                <button
                  className="rounded-md p-2 text-zinc-500 hover:bg-zinc-800 hover:text-emerald-400 disabled:opacity-30" disabled={!c?.phone}
                  title="Randevu bilgisini WhatsApp ile gönder"
                  onClick={() => sendWhatsApp({ phone: c.phone, text: appointmentMessage({ appt: a, customer: c, vehicle: v, shop: data.shop, config: data.config }), customerId: c.id, kind: 'randevu' })}
                  aria-label="WhatsApp"
                ><MessageCircle size={16} /></button>
                {can('isemri.ac') && <button className="btn btn-ghost btn-sm" onClick={() => toWorkOrder(a)}><ClipboardList size={14} /> İş Emri Aç</button>}
                {canWrite && <button className="rounded-md p-2 text-zinc-500 hover:bg-zinc-800 hover:text-red-400" onClick={() => confirm('Randevu silinsin mi?') && remove('appointments', a.id)} aria-label="Sil"><Trash2 size={16} /></button>}
              </div>
            )
          })}
        </div>
      </section>

      <Modal open={!!form} onClose={() => setForm(null)} title="Yeni Randevu">
        {form && (
          <form onSubmit={save} className="space-y-4">
            <VehiclePicker customerId={form.customerId} vehicleId={form.vehicleId} onChange={(p) => setForm({ ...form, ...p })} />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Tarih"><input type="date" className="input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required /></Field>
              <Field label="Saat"><input type="time" className="input" step="900" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} required /></Field>
            </div>
            {conflict && (
              <div className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-300">
                <TriangleAlert size={16} /> Bu saatte başka bir randevu var.
              </div>
            )}
            <Field label="Not / Yapılacak işlem"><input className="input" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="ör. Periyodik bakım" /></Field>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn btn-ghost" onClick={() => setForm(null)}>Vazgeç</button>
              <button className="btn btn-primary" disabled={!form.vehicleId}>Kaydet</button>
            </div>
          </form>
        )}
      </Modal>
    </>
  )
}
