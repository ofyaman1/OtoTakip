import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BellRing, Check, History, Info, MessageCircle, Search, Send } from 'lucide-react'
import { useStore } from '../store'
import { api } from '../api'
import { fillTemplate } from '../config'
import { fmtDate } from '../utils'
import { baseVars, reminderMessage, sendWhatsApp } from '../messages'
import { computeReminders } from '../reminders'
import { Empty, PageHeader } from '../components/ui'

const TABS = [['toplu', 'Toplu gönderim', Send], ['hatirlatma', 'Hatırlatmalar', BellRing], ['gecmis', 'Geçmiş', History]]
const KIND_LABEL = { durum: 'Durum', randevu: 'Randevu', hatirlatma: 'Hatırlatma', kampanya: 'Kampanya', portal: 'Portal', diger: 'Diğer' }

function Bulk() {
  const { data, maps } = useStore()
  const presets = [
    ['Kampanya', data.config.sablonlar.kampanya],
    ['Teşekkür', 'Sayın {ad},\nBizi tercih ettiğiniz için teşekkür ederiz. Aracınızla ilgili her konuda yanınızdayız.\n{servis}'],
    ['Kış bakımı', 'Sayın {ad},\nKış öncesi antifriz, akü ve lastik kontrolü için servisimize bekleriz.\n{servis}'],
  ]
  const [text, setText] = useState(presets[0][1])
  const [q, setQ] = useState('')
  const [selected, setSelected] = useState(() => new Set())
  const [sent, setSent] = useState(() => new Set())

  const withPhone = data.customers.filter((c) => c.phone?.replace(/\D/g, '').length >= 10)
  const query = q.trim().toLocaleLowerCase('tr')
  const list = withPhone.filter((c) => !query || `${c.name} ${c.phone}`.toLocaleLowerCase('tr').includes(query))
  const toggle = (id) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
  const allSelected = list.length > 0 && list.every((c) => selected.has(c.id))
  const firstVehicle = (cid) => data.vehicles.find((v) => v.customerId === cid)

  const send = (c) => {
    const msg = fillTemplate(text, baseVars({ customer: c, vehicle: firstVehicle(c.id), shop: data.shop }))
    sendWhatsApp({ phone: c.phone, text: msg, customerId: c.id, kind: 'kampanya' })
    setSent((s) => new Set(s).add(c.id))
  }
  const queue = [...selected].map((id) => maps.customer[id]).filter(Boolean)

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="card p-5">
        <div className="mb-2 text-sm font-semibold">Mesaj</div>
        <div className="mb-2 flex flex-wrap gap-1.5">
          {presets.map(([l, t]) => <button key={l} className="btn btn-ghost btn-sm" onClick={() => setText(t)}>{l}</button>)}
        </div>
        <textarea className="input min-h-40 font-mono text-xs" value={text} maxLength={1500} onChange={(e) => setText(e.target.value)} />
        <p className="mt-2 text-xs text-zinc-500"><code className="text-red-300">{'{ad}'}</code> müşterinin adıyla, <code className="text-red-300">{'{plaka}'}</code> ilk aracının plakasıyla değişir.</p>
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-sky-500/20 bg-sky-500/5 p-3 text-xs text-sky-200/80">
          <Info size={14} className="mt-0.5 shrink-0" />
          WhatsApp, onaysız otomatik toplu gönderime izin vermez. Seçtiğiniz her müşteri için “Gönder”e bastığınızda WhatsApp mesaj hazır olarak açılır; göndermeyi siz onaylarsınız. Gönderimler geçmişe kaydedilir.
        </div>

        {queue.length > 0 && (
          <div className="mt-5">
            <div className="mb-2 text-sm font-semibold">Gönderim listesi <span className="text-zinc-500">({sent.size}/{queue.length} gönderildi)</span></div>
            <ul className="divide-y divide-zinc-800 rounded-xl border border-zinc-800">
              {queue.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                  <span className="flex-1 truncate">{c.name}</span>
                  {sent.has(c.id) ? (
                    <span className="inline-flex items-center gap-1 text-xs text-emerald-400"><Check size={14} /> Açıldı</span>
                  ) : (
                    <button className="btn btn-primary btn-sm" onClick={() => send(c)}><MessageCircle size={14} /> Gönder</button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="card p-5">
        <div className="mb-3 flex items-center gap-2">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input className="input !pl-9" placeholder="Müşteri ara…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => setSelected(allSelected ? new Set() : new Set([...selected, ...list.map((c) => c.id)]))}>
            {allSelected ? 'Seçimi kaldır' : 'Tümünü seç'}
          </button>
        </div>
        {list.length === 0 && <Empty>Telefon numarası kayıtlı müşteri bulunamadı.</Empty>}
        <ul className="max-h-[28rem] divide-y divide-zinc-800 overflow-y-auto">
          {list.map((c) => (
            <li key={c.id}>
              <label className="flex cursor-pointer items-center gap-3 px-1 py-2.5 text-sm hover:bg-zinc-800/40">
                <input type="checkbox" className="accent-red-600" checked={selected.has(c.id)} onChange={() => toggle(c.id)} />
                <span className="flex-1 truncate">{c.name}</span>
                <span className="text-xs text-zinc-500">{c.phone}</span>
              </label>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

function Reminders() {
  const { data, maps } = useStore()
  const [sent, setSent] = useState(() => new Set())
  const reminders = useMemo(() => computeReminders(data, maps.status), [data, maps.status])
  const hasServices = (data.services || []).some((s) => s.active && s.intervalDays)

  if (!hasServices) {
    return <Empty>Hatırlatma için önce <Link to="/panel/ayarlar/hizmetler" className="text-red-400 hover:underline">Hizmet kataloğuna</Link> tekrar aralığı olan bir hizmet ekleyin ve iş emirlerinde işçilik eklerken bu hizmeti seçin.</Empty>
  }
  return (
    <section className="card overflow-x-auto">
      {reminders.length === 0 ? (
        <div className="p-5"><Empty>Şu an zamanı yaklaşan veya geçen bakım yok.</Empty></div>
      ) : (
        <table className="w-full">
          <thead className="border-b border-zinc-800"><tr><th className="th">Araç</th><th className="th">Müşteri</th><th className="th">Hizmet</th><th className="th">Son yapılan</th><th className="th">Zamanı</th><th className="th" /></tr></thead>
          <tbody className="divide-y divide-zinc-800">
            {reminders.map((r) => {
              const c = maps.customer[r.customerId]
              const late = r.daysLeft < 0
              return (
                <tr key={r.key}>
                  <td className="td"><span className="plate">{r.vehicle.plate}</span></td>
                  <td className="td">{c?.name}<div className="text-xs text-zinc-500">{c?.phone}</div></td>
                  <td className="td">{r.service.name}</td>
                  <td className="td text-zinc-400">{fmtDate(r.lastDate, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                  <td className="td">
                    {fmtDate(r.dueDate, { day: 'numeric', month: 'short', year: 'numeric' })}
                    <div className={`text-xs font-semibold ${late ? 'text-red-400' : 'text-amber-400'}`}>{r.daysLeft > 0 ? `${r.daysLeft} gün kaldı` : r.daysLeft === 0 ? 'Bugün' : `${-r.daysLeft} gün geçti`}</div>
                  </td>
                  <td className="td text-right">
                    {sent.has(r.key) ? (
                      <span className="inline-flex items-center gap-1 text-xs text-emerald-400"><Check size={14} /> Açıldı</span>
                    ) : (
                      <button className="btn btn-ghost btn-sm" disabled={!c?.phone} onClick={() => {
                        sendWhatsApp({ phone: c.phone, text: reminderMessage({ reminder: r, customer: c, vehicle: r.vehicle, shop: data.shop, config: data.config }), customerId: c.id, kind: 'hatirlatma' })
                        setSent((s) => new Set(s).add(r.key))
                      }}><MessageCircle size={14} /> Hatırlat</button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </section>
  )
}

function Log() {
  const [items, setItems] = useState(null)
  const [hasMore, setHasMore] = useState(false)
  const load = useCallback(async (before) => {
    const r = await api(`/messages?limit=50${before ? `&before=${before}` : ''}`)
    setItems((p) => (before ? [...(p || []), ...r.items] : r.items))
    setHasMore(r.hasMore)
  }, [])
  useEffect(() => { load().catch(() => setItems([])) }, [load])

  if (!items) return <div className="text-sm text-zinc-500">Yükleniyor…</div>
  if (!items.length) return <Empty>Henüz gönderim yok.</Empty>
  return (
    <>
      <section className="card divide-y divide-zinc-800">
        {items.map((m) => (
          <div key={m.id} className="flex gap-4 px-5 py-3 text-sm">
            <div className="w-32 shrink-0 text-xs text-zinc-500">
              {new Date(m.at).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
              <div className="mt-1"><span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] uppercase">{KIND_LABEL[m.kind] || m.kind}</span></div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-medium">{m.customerName || 'Müşteri silinmiş'} <span className="text-xs font-normal text-zinc-500">· gönderen {m.userName || '—'}</span></div>
              <div className="mt-1 line-clamp-3 whitespace-pre-line text-xs text-zinc-400">{m.text}</div>
            </div>
          </div>
        ))}
      </section>
      {hasMore && <div className="mt-4 text-center"><button className="btn btn-ghost" onClick={() => load(items.at(-1).id)}>Daha eski</button></div>}
    </>
  )
}

export default function Messages() {
  const [tab, setTab] = useState('toplu')
  return (
    <>
      <PageHeader title="Mesajlar" desc="Müşterilerinize WhatsApp üzerinden toplu mesaj ve bakım hatırlatması gönderin" />
      <div className="mb-5 flex flex-wrap gap-1 rounded-xl bg-zinc-900 p-1 sm:w-fit">
        {TABS.map(([k, l, Icon]) => (
          <button key={k} onClick={() => setTab(k)} className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium ${tab === k ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'}`}>
            <Icon size={15} /> {l}
          </button>
        ))}
      </div>
      {tab === 'toplu' && <Bulk />}
      {tab === 'hatirlatma' && <Reminders />}
      {tab === 'gecmis' && <Log />}
    </>
  )
}
