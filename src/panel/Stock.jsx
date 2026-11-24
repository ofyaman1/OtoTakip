// Yedek Parçalar: parça kartları, fiyatlar ve stok miktarları
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Info, Minus, Plus, Search, Trash2, Truck } from 'lucide-react'
import { useStore } from '../store'
import { fmtTL } from '../utils'
import { STOCK_UNITS } from '../config'
import { Empty, Field, Modal, PageHeader } from '../components/ui'
import { Tabs } from '../components/Finance'
import Pager, { usePaged } from '../components/Pager'

const marginPrice = (buy, margin) => Math.round(Number(buy || 0) * (1 + Number(margin || 0) / 100) * 100) / 100

function PartForm({ part, onClose }) {
  const { data, add, update, remove } = useStore()
  const defMargin = data.config.muhasebe?.partMargin ?? 30
  const [f, setF] = useState(() => part
    ? { ...part, brand: part.brand || '', note: part.note || '', supplierId: part.supplierId || '', margin: part.margin ?? defMargin }
    : { name: '', code: '', brand: '', unit: 'Adet', buy: '', priceMode: 'sabit', margin: defMargin, sell: '', supplierId: '', qty: 0, min: 1, note: '' })
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const sell = f.priceMode === 'marj' ? marginPrice(f.buy, f.margin) : f.sell
  const used = part && data.workOrders.some((w) => w.items.some((i) => i.stockId === part.id))

  const save = async (e) => {
    e.preventDefault()
    const body = {
      name: f.name, code: f.code, brand: f.brand, unit: f.unit, buy: f.buy || 0, sell: sell || 0, priceMode: f.priceMode,
      margin: f.priceMode === 'marj' ? f.margin : null, supplierId: f.supplierId || '', qty: f.qty || 0, min: f.min || 0, note: f.note,
    }
    if (await (part ? update('stock', part.id, body) : add('stock', body))) onClose()
  }
  const del = async () => {
    if (used) return alert('Bu parça iş emirlerinde kullanıldığı için silinemez.')
    if (confirm(`${part.name} silinsin mi?`) && (await remove('stock', part.id))) onClose()
  }

  return (
    <Modal open onClose={onClose} title={part ? 'Parçayı düzenle' : 'Yeni parça'} wide>
      <form onSubmit={save} className="space-y-5">
        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="mb-2 text-sm font-bold">Parça</legend>
          <Field label="Parça adı *"><input className="input" value={f.name} onChange={on('name')} required maxLength={200} autoFocus placeholder="ör. Yağ filtresi" /></Field>
          <Field label="Stok kodu"><input className="input font-mono uppercase placeholder:font-sans placeholder:normal-case" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} maxLength={40} placeholder="ör. OEM / raf kodu" /></Field>
          <Field label="Marka"><input className="input" value={f.brand} onChange={on('brand')} maxLength={60} placeholder="ör. Bosch" /></Field>
          <Field label="Birim">
            <select className="input" value={f.unit} onChange={on('unit')}>{STOCK_UNITS.map((u) => <option key={u}>{u}</option>)}</select>
          </Field>
        </fieldset>

        <fieldset className="grid gap-3 border-t border-zinc-800 pt-4 sm:grid-cols-3">
          <legend className="mb-2 pt-4 text-sm font-bold">Fiyat</legend>
          <Field label="Alış fiyatı (₺)"><input type="number" min="0" step="0.01" className="input" value={f.buy} onChange={on('buy')} placeholder="0" /></Field>
          <Field label="Satış fiyatı belirleme">
            <select className="input" value={f.priceMode} onChange={(e) => setF({ ...f, priceMode: e.target.value, sell: e.target.value === 'sabit' ? sell : f.sell })}>
              <option value="sabit">Sabit fiyat</option>
              <option value="marj">Kâr marjı (%)</option>
            </select>
          </Field>
          {f.priceMode === 'marj' ? (
            <Field label="Kâr marjı (%)">
              <input type="number" min="0" max="1000" step="0.1" className="input" value={f.margin} onChange={on('margin')} required />
              <span className="mt-1 block text-xs text-zinc-400">Satış fiyatı: <b className="text-white">{fmtTL(sell)}</b></span>
            </Field>
          ) : (
            <Field label="Satış fiyatı (₺)"><input type="number" min="0" step="0.01" className="input" value={f.sell} onChange={on('sell')} placeholder="0" /></Field>
          )}
        </fieldset>
        {f.priceMode === 'marj' && <p className="-mt-3 flex items-start gap-1.5 text-xs text-zinc-500"><Info size={13} className="mt-0.5 shrink-0" /> Alış fiyatı değişince (ör. sipariş teslim alınınca) satış fiyatı bu marjla kendiliğinden güncellenir.</p>}

        <fieldset className="grid gap-3 border-t border-zinc-800 pt-4 sm:grid-cols-3">
          <legend className="mb-2 pt-4 text-sm font-bold">Stok</legend>
          <Field label="Tedarikçi">
            <select className="input" value={f.supplierId} onChange={on('supplierId')}>
              <option value="">Tedarikçi yok</option>
              {data.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          <Field label={part ? 'Stok miktarı' : 'Başlangıç stoku'}><input type="number" step="any" className="input" value={f.qty} onChange={on('qty')} /></Field>
          <Field label="Kritik seviye"><input type="number" min="0" step="any" className="input" value={f.min} onChange={on('min')} title="Stok bu sayıya inince uyarı verilir" /></Field>
        </fieldset>

        <Field label="Not" className="border-t border-zinc-800 pt-4"><textarea className="input min-h-16" value={f.note} onChange={on('note')} maxLength={1000} placeholder="ör. Raf yeri, uyumlu araçlar" /></Field>

        <div className="flex items-center justify-between gap-2">
          {part ? <button type="button" className="btn btn-sm text-zinc-500 hover:text-red-400" onClick={del}><Trash2 size={14} /> Sil</button> : <span />}
          <div className="flex gap-2">
            <button type="button" className="btn btn-ghost" onClick={onClose}>İptal</button>
            <button className="btn btn-primary">Parçayı kaydet</button>
          </div>
        </div>
      </form>
    </Modal>
  )
}

