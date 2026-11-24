import { useState } from 'react'
import { Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { useStore } from '../../store'
import { fmtTL } from '../../utils'
import { Empty, Field, Modal } from '../../components/ui'
import MobileCards from '../../components/MobileCards'
import { SectionTitle, Toggle } from './common'

const blank = { name: '', intervalDays: 365, remindDays: 7, price: '', active: true }

export default function Services() {
  const { data, add, update, remove } = useStore()
  const [q, setQ] = useState('')
  const [form, setForm] = useState(null)

  const list = (data.services || []).filter((s) => !q || s.name.toLocaleLowerCase('tr').includes(q.toLocaleLowerCase('tr')))
  const usage = (id) => data.workOrders.reduce((n, w) => n + w.items.filter((i) => i.serviceId === id).length, 0)

  const save = async (e) => {
    e.preventDefault()
    const { id, ...body } = form
    const r = id ? await update('services', id, body) : await add('services', body)
    if (r) setForm(null)
  }

  return (
    <>
      <SectionTitle title="Hizmet kataloğu" desc="Sık yaptığınız işçilik ve hizmetler. İş emrine işçilik eklerken katalogdan seçilir; aralık girilen hizmetler için bakım zamanı yaklaşan araçlar Mesajlar > Hatırlatmalar'da listelenir.">
        <button className="btn btn-primary" onClick={() => setForm({ ...blank })}><Plus size={16} /> Yeni hizmet</button>
      </SectionTitle>
      <div className="relative mb-4 sm:w-72">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
        <input className="input !pl-9" placeholder="Hizmet adı…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="card overflow-x-auto">
        {list.length === 0 ? (
          <div className="p-5"><Empty>{q ? 'Eşleşen hizmet yok.' : 'Henüz hizmet yok. Örneğin “Periyodik bakım — 365 günde bir” ekleyebilirsiniz.'}</Empty></div>
        ) : (
          <>
          <MobileCards
            items={list}
            onOpen={(s) => setForm({ ...s, price: s.price ?? '' })}
            render={(s) => ({
              tone: s.active ? '' : 'opacity-50',
              title: s.name,
              sub: s.intervalDays ? `${s.intervalDays} günde bir · ${s.remindDays} gün önce hatırlat` : 'Tekrarlanmıyor',
              right: s.price != null ? <span className="font-semibold">{fmtTL(s.price)}</span> : null,
              meta: <><span className={s.active ? 'text-emerald-400' : ''}>{s.active ? 'Aktif' : 'Pasif'}</span><span>{usage(s.id)} kez kullanıldı</span></>,
              actions: <button className="rounded p-1.5 text-zinc-500 hover:text-red-400" onClick={() => confirm(`“${s.name}” silinsin mi? Geçmiş iş emirlerindeki kalemler korunur ama bu hizmete ait hatırlatmalar duraklar.`) && remove('services', s.id)} aria-label="Sil"><Trash2 size={15} /></button>,
            })}
          />
          <table className="hidden w-full sm:table">
            <thead className="border-b border-zinc-800"><tr><th className="th">Hizmet</th><th className="th">Aralık</th><th className="th">Hatırlatma</th><th className="th text-right">Fiyat</th><th className="th">Durum</th><th className="th" /></tr></thead>
            <tbody className="divide-y divide-zinc-800">
              {list.map((s) => (
                <tr key={s.id} className={s.active ? '' : 'opacity-50'}>
                  <td className="td font-medium">{s.name}<div className="text-xs text-zinc-500">{usage(s.id)} kez kullanıldı</div></td>
                  <td className="td text-zinc-400">{s.intervalDays ? `${s.intervalDays} gün` : '—'}</td>
                  <td className="td text-zinc-400">{s.intervalDays ? `${s.remindDays} gün önce` : '—'}</td>
                  <td className="td text-right">{s.price != null ? fmtTL(s.price) : '—'}</td>
                  <td className="td"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${s.active ? 'bg-emerald-500/10 text-emerald-400' : 'bg-zinc-800 text-zinc-400'}`}>{s.active ? 'Aktif' : 'Pasif'}</span></td>
                  <td className="td whitespace-nowrap text-right">
                    <button className="rounded p-1.5 text-zinc-500 hover:text-white" onClick={() => setForm({ ...s, price: s.price ?? '' })} aria-label="Düzenle"><Pencil size={15} /></button>
                    <button className="rounded p-1.5 text-zinc-500 hover:text-red-400" onClick={() => confirm(`“${s.name}” silinsin mi? Geçmiş iş emirlerindeki kalemler korunur ama bu hizmete ait hatırlatmalar duraklar.`) && remove('services', s.id)} aria-label="Sil"><Trash2 size={15} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </>
        )}
      </div>

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? 'Hizmeti düzenle' : 'Yeni hizmet'}>
        {form && (
          <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
            <Field label="Hizmet adı" className="sm:col-span-2"><input className="input" value={form.name} maxLength={80} onChange={(e) => setForm({ ...form, name: e.target.value })} required autoFocus /></Field>
            <Field label="Tekrar aralığı (gün)">
              <input type="number" min="1" max="3650" className="input" value={form.intervalDays ?? ''} placeholder="Tekrarlanmıyor" onChange={(e) => setForm({ ...form, intervalDays: e.target.value === '' ? null : Number(e.target.value) })} />
            </Field>
            <Field label="Kaç gün önce hatırlatılsın">
              <input type="number" min="0" max="365" className="input" value={form.remindDays ?? 7} disabled={!form.intervalDays} onChange={(e) => setForm({ ...form, remindDays: Number(e.target.value) })} />
            </Field>
            <Field label="Varsayılan fiyat (₺)"><input type="number" min="0" step="0.01" className="input" value={form.price} placeholder="İsteğe bağlı" onChange={(e) => setForm({ ...form, price: e.target.value })} /></Field>
            <label className="flex items-center justify-between gap-3 self-end rounded-lg border border-zinc-800 px-3 py-2">
              <span className="text-sm">Aktif</span>
              <Toggle checked={form.active} onChange={(v) => setForm({ ...form, active: v })} label="Aktif" />
            </label>
            <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
              <button type="button" className="btn btn-ghost" onClick={() => setForm(null)}>Vazgeç</button>
              <button className="btn btn-primary">Kaydet</button>
            </div>
          </form>
        )}
      </Modal>
    </>
  )
}
