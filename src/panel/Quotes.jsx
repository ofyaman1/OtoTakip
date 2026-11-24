import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, Check, MessageCircle, Plus, Printer, Search, Trash2, X } from 'lucide-react'
import { useStore } from '../store'
import { dateStr, fmtDate, fmtTL, today } from '../utils'
import { QUOTE_STATUS, woTotals } from '../config'
import { portalUrl, sendWhatsApp } from '../messages'
import { buildWorkOrderHtml } from '../printWorkOrder'
import { Badge, Empty, Field, Modal, PageHeader } from '../components/ui'
import VehiclePicker from '../components/VehiclePicker'
import Pager, { usePaged } from '../components/Pager'
import MobileCards from '../components/MobileCards'

const blankItem = { type: 'iscilik', stockId: '', serviceId: '', name: '', qty: 1, price: '' }

function QuoteModal({ id, onClose }) {
  const { data, maps, call } = useStore()
  const nav = useNavigate()
  const existing = id ? data.quotes.find((q) => q.id === id) : null
  const locked = existing?.status === 'donusturuldu'
  const [f, setF] = useState(() => existing
    ? { customerId: existing.customerId, vehicleId: existing.vehicleId || '', validUntil: existing.validUntil || '', note: existing.note || '', discount: existing.discount || '', items: existing.items.map((i) => ({ ...blankItem, ...i, stockId: i.stockId || '', serviceId: i.serviceId || '' })) }
    : { customerId: '', vehicleId: '', validUntil: dateStr(15), note: '', discount: '', items: [{ ...blankItem }] })
  if (id && !existing) return null

  const kdvRate = existing?.kdvRate ?? data.config.muhasebe.kdvRate
  const t = woTotals({ items: f.items.map((i) => ({ qty: Number(i.qty) || 0, price: Number(i.price) || 0 })), discount: Number(f.discount) || 0, kdvRate })
  const setItem = (i, patch) => setF({ ...f, items: f.items.map((x, j) => (j === i ? { ...x, ...patch } : x)) })
  const body = () => ({
    ...f, vehicleId: f.vehicleId || null, validUntil: f.validUntil || null, discount: Number(f.discount) || 0,
    items: f.items.filter((i) => (i.type === 'parca' ? i.stockId : i.name.trim())).map((i) => ({ type: i.type, stockId: i.stockId || null, serviceId: i.serviceId || null, name: i.name, qty: i.qty, price: i.price })),
  })

  const save = async (e) => {
    e?.preventDefault()
    const r = existing ? await call(`/quotes/${id}`, { method: 'PATCH', body: body() }) : await call('/quotes', { method: 'POST', body: body() })
    if (r && !existing) onClose()
    return r
  }
  const setStatus = async (status) => call(`/quotes/${id}`, { method: 'PATCH', body: { status } })

  const c = maps.customer[f.customerId], v = maps.vehicle[f.vehicleId]
  const print = () => {
    const w = window.open('', '_blank', 'width=820,height=1000')
    if (!w) return alert('Yazdırma penceresi açılamadı. Açılır pencere engelleyicisini kontrol edin.')
    w.document.write(buildWorkOrderHtml({
      wo: { no: existing.no, createdAt: existing.createdAt, complaint: existing.note, items: existing.items, discount: existing.discount, kdvRate: existing.kdvRate },
      customer: c, vehicle: v, shop: data.shop, baseUrl: window.location.origin,
      doc: { quote: true, title: 'FİYAT TEKLİFİ', meta: existing.validUntil ? `Geçerlilik: ${fmtDate(existing.validUntil, { day: 'numeric', month: 'long', year: 'numeric' })}` : '' },
    }))
    w.document.close()
  }
  const send = async () => {
    if (!c?.phone) return alert('Müşterinin telefonu kayıtlı değil.')
    if (existing.status === 'taslak' && !(await setStatus('gonderildi'))) return
    const lines = [
      `Sayın ${c.name},`,
      `${v ? `${v.plate} plakalı aracınız için ` : ''}#${existing.no} numaralı fiyat teklifimiz: ${fmtTL(woTotals(existing).total)} (KDV dahil).`,
      existing.validUntil ? `Teklif ${fmtDate(existing.validUntil, { day: 'numeric', month: 'long' })} tarihine kadar geçerlidir.` : '',
      c.portalToken ? `Ayrıntıları görüp onaylamak için: ${portalUrl(c.portalToken)}` : 'Onayınızı bu mesaja yanıt olarak iletebilirsiniz.',
      data.shop.name,
    ].filter(Boolean)
    sendWhatsApp({ phone: c.phone, text: lines.join('\n'), customerId: c.id, kind: 'teklif' })
  }
  const convert = async () => {
    if (!f.vehicleId) return alert('İş emrine çevirmek için araç seçin.')
    if (!confirm('Teklif iş emrine çevrilsin mi? Parçalar şimdi stoktan düşecek.')) return
    const r = await call(`/quotes/${id}/convert`, { method: 'POST' })
    if (r?.id) nav(`/panel/is-emirleri?ac=${r.id}`)
  }
  const del = async () => { if (confirm('Teklif silinsin mi?') && (await call(`/quotes/${id}`, { method: 'DELETE' }))) onClose() }

  return (
    <Modal open onClose={onClose} title={existing ? `Teklif #${existing.no}` : 'Yeni teklif'} wide>
      {existing && (
        <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
          <Badge map={QUOTE_STATUS} value={existing.status} />
          <span className="text-zinc-500">{fmtDate(existing.createdAt, { day: 'numeric', month: 'long', year: 'numeric' })}{existing.decidedAt ? ` · karar: ${new Date(existing.decidedAt).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}</span>
          {existing.status === 'gonderildi' && existing.validUntil && existing.validUntil < today() && <span className="text-xs font-semibold text-red-400">Süresi doldu</span>}
          {existing.workOrderId && <button className="text-xs text-red-400 hover:underline" onClick={() => nav(`/panel/is-emirleri?ac=${existing.workOrderId}`)}>İş emrini aç →</button>}
        </div>
      )}
      <form onSubmit={save}>
        <fieldset disabled={locked} className="space-y-4">
          {existing ? (
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-3 text-sm">{c?.name} · {c?.phone}{v && <> · <span className="plate">{v.plate}</span> {v.brand} {v.model}</>}</div>
          ) : (
            <VehiclePicker customerId={f.customerId} vehicleId={f.vehicleId} onChange={(p) => setF({ ...f, ...p })} />
          )}
          <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
            <Field label="Geçerlilik tarihi"><input type="date" className="input" value={f.validUntil} onChange={(e) => setF({ ...f, validUntil: e.target.value })} /></Field>
            <Field label="Açıklama (teklifte görünür)"><input className="input" value={f.note} maxLength={1000} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="ör. Ön takım yenileme" /></Field>
          </div>

          <div className="overflow-x-auto rounded-xl border border-zinc-800">
            <table className="w-full">
              <thead className="bg-zinc-950/60"><tr><th className="th w-32">Tür</th><th className="th">Kalem</th><th className="th w-20 text-right">Adet</th><th className="th w-32 text-right">Birim (₺)</th><th className="th w-28 text-right">Tutar</th><th className="th w-10" /></tr></thead>
              <tbody className="divide-y divide-zinc-800">
                {f.items.map((it, i) => (
                  <tr key={i}>
                    <td className="td">
                      <select className="input !py-1.5" value={it.type} onChange={(e) => setItem(i, { ...blankItem, type: e.target.value, qty: it.qty })}>
                        <option value="iscilik">İşçilik</option><option value="parca">Parça</option>
                      </select>
                    </td>
                    <td className="td">
                      {it.type === 'parca' ? (
                        <select className="input !py-1.5" value={it.stockId} onChange={(e) => { const s = maps.stock[e.target.value]; setItem(i, { stockId: e.target.value, name: s?.name || '', price: s?.sell ?? '' }) }} required>
                          <option value="">Parça seçin…</option>
                          {data.stock.map((s) => <option key={s.id} value={s.id}>{s.name} — stok {s.qty}</option>)}
                        </select>
                      ) : (
                        <div className="flex gap-1">
                          {data.services.some((s) => s.active) && (
                            <select className="input !w-10 !px-1 !py-1.5" value="" title="Hizmet kataloğundan seç" onChange={(e) => { const s = maps.service[e.target.value]; if (s) setItem(i, { serviceId: s.id, name: s.name, price: s.price ?? it.price }) }}>
                              <option value="">≡</option>
                              {data.services.filter((s) => s.active).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                            </select>
                          )}
                          <input className="input !py-1.5" value={it.name} maxLength={200} placeholder="Açıklama" onChange={(e) => setItem(i, { name: e.target.value })} />
                        </div>
                      )}
                    </td>
                    <td className="td"><input type="number" min="1" step="1" className="input !py-1.5 text-right" value={it.qty} onChange={(e) => setItem(i, { qty: e.target.value })} /></td>
                    <td className="td"><input type="number" min="0" step="0.01" className="input !py-1.5 text-right" value={it.price} onChange={(e) => setItem(i, { price: e.target.value })} /></td>
                    <td className="td text-right font-semibold">{fmtTL((Number(it.qty) || 0) * (Number(it.price) || 0))}</td>
                    <td className="td">{!locked && <button type="button" className="rounded p-1 text-zinc-500 hover:text-red-400" onClick={() => setF({ ...f, items: f.items.filter((_, j) => j !== i) })} aria-label="Kalemi sil"><Trash2 size={15} /></button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!locked && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setF({ ...f, items: [...f.items, { ...blankItem }] })}><Plus size={14} /> Kalem ekle</button>}

          <div className="ml-auto w-full max-w-xs space-y-1 text-sm">
            <div className="flex justify-between text-zinc-400"><span>Ara toplam</span><span>{fmtTL(t.sub)}</span></div>
            {data.config.muhasebe.discountEnabled && (
              <div className="flex items-center justify-between gap-2 text-zinc-400">
                <span>İskonto (₺)</span>
                <input type="number" min="0" max={t.sub} step="0.01" className="input !w-28 !py-1 text-right" value={f.discount} placeholder="0" onChange={(e) => setF({ ...f, discount: e.target.value })} />
              </div>
            )}
            <div className="flex justify-between text-zinc-400"><span>KDV (%{kdvRate})</span><span>{fmtTL(t.kdv)}</span></div>
            <div className="flex justify-between border-t border-zinc-700 pt-2 text-lg font-extrabold"><span>Toplam</span><span className="text-red-400">{fmtTL(t.total)}</span></div>
          </div>
        </fieldset>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 pt-4">
          <div className="flex flex-wrap gap-2">
            {existing && !locked && <button type="button" className="btn btn-sm text-zinc-500 hover:text-red-400" onClick={del}><Trash2 size={14} /> Sil</button>}
            {existing && <button type="button" className="btn btn-ghost btn-sm" onClick={print}><Printer size={14} /> Yazdır / PDF</button>}
            {existing && !locked && <button type="button" className="btn btn-ghost btn-sm" onClick={send}><MessageCircle size={14} /> Müşteriye gönder</button>}
            {existing && ['taslak', 'gonderildi'].includes(existing.status) && (
              <>
                <button type="button" className="btn btn-ghost btn-sm" title="Müşteri telefonda/yüz yüze onayladıysa" onClick={() => setStatus('onaylandi')}><Check size={14} /> Onaylandı</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStatus('reddedildi')}><X size={14} /> Reddedildi</button>
              </>
            )}
          </div>
          <div className="flex gap-2">
            {!locked && <button className="btn btn-ghost">{existing ? 'Kaydet' : 'Teklif oluştur'}</button>}
            {existing && !locked && existing.status !== 'reddedildi' && <button type="button" className="btn btn-primary" onClick={convert}>İş emrine çevir <ArrowRight size={16} /></button>}
          </div>
        </div>
        {existing && !locked && c && !c.portalToken && <p className="mt-2 text-xs text-zinc-500">İpucu: Müşteri için portal bağlantısı oluşturursanız teklifi portaldan görüp kendisi onaylayabilir.</p>}
      </form>
    </Modal>
  )
}

export default function Quotes() {
  const { data, maps, can } = useStore()
  const [params, setParams] = useSearchParams()
  const open = params.get('ac')
  const setOpen = (v) => setParams(v ? { ac: v } : {})
  const [filter, setFilter] = useState('acik')
  const [q, setQ] = useState('')
  useEffect(() => { if (open && open !== 'yeni' && !data.quotes.some((x) => x.id === open)) setOpen(null) }, [open, data.quotes]) // eslint-disable-line react-hooks/exhaustive-deps

  const query = q.trim().toLocaleLowerCase('tr')
  const list = data.quotes
    .filter((x) => filter === 'tum' || (filter === 'acik' ? ['taslak', 'gonderildi', 'onaylandi'].includes(x.status) : x.status === filter))
    .filter((x) => !query || `${x.no} ${maps.customer[x.customerId]?.name} ${maps.vehicle[x.vehicleId]?.plate || ''} ${x.note || ''}`.toLocaleLowerCase('tr').includes(query))
    .sort((a, b) => b.no - a.no)
  const paged = usePaged(list)
  const tabs = [['acik', 'Açık'], ...Object.entries(QUOTE_STATUS).map(([k, s]) => [k, s.label]), ['tum', 'Tümü']]

  return (
    <>
      <PageHeader title="Teklifler" desc="Fiyat teklifi hazırlayın, müşteriye gönderin; onaylanınca iş emrine çevirin">
        {can('isemri.ac') && <button className="btn btn-primary" onClick={() => setOpen('yeni')}><Plus size={16} /> Yeni Teklif</button>}
      </PageHeader>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1 rounded-xl bg-zinc-900 p-1">
          {tabs.map(([k, l]) => <button key={k} onClick={() => setFilter(k)} className={`cursor-pointer rounded-lg px-3 py-1.5 text-sm font-medium ${filter === k ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'}`}>{l}</button>)}
        </div>
        <div className="relative ml-auto w-full sm:w-72">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input className="input !pl-9" placeholder="No, müşteri, plaka…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <div className="card overflow-x-auto">
        {list.length === 0 ? <div className="p-5"><Empty>Kayıt yok.</Empty></div> : (
          <>
            <MobileCards
              items={paged.rows}
              onOpen={(x) => setOpen(x.id)}
              render={(x) => {
                const expired = x.status === 'gonderildi' && x.validUntil && x.validUntil < today()
                return {
                  title: <>#{x.no} · {maps.customer[x.customerId]?.name}</>,
                  sub: x.note,
                  right: <span className="font-bold">{fmtTL(woTotals(x).total)}</span>,
                  meta: <>
                    <Badge map={QUOTE_STATUS} value={x.status} />
                    {maps.vehicle[x.vehicleId] && <span className="plate">{maps.vehicle[x.vehicleId].plate}</span>}
                    {x.validUntil && <span className={expired ? 'font-semibold text-red-400' : ''}>{expired ? 'Süresi doldu' : `${fmtDate(x.validUntil)} tarihine kadar`}</span>}
                  </>,
                }
              }}
            />
            <table className="hidden w-full sm:table">
              <thead className="border-b border-zinc-800"><tr><th className="th">No</th><th className="th">Tarih</th><th className="th">Müşteri</th><th className="th">Araç</th><th className="th">Geçerlilik</th><th className="th">Durum</th><th className="th text-right">Tutar</th></tr></thead>
              <tbody className="divide-y divide-zinc-800">
                {paged.rows.map((x) => {
                  const expired = x.status === 'gonderildi' && x.validUntil && x.validUntil < today()
                  return (
                    <tr key={x.id} className="cursor-pointer hover:bg-zinc-800/40" onClick={() => setOpen(x.id)}>
                      <td className="td font-mono text-zinc-400">#{x.no}</td>
                      <td className="td text-zinc-400">{fmtDate(x.createdAt)}</td>
                      <td className="td font-medium">{maps.customer[x.customerId]?.name}<div className="max-w-60 truncate text-xs font-normal text-zinc-500">{x.note}</div></td>
                      <td className="td">{maps.vehicle[x.vehicleId] ? <span className="plate">{maps.vehicle[x.vehicleId].plate}</span> : '—'}</td>
                      <td className={`td ${expired ? 'font-semibold text-red-400' : 'text-zinc-400'}`}>{x.validUntil ? fmtDate(x.validUntil) : '—'}{expired && ' (doldu)'}</td>
                      <td className="td"><Badge map={QUOTE_STATUS} value={x.status} /></td>
                      <td className="td text-right font-semibold">{fmtTL(woTotals(x).total)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <Pager {...paged} unit="teklif" />
          </>
        )}
      </div>
      {open && <QuoteModal key={open} id={open === 'yeni' ? null : open} onClose={() => setOpen(null)} />}
    </>
  )
}
