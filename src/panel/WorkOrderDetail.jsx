import { useEffect, useState } from 'react'
import { Check, ChevronDown, ClipboardCheck, History, MessageCircle, Printer, ShieldCheck, Trash2, Plus } from 'lucide-react'
import { useStore } from '../store'
import { api } from '../api'
import AuditEntry from '../components/AuditEntry'
import { fmtDate, fmtTL, woTotals } from '../utils'
import { sendWhatsApp, workOrderMessage } from '../messages'
import IntakeModal from './IntakeModal'
import { Badge, Field, Modal } from '../components/ui'
import { useWorkOrderActions } from './woActions'
import StaffSelect from '../components/StaffSelect'
import { CollectModal } from '../components/Finance'
import { buildWorkOrderHtml } from '../printWorkOrder'

function printWO(args) {
  const w = window.open('', '_blank', 'width=820,height=1000')
  if (!w) return alert('Yazdırma penceresi açılamadı. Açılır pencere engelleyicisini kontrol edin.')
  w.document.write(buildWorkOrderHtml(args))
  w.document.close()
}

// İş emrinin zaman çizelgesi; iş emri her değiştiğinde yeniden yüklenir
function WoHistory({ wo }) {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState(null)
  useEffect(() => {
    if (!open) return
    let alive = true
    api(`/work-orders/${wo.id}/history`)
      .then((r) => alive && setItems(r.items))
      .catch(() => alive && setItems([]))
    return () => { alive = false }
  }, [open, wo])
  return (
    <div className="mt-5 border-t border-zinc-800 pt-4">
      <button className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-zinc-300 hover:text-white" onClick={() => setOpen(!open)}>
        <History size={16} /> İş emri geçmişi <ChevronDown size={14} className={open ? 'rotate-180' : ''} />
      </button>
      {open && (
        <div className="mt-2 max-h-72 divide-y divide-zinc-800/70 overflow-y-auto pr-2">
          {items === null && <div className="py-3 text-sm text-zinc-500">Yükleniyor…</div>}
          {items?.length === 0 && <div className="py-3 text-sm text-zinc-500">Bu iş emri için kayıt yok (geçmiş özelliğinden önce açılmış olabilir).</div>}
          {items?.map((e) => <AuditEntry key={e.id} e={e} compact />)}
        </div>
      )}
    </div>
  )
}