export default function Stock() {
  const { data, update, can } = useStore()
  const canWrite = can('stok.yaz')
  const [q, setQ] = useState('')
  const [tab, setTab] = useState('tum')
  const [form, setForm] = useState(null)

  const critical = data.stock.filter((s) => s.qty <= s.min)
  const query = q.trim().toLocaleLowerCase('tr')
  const list = (tab === 'kritik' ? critical : data.stock)
    .filter((s) => !query || `${s.code} ${s.name} ${s.brand || ''}`.toLocaleLowerCase('tr').includes(query))
    .sort((a, b) => a.name.localeCompare(b.name, 'tr'))
  const paged = usePaged(list)
  const value = data.stock.reduce((a, s) => a + Math.max(0, s.qty) * s.buy, 0)

  return (
    <>
      <PageHeader title="Yedek Parçalar" desc={`${data.stock.length} parça · stok değeri ${fmtTL(value)} (alış)`}>
        <Link to="/panel/tedarikciler" className="btn btn-ghost"><Truck size={16} /> Tedarikçiler</Link>
        {canWrite && <button className="btn btn-primary" onClick={() => setForm('yeni')}><Plus size={16} /> Yeni Parça</button>}
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Tabs value={tab} onChange={setTab} tabs={[['tum', 'Tümü', data.stock.length], ['kritik', 'Kritik stok', critical.length]]} />
      </div>

      <div className="card overflow-x-auto">
        <div className="border-b border-zinc-800 p-3">
          <div className="relative sm:w-80">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input className="input !pl-9" placeholder="Parça, kod, marka…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
        {list.length === 0 ? (
          <div className="p-5"><Empty>{query || tab === 'kritik' ? 'Eşleşen parça yok.' : 'Henüz parça yok.'}</Empty></div>
        ) : (
          <>
            <table className="w-full">
              <thead className="border-b border-zinc-800"><tr><th className="th">Parça</th><th className="th">Marka / Kod</th><th className="th text-right">Alış</th><th className="th text-right">Satış</th><th className="th text-center">Stok</th></tr></thead>
              <tbody className="divide-y divide-zinc-800">
                {paged.rows.map((s) => {
                  const crit = s.qty <= s.min
                  return (
                    <tr key={s.id} className={`${canWrite ? 'cursor-pointer hover:bg-zinc-800/40' : ''} ${crit ? 'bg-red-950/20' : ''}`} onClick={() => canWrite && setForm(s)}>
                      <td className="td font-medium">{s.name}{crit && <span className="ml-2 rounded bg-red-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-red-400">Kritik</span>}</td>
                      <td className="td text-zinc-400">{s.brand || '—'}{s.code && <div className="font-mono text-xs text-zinc-500">{s.code}</div>}</td>
                      <td className="td text-right tabular-nums text-zinc-400">{fmtTL(s.buy)}</td>
                      <td className="td text-right font-semibold tabular-nums">{fmtTL(s.sell)}{s.priceMode === 'marj' && <div className="text-[11px] font-normal text-zinc-500">%{s.margin} marj</div>}</td>
                      <td className="td" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-2">
                          {canWrite && <button className="rounded border border-zinc-700 p-1 hover:bg-zinc-800" onClick={() => update('stock', s.id, { qty: s.qty - 1 })} aria-label={`${s.name} stok azalt`}><Minus size={12} /></button>}
                          <span className={`min-w-14 text-center font-bold tabular-nums ${crit ? 'text-red-400' : ''}`}>{s.qty} <span className="text-xs font-normal text-zinc-500">{(s.unit || 'Adet').toLocaleLowerCase('tr')}</span></span>
                          {canWrite && <button className="rounded border border-zinc-700 p-1 hover:bg-zinc-800" onClick={() => update('stock', s.id, { qty: s.qty + 1 })} aria-label={`${s.name} stok artır`}><Plus size={12} /></button>}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <Pager {...paged} unit="parça" />
          </>
        )}
      </div>
      {form && <PartForm part={form === 'yeni' ? null : form} onClose={() => setForm(null)} />}
    </>
  )
}