export default function WorkOrderDetail({ woId, onClose }) {
  const { data, maps, can } = useStore()
  const { addItem, removeItem, setStatus, assign, setDiscount, removeWO } = useWorkOrderActions()
  const [type, setType] = useState('parca')
  const [item, setItem] = useState({ stockId: '', serviceId: '', name: '', qty: 1, price: '' })
  const [intakeOpen, setIntakeOpen] = useState(false)
  const [collectOpen, setCollectOpen] = useState(false)

  const wo = data.workOrders.find((w) => w.id === woId)
  if (!wo) return null
  const c = maps.customer[wo.customerId]
  const v = maps.vehicle[wo.vehicleId]
  const t = woTotals(wo)
  // Kalem ekleme/silme: ödenmemiş olmalı ve rolün yetkisi olmalı
  const locked = wo.paid || !can('isemri.kalem')

  const pickStock = (id) => {
    const s = maps.stock[id]
    setItem({ ...item, stockId: id, name: s?.name || '', price: s?.sell ?? '' })
  }
  const submit = async (e) => {
    e.preventDefault()
    let r
    if (type === 'parca') {
      const s = maps.stock[item.stockId]
      if (!s) return
      if (Number(item.qty) > s.qty && !confirm(`Stokta yalnızca ${s.qty} adet var. Yine de eklensin mi? (stok eksiye düşer)`)) return
      r = await addItem(wo.id, { type: 'parca', stockId: s.id, qty: item.qty, price: item.price })
    } else {
      r = await addItem(wo.id, { type: 'iscilik', name: item.name, qty: item.qty, price: item.price, serviceId: item.serviceId || null })
    }
    if (r) setItem({ stockId: '', serviceId: '', name: '', qty: 1, price: '' })
  }

  // Mesaj, iş emrinin durumuna ait şablondan üretilir (Ayarlar > İş emri durumları / Mesaj şablonları)
  const waText = workOrderMessage({ wo, customer: c, vehicle: v, shop: data.shop, config: data.config, statuses: maps.status })
  const canDiscount = data.config.muhasebe.discountEnabled && can('isemri.ac') && !wo.paid
  const activeServices = (data.services || []).filter((s) => s.active)
  const pickService = (id) => {
    const s = maps.service[id]
    setItem({ ...item, serviceId: id, name: s?.name || item.name, price: s?.price ?? item.price })
  }

  return (
    <Modal open onClose={onClose} title={`İş Emri #${wo.no}`} wide>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-4 text-sm md:col-span-2">
          <div className="flex flex-wrap items-center gap-3">
            <span className="plate !text-sm">{v?.plate}</span>
            <span className="font-semibold">{v?.brand} {v?.model}{v?.year ? ` (${v.year})` : ''}</span>
            <Badge map={maps.status} value={wo.status} />
            {wo.paid && (wo.onAccount
              ? <span className="rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-300 ring-1 ring-amber-500/30">Cariye işlendi</span>
              : <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-400 ring-1 ring-emerald-500/30">Ödendi</span>)}
            {wo.approvedAt ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/10 px-2.5 py-0.5 text-xs font-semibold text-sky-400 ring-1 ring-sky-500/30" title="Müşteri portal üzerinden onayladı">
                <ShieldCheck size={12} /> Müşteri onayladı · {new Date(wo.approvedAt).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </span>
            ) : !wo.paid && wo.items.length > 0 && c?.portalToken ? (
              <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-xs text-zinc-400">Müşteri onayı bekleniyor</span>
            ) : null}
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2 text-zinc-400 sm:grid-cols-2">
            <div>Müşteri: <span className="text-zinc-200">{c?.name}</span></div>
            <div>Telefon: <a href={`tel:${(c?.phone || '').replace(/\s/g, '')}`} className="whitespace-nowrap text-zinc-200">{c?.phone}</a></div>
            <div>Açılış: <span className="text-zinc-200">{fmtDate(wo.createdAt, { day: 'numeric', month: 'long' })}</span></div>
            <div>KM: <span className="text-zinc-200">{wo.km ? Number(wo.km).toLocaleString('tr-TR') : '-'}</span></div>
            <div className="sm:col-span-2">Şikâyet: <span className="text-zinc-200">{wo.complaint}</span></div>
          </div>
        </div>
        <div className="space-y-2">
          <Field label="Durum">
            <select className="input" value={wo.status} onChange={(e) => setStatus(wo.id, e.target.value)} disabled={!can('isemri.durum')}>
              {Object.entries(maps.status).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
            </select>
          </Field>
          <Field label="Sorumlu usta">
            <StaffSelect value={wo.assignedTo} onChange={(id) => assign(wo.id, id)} disabled={!can('isemri.ac')} />
          </Field>
          <button className="btn btn-ghost w-full" onClick={() => printWO({ wo, customer: c, vehicle: v, shop: data.shop, assigneeName: maps.staff[wo.assignedTo]?.name, baseUrl: window.location.origin, statusLabel: maps.status[wo.status]?.label })}><Printer size={16} /> Yazdır / PDF</button>
          <button className="btn btn-ghost w-full" title={waText} disabled={!c?.phone} onClick={() => sendWhatsApp({ phone: c.phone, text: waText, customerId: c.id, kind: 'durum' })}><MessageCircle size={16} /> WhatsApp ile Bildir</button>
          <button className="btn btn-ghost w-full" onClick={() => setIntakeOpen(true)}><ClipboardCheck size={16} /> Araç Kabul Tutanağı</button>
        </div>
      </div>

      <div className="mt-5 overflow-x-auto rounded-xl border border-zinc-800">
        <table className="w-full">
          <thead className="bg-zinc-950/60"><tr><th className="th">Kalem</th><th className="th hidden sm:table-cell">Tür</th><th className="th text-right">Adet</th><th className="th hidden text-right sm:table-cell">Birim</th><th className="th text-right">Tutar</th><th className="th" /></tr></thead>
          <tbody className="divide-y divide-zinc-800">
            {wo.items.length === 0 && <tr><td className="td text-zinc-500" colSpan={6}>Henüz kalem eklenmedi.</td></tr>}
            {wo.items.map((i) => (
              <tr key={i.id}>
                <td className="td">{i.name}</td>
                <td className="td hidden text-zinc-400 sm:table-cell">{i.type === 'parca' ? 'Parça' : 'İşçilik'}</td>
                <td className="td text-right">{i.qty}</td>
                <td className="td hidden text-right sm:table-cell">{fmtTL(i.price)}</td>
                <td className="td text-right font-semibold">{fmtTL(i.qty * i.price)}</td>
                <td className="td text-right">
                  {!locked && <button className="rounded p-1 text-zinc-500 hover:text-red-400" onClick={() => removeItem(wo.id, i.id)} aria-label="Kalemi sil"><Trash2 size={15} /></button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!locked && (
        <form onSubmit={submit} className="mt-4 rounded-xl border border-dashed border-zinc-700 p-4">
          <div className="mb-3 flex gap-2">
            {[['parca', 'Stoktan Parça'], ['iscilik', 'İşçilik / Hizmet']].map(([k, l]) => (
              <button type="button" key={k} onClick={() => { setType(k); setItem({ stockId: '', name: '', qty: 1, price: '' }) }} className={`btn btn-sm ${type === k ? 'btn-primary' : 'btn-ghost'}`}>{l}</button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_90px_130px_auto] sm:items-end">
            {type === 'parca' ? (
              <Field label="Parça">
                <select className="input" value={item.stockId} onChange={(e) => pickStock(e.target.value)} required>
                  <option value="">Seçiniz…</option>
                  {data.stock.map((s) => <option key={s.id} value={s.id}>{s.name} — stok: {s.qty}</option>)}
                </select>
              </Field>
            ) : (
              <div className="grid gap-2">
                {activeServices.length > 0 && (
                  <select className="input" value={item.serviceId || ''} onChange={(e) => pickService(e.target.value)}>
                    <option value="">Hizmet kataloğundan seç (isteğe bağlı)…</option>
                    {activeServices.map((s) => <option key={s.id} value={s.id}>{s.name}{s.price != null ? ` — ${fmtTL(s.price)}` : ''}</option>)}
                  </select>
                )}
                <Field label="Açıklama"><input className="input" value={item.name} onChange={(e) => setItem({ ...item, name: e.target.value })} placeholder="ör. Fren işçiliği" required /></Field>
              </div>
            )}
            <Field label="Adet"><input type="number" min="1" step="1" className="input" value={item.qty} onChange={(e) => setItem({ ...item, qty: e.target.value })} required /></Field>
            <Field label="Birim fiyat (₺)"><input type="number" min="0" step="0.01" className="input" value={item.price} onChange={(e) => setItem({ ...item, price: e.target.value })} required /></Field>
            <button className="btn btn-primary"><Plus size={16} /> Ekle</button>
          </div>
        </form>
      )}

      <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
        {can('isemri.ac') ? (
          <button
            className="btn btn-sm text-zinc-500 hover:text-red-400"
            onClick={async () => {
              if (wo.paid) return alert('Tahsil edilmiş iş emri silinemez.')
              if (confirm('İş emri silinsin mi? Parçalar stoğa iade edilir.') && (await removeWO(wo.id))) onClose()
            }}
          >
            <Trash2 size={14} /> İş emrini sil
          </button>
        ) : <span />}
        <div className="w-full max-w-xs space-y-1 text-sm">
          <div className="flex justify-between text-zinc-400"><span>Ara toplam</span><span>{fmtTL(t.sub)}</span></div>
          {canDiscount ? (
            <div className="flex items-center justify-between gap-2 text-zinc-400">
              <span>İskonto (₺)</span>
              <input
                key={wo.discount}
                type="number" min="0" max={t.sub} step="0.01" defaultValue={wo.discount || ''} placeholder="0"
                className="input !w-28 !py-1 text-right"
                onBlur={(e) => Number(e.target.value || 0) !== Number(wo.discount || 0) && setDiscount(wo.id, e.target.value || 0)}
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              />
            </div>
          ) : t.discount > 0 && (
            <div className="flex justify-between text-zinc-400"><span>İskonto</span><span>−{fmtTL(t.discount)}</span></div>
          )}
          <div className="flex justify-between text-zinc-400"><span>KDV (%{t.rate})</span><span>{fmtTL(t.kdv)}</span></div>
          <div className="flex justify-between border-t border-zinc-700 pt-2 text-lg font-extrabold"><span>Toplam</span><span className="text-red-400">{fmtTL(t.total)}</span></div>
          {!wo.paid && can('tahsilat') && (
            <button className="btn btn-primary mt-2 w-full" disabled={!wo.items.length} onClick={() => setCollectOpen(true)}>
              <Check size={16} /> Tahsil Et
            </button>
          )}
          {wo.paid && <div className="mt-2 rounded-lg bg-emerald-500/10 px-3 py-2 text-center text-xs font-semibold text-emerald-400">{wo.onAccount ? 'Cariye yazıldı (veresiye)' : 'Tahsil edildi'}</div>}
        </div>
      </div>
      <WoHistory wo={wo} />
      {intakeOpen && <IntakeModal wo={wo} onClose={() => setIntakeOpen(false)} />}
      {collectOpen && <CollectModal wo={wo} total={t.total} customerName={c?.name} onClose={() => setCollectOpen(false)} />}
    </Modal>
  )
}
