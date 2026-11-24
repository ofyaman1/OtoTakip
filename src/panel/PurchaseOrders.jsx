// Parça Siparişleri: parçacıya verilen siparişler, teslim alma (tamamı / kısmi) ve parçacıya ödeme
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Ban, PackageCheck, Pencil, Plus, Search, Trash2, TriangleAlert, Wallet } from 'lucide-react'
import { useStore } from '../store'
import { fmtDate, fmtTL, today } from '../utils'
import { PO_STATUS, isClosed } from '../config'
import { Badge, Empty, Field, Modal, PageHeader } from '../components/ui'
import { MethodPicker, Summary, Tabs } from '../components/Finance'
import Pager, { usePaged } from '../components/Pager'

const FREE = '__kayitsiz'
const NONE = ''
const money = (n) => Math.round(Number(n || 0) * 100) / 100
const supplierName = (p, maps) => (p.supplierId ? maps.supplier[p.supplierId]?.name : p.supplierName) || ''

// ---------- Yeni / düzenle ----------
function PoForm({ po, onClose, onSaved }) {
  const { data, maps, call } = useStore()
  const [f, setF] = useState(() => po
    ? {
        supplier: po.supplierId || (po.supplierName ? FREE : NONE), supplierName: po.supplierName || '', workOrderId: po.workOrderId || '',
        expectedDate: po.expectedDate || '', dueDate: po.dueDate || '', note: po.note || '',
        items: po.items.map((i) => ({ stockId: i.stockId || '', name: i.name, partNo: i.partNo || '', qty: i.qty, cost: i.cost })),
      }
    : { supplier: NONE, supplierName: '', workOrderId: '', expectedDate: '', dueDate: '', note: '', items: [{ stockId: '', name: '', partNo: '', qty: 1, cost: '' }] })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const setItem = (i, patch) => setF({ ...f, items: f.items.map((x, j) => (j === i ? { ...x, ...patch } : x)) })
  // Parça adı stok kartıyla birebir eşleşirse karta bağlanır (teslim alınınca stoğa girer)
  const setName = (i, name) => {
    const s = data.stock.find((x) => x.name.toLocaleLowerCase('tr') === name.trim().toLocaleLowerCase('tr'))
    const cur = f.items[i]
    setItem(i, { name, stockId: s?.id || '', partNo: cur.partNo || (s?.code ?? ''), cost: cur.cost === '' && s ? s.buy : cur.cost })
  }
  const fillCritical = () => {
    const have = new Set(f.items.map((i) => i.stockId))
    const add = data.stock.filter((s) => s.qty <= s.min && !have.has(s.id)).map((s) => ({ stockId: s.id, name: s.name, partNo: s.code || '', qty: Math.max(1, s.min * 2 - s.qty), cost: s.buy }))
    if (!add.length) return alert('Kritik seviyede olup listede bulunmayan parça yok.')
    setF({ ...f, items: [...f.items.filter((i) => i.name.trim()), ...add] })
  }
  const openWOs = data.workOrders.filter((w) => (!w.paid && !isClosed(maps.status, w.status)) || w.id === f.workOrderId).sort((a, b) => b.no - a.no)
  const total = f.items.reduce((a, i) => a + Number(i.qty || 0) * Number(i.cost || 0), 0)

  const save = async (e) => {
    e.preventDefault()
    const items = f.items.filter((i) => i.name.trim())
    if (!items.length) return alert('En az bir parça yazın.')
    const body = {
      supplierId: f.supplier !== NONE && f.supplier !== FREE ? f.supplier : null,
      supplierName: f.supplier === FREE ? f.supplierName : '',
      workOrderId: f.workOrderId || null, expectedDate: f.expectedDate || null, dueDate: f.dueDate || null, note: f.note,
      items: items.map((i) => ({ ...i, stockId: i.stockId || null })),
    }
    const r = po ? await call(`/purchase-orders/${po.id}`, { method: 'PATCH', body }) : await call('/purchase-orders', { method: 'POST', body })
    if (r) (onSaved || onClose)(r.id || po?.id)
  }

  return (
    <Modal open onClose={onClose} title={po ? `Sipariş #${po.no} · düzenle` : 'Yeni parça siparişi'} wide>
      <form onSubmit={save} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tedarikçi">
            <select className="input" value={f.supplier} onChange={set('supplier')}>
              <option value={NONE}>Henüz seçilmedi (fiyat soruluyor)</option>
              <option value={FREE}>Kayıtsız parçacı (isim yazın)</option>
              {data.suppliers.length > 0 && <optgroup label="Tedarikçiler">{data.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>}
            </select>
            {f.supplier === FREE && <input className="input mt-2" value={f.supplierName} onChange={set('supplierName')} placeholder="Parçacının adı" maxLength={120} required />}
          </Field>
          <Field label="İlgili iş emri">
            <select className="input" value={f.workOrderId} onChange={set('workOrderId')}>
              <option value="">Bağımsız (stok için)</option>
              {openWOs.map((w) => <option key={w.id} value={w.id}>#{w.no} · {maps.vehicle[w.vehicleId]?.plate} · {maps.customer[w.customerId]?.name}</option>)}
            </select>
          </Field>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="label !mb-0">Parçalar</span>
            <div className="flex gap-3">
              <button type="button" className="cursor-pointer text-xs text-zinc-400 hover:text-white" onClick={fillCritical}><TriangleAlert size={12} className="mr-1 inline" />Kritik stokları ekle</button>
              <button type="button" className="cursor-pointer text-xs font-semibold text-red-400 hover:text-red-300" onClick={() => setF({ ...f, items: [...f.items, { stockId: '', name: '', partNo: '', qty: 1, cost: '' }] })}><Plus size={12} className="mr-0.5 inline" />Parça ekle</button>
            </div>
          </div>
          <datalist id="po-stock">{data.stock.map((s) => <option key={s.id} value={s.name}>{s.code ? `${s.code} · ` : ''}stok {s.qty}</option>)}</datalist>
          <div className="space-y-2">
            {f.items.map((it, i) => (
              <div key={i} className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_5rem_7rem_auto]">
                <div className="col-span-2 sm:col-span-1">
                  <input className="input" list="po-stock" value={it.name} onChange={(e) => setName(i, e.target.value)} placeholder="Parça adı" maxLength={200} aria-label="Parça adı" />
                  {it.stockId && <span className="mt-0.5 block text-[11px] text-emerald-400">Stok kartına bağlı · gelince stoğa girer</span>}
                </div>
                <input className="input" value={it.partNo} onChange={(e) => setItem(i, { partNo: e.target.value })} placeholder="Parça no" maxLength={60} aria-label="Parça no" />
                <input type="number" min="0.01" step="any" className="input text-right" value={it.qty} onChange={(e) => setItem(i, { qty: e.target.value })} aria-label="Adet" required />
                <input type="number" min="0" step="0.01" className="input text-right" value={it.cost} onChange={(e) => setItem(i, { cost: e.target.value })} placeholder="Fiyat ₺" aria-label="Birim fiyat" />
                <button type="button" className="rounded p-2 text-zinc-500 hover:text-red-400 disabled:opacity-30" disabled={f.items.length === 1} onClick={() => setF({ ...f, items: f.items.filter((_, j) => j !== i) })} aria-label="Parçayı çıkar"><Trash2 size={15} /></button>
              </div>
            ))}
          </div>
          <div className="mt-2 text-right text-sm text-zinc-400">Toplam: <b className="text-lg text-white">{fmtTL(total)}</b></div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Beklenen teslim"><input type="date" className="input" value={f.expectedDate} onChange={set('expectedDate')} /></Field>
          <Field label="Ödeme vadesi"><input type="date" className="input" value={f.dueDate} onChange={set('dueDate')} /></Field>
        </div>
        <Field label="Not"><textarea className="input min-h-14" value={f.note} onChange={set('note')} maxLength={500} placeholder="Kurye getirecek, kargo takip no…" /></Field>
        <p className="text-xs text-zinc-500">Tedarikçi seçilmezse sipariş “Sipariş verilecek” listesinde bekler; fiyatı öğrenip tedarikçiyi seçince “Bekleniyor”a geçer.</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Vazgeç</button>
          <button className="btn btn-primary">{po ? 'Kaydet' : 'Siparişi kaydet'}</button>
        </div>
      </form>
    </Modal>
  )
}

// ---------- Teslim al ----------
function ReceiveModal({ po, onClose }) {
  const { call } = useStore()
  const left = (i) => money(i.qty - i.received)
  const [qty, setQty] = useState(() => Object.fromEntries(po.items.map((i) => [i.id, left(i)])))
  const [updateCost, setUpdateCost] = useState(true)
  const value = po.items.reduce((a, i) => a + Number(qty[i.id] || 0) * i.cost, 0)
  const save = async (e) => {
    e.preventDefault()
    if (await call(`/purchase-orders/${po.id}/receive`, { method: 'POST', body: { items: qty, updateCost } })) onClose()
  }
  return (
    <Modal open onClose={onClose} title={`Teslim al · Sipariş #${po.no}`}>
      <form onSubmit={save} className="space-y-4">
        <p className="text-sm text-zinc-400">Gelen adetleri girin. Eksik gelen parçalar siparişte “kısmi” olarak beklemeye devam eder.</p>
        <div className="divide-y divide-zinc-800 rounded-xl border border-zinc-800">
          {po.items.map((i) => (
            <div key={i.id} className="flex items-center gap-3 px-3 py-2 text-sm">
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{i.name}</div>
                <div className="text-xs text-zinc-500">Sipariş {i.qty} · gelen {i.received}{i.stockId ? ' · stoğa girer' : ''}</div>
              </div>
              <input type="number" min="0" max={left(i)} step="any" className="input !w-24 text-right" value={qty[i.id]} disabled={left(i) <= 0}
                onChange={(e) => setQty({ ...qty, [i.id]: e.target.value })} aria-label={`${i.name} gelen adet`} />
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between text-sm">
          <label className="flex items-center gap-2 text-xs text-zinc-400"><input type="checkbox" className="accent-red-600" checked={updateCost} onChange={(e) => setUpdateCost(e.target.checked)} /> Stok kartlarında alış fiyatını güncelle</label>
          <span>Gelen tutar: <b>{fmtTL(value)}</b></span>
        </div>
        {po.supplierId && <p className="text-xs text-zinc-500">Gelen tutar tedarikçiye borç olarak yazılır.</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Vazgeç</button>
          <button className="btn btn-primary"><PackageCheck size={16} /> Teslim al</button>
        </div>
      </form>
    </Modal>
  )
}

// ---------- Ödeme ----------
function PayModal({ po, onClose }) {
  const { call } = useStore()
  const max = money(po.total - po.paid)
  const [f, setF] = useState({ amount: po.debt > 0 ? po.debt : max, method: 'nakit', date: today() })
  const save = async (e) => {
    e.preventDefault()
    if (await call(`/purchase-orders/${po.id}/pay`, { method: 'POST', body: f })) onClose()
  }
  return (
    <Modal open onClose={onClose} title={`Ödeme · Sipariş #${po.no}`}>
      <form onSubmit={save} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tutar (₺)"><input type="number" min="0.01" max={max} step="0.01" className="input text-lg font-bold" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} required autoFocus /></Field>
          <Field label="Tarih"><input type="date" className="input" value={f.date} max={today()} onChange={(e) => setF({ ...f, date: e.target.value })} required /></Field>
        </div>
        <div><span className="label">Ödeme türü</span><MethodPicker value={f.method} onChange={(method) => setF({ ...f, method })} /></div>
        <p className="text-xs text-zinc-500">Tutar kasadan çıkar{po.supplierId ? ' ve tedarikçiye borcunuz düşer' : ''}. Bu sipariş için kalan: {fmtTL(max)}.</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Vazgeç</button>
          <button className="btn btn-primary"><Wallet size={16} /> Ödemeyi kaydet</button>
        </div>
      </form>
    </Modal>
  )
}

// ---------- Ayrıntı ----------
function PoDetail({ po, onClose }) {
  const { data, maps, call, can } = useStore()
  const [mode, setMode] = useState(null)
  const wo = po.workOrderId && maps.workOrder[po.workOrderId]
  const fresh = ['verilecek', 'siparis'].includes(po.status)
  const payments = data.cash.filter((c) => c.poId === po.id)
  const cancel = async () => { if (confirm('Sipariş iptal edilsin mi?') && (await call(`/purchase-orders/${po.id}/cancel`, { method: 'POST' }))) onClose() }
  const late = (d) => d && d < today()

  return (
    <Modal open onClose={onClose} title={`Parça siparişi #${po.no}`} wide>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Badge map={PO_STATUS} value={po.status} />
        {po.debt > 0.005 && <span className="rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-300 ring-1 ring-inset ring-amber-500/30">Borç {fmtTL(po.debt)}</span>}
        <span className="text-zinc-500">{fmtDate(po.createdAt, { day: 'numeric', month: 'long', year: 'numeric' })}</span>
      </div>
      <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <div><dt className="text-xs text-zinc-500">Tedarikçi</dt><dd>{supplierName(po, maps) || <span className="text-zinc-500">Henüz seçilmedi</span>}{po.supplierName && <span className="ml-1 text-xs text-zinc-500">(kayıtsız)</span>}</dd></div>
        <div><dt className="text-xs text-zinc-500">İlgili iş emri</dt><dd>{wo ? <Link to={`/panel/is-emirleri?ac=${wo.id}`} className="hover:text-red-400 hover:underline">#{wo.no} · {maps.vehicle[wo.vehicleId]?.plate} · {maps.customer[wo.customerId]?.name}</Link> : 'Bağımsız (stok için)'}</dd></div>
        <div><dt className="text-xs text-zinc-500">Beklenen teslim</dt><dd className={fresh && late(po.expectedDate) ? 'font-semibold text-red-400' : ''}>{po.expectedDate ? fmtDate(po.expectedDate, { day: 'numeric', month: 'long' }) : '—'}{po.receivedAt && <span className="ml-2 text-xs text-zinc-500">son teslim {fmtDate(po.receivedAt)}</span>}</dd></div>
        <div><dt className="text-xs text-zinc-500">Ödeme vadesi</dt><dd className={po.debt > 0.005 && late(po.dueDate) ? 'font-semibold text-red-400' : ''}>{po.dueDate ? fmtDate(po.dueDate, { day: 'numeric', month: 'long', year: 'numeric' }) : '—'}</dd></div>
        {po.note && <div className="sm:col-span-2"><dt className="text-xs text-zinc-500">Not</dt><dd className="text-zinc-300">{po.note}</dd></div>}
      </dl>

      <div className="mt-4 overflow-x-auto rounded-xl border border-zinc-800">
        <table className="w-full">
          <thead className="bg-zinc-950/60"><tr><th className="th">Parça</th><th className="th">Parça no</th><th className="th text-right">Adet</th><th className="th text-right">Gelen</th><th className="th text-right">Fiyat</th><th className="th text-right">Tutar</th></tr></thead>
          <tbody className="divide-y divide-zinc-800">
            {po.items.map((i) => (
              <tr key={i.id}>
                <td className="td">{i.name}{i.stockId && <span className="ml-2 text-[10px] text-emerald-400">stok</span>}</td>
                <td className="td font-mono text-xs text-zinc-400">{i.partNo || '—'}</td>
                <td className="td text-right tabular-nums">{i.qty}</td>
                <td className={`td text-right tabular-nums ${i.received >= i.qty ? 'text-emerald-400' : i.received > 0 ? 'text-sky-400' : 'text-zinc-500'}`}>{i.received}</td>
                <td className="td text-right tabular-nums">{fmtTL(i.cost)}</td>
                <td className="td text-right font-semibold tabular-nums">{fmtTL(i.qty * i.cost)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4">
        <Summary items={[
          { label: 'Sipariş tutarı', value: fmtTL(po.total) },
          { label: 'Gelen parça', value: fmtTL(po.received) },
          { label: 'Ödenen', value: fmtTL(po.paid) },
          { label: 'Kalan borç', value: fmtTL(po.debt), tone: po.debt > 0.005 ? 'bad' : 'good' },
        ]} />
      </div>
      {payments.length > 0 && (
        <div className="mt-3 text-xs text-zinc-500">Ödemeler: {payments.map((c) => `${fmtDate(c.date)} ${fmtTL(c.amount)}`).join(' · ')}</div>
      )}

      {po.status !== 'iptal' && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 pt-4">
          <div className="flex gap-2">
            {fresh && can('stok.yaz') && <button className="btn btn-sm text-zinc-500 hover:text-red-400" onClick={cancel}><Ban size={14} /> İptal et</button>}
          </div>
          <div className="flex flex-wrap gap-2">
            {can('stok.yaz') && <button className="btn btn-ghost" onClick={() => setMode('edit')}><Pencil size={15} /> {fresh ? 'Düzenle' : 'Not / tarih'}</button>}
            {can('kasa.yaz') && po.status !== 'verilecek' && po.total - po.paid > 0.005 && <button className="btn btn-ghost" onClick={() => setMode('pay')}><Wallet size={15} /> Ödeme yap</button>}
            {can('stok.yaz') && ['siparis', 'kismi'].includes(po.status) && <button className="btn btn-primary" onClick={() => setMode('receive')}><PackageCheck size={16} /> Teslim al</button>}
          </div>
        </div>
      )}
      {mode === 'edit' && (fresh ? <PoForm po={po} onClose={() => setMode(null)} /> : <PoMetaForm po={po} onClose={() => setMode(null)} />)}
      {mode === 'receive' && <ReceiveModal po={po} onClose={() => setMode(null)} />}
      {mode === 'pay' && <PayModal po={po} onClose={() => setMode(null)} />}
    </Modal>
  )
}

// Parçası gelmiş siparişte yalnızca tarih ve not değişir
function PoMetaForm({ po, onClose }) {
  const { call } = useStore()
  const [f, setF] = useState({ expectedDate: po.expectedDate || '', dueDate: po.dueDate || '', note: po.note || '' })
  const save = async (e) => {
    e.preventDefault()
    if (await call(`/purchase-orders/${po.id}`, { method: 'PATCH', body: { expectedDate: f.expectedDate || null, dueDate: f.dueDate || null, note: f.note } })) onClose()
  }
  return (
    <Modal open onClose={onClose} title={`Sipariş #${po.no}`}>
      <form onSubmit={save} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Beklenen teslim"><input type="date" className="input" value={f.expectedDate} onChange={(e) => setF({ ...f, expectedDate: e.target.value })} /></Field>
          <Field label="Ödeme vadesi"><input type="date" className="input" value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} /></Field>
        </div>
        <Field label="Not"><textarea className="input min-h-14" value={f.note} maxLength={500} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Vazgeç</button>
          <button className="btn btn-primary">Kaydet</button>
        </div>
      </form>
    </Modal>
  )
}

const TABS = [
  ['tum', 'Tümü', () => true],
  ['verilecek', 'Sipariş verilecek', (p) => p.status === 'verilecek'],
  ['siparis', 'Bekleniyor', (p) => p.status === 'siparis'],
  ['kismi', 'Kısmi gelen', (p) => p.status === 'kismi'],
  ['teslim', 'Teslim alındı', (p) => p.status === 'teslim'],
  ['borc', 'Borcu açık', (p) => p.debt > 0.005],
]

export default function PurchaseOrders() {
  const { data, maps, can } = useStore()
  const [params, setParams] = useSearchParams()
  const open = params.get('ac')
  const setOpen = (v) => setParams(v ? { ac: v } : {})
  const [tab, setTab] = useState('tum')
  const [q, setQ] = useState('')
  useEffect(() => { if (open && open !== 'yeni' && !data.purchaseOrders.some((p) => p.id === open)) setOpen(null) }, [open, data.purchaseOrders]) // eslint-disable-line react-hooks/exhaustive-deps

  const pos = data.purchaseOrders
  const count = (k) => pos.filter(TABS.find((t) => t[0] === k)[2]).length
  const debt = pos.reduce((a, p) => a + p.debt, 0)
  const month = today().slice(0, 7)
  const boughtMonth = data.cariMoves.filter((m) => m.partyType === 'supplier' && m.direction === 'credit' && m.refType === 'purchase_order' && m.date.startsWith(month)).reduce((a, m) => a + m.amount, 0)
    + pos.filter((p) => !p.supplierId && p.receivedAt?.startsWith(month)).reduce((a, p) => a + p.received, 0)
  const paidMonth = data.cash.filter((c) => c.category === 'Tedarikçi ödemesi' && c.date.startsWith(month)).reduce((a, c) => a + c.amount, 0)
  const critical = data.stock.filter((s) => s.qty <= s.min).length

  const query = q.trim().toLocaleLowerCase('tr')
  const text = (p) => {
    const wo = p.workOrderId && maps.workOrder[p.workOrderId]
    return `#${p.no} ${supplierName(p, maps)} ${p.items.map((i) => `${i.name} ${i.partNo || ''}`).join(' ')} ${wo ? `${maps.vehicle[wo.vehicleId]?.plate} ${maps.customer[wo.customerId]?.name}` : ''}`.toLocaleLowerCase('tr')
  }
  const list = pos.filter(TABS.find((t) => t[0] === tab)[2]).filter((p) => !query || text(p).includes(query)).sort((a, b) => b.no - a.no)
  const paged = usePaged(list)
  const current = open && open !== 'yeni' && pos.find((p) => p.id === open)

  return (
    <>
      <PageHeader title="Parça Siparişleri" desc="Parçacıdan istenen parçalar, gelişleri ve ödemeleri">
        {can('stok.yaz') && <button className="btn btn-primary" onClick={() => setOpen('yeni')}><Plus size={16} /> Yeni Sipariş</button>}
      </PageHeader>

      <Summary items={[
        { label: 'Bekleniyor', value: count('siparis'), hint: count('verilecek') ? `${count('verilecek')} sipariş verilecek` : null },
        { label: 'Kısmi gelen', value: count('kismi') },
        { label: 'Teslim alındı', value: count('teslim') },
        { label: 'Parçacıya borç', value: fmtTL(debt), hint: `Bu ay alınan ${fmtTL(boughtMonth)} · ödenen ${fmtTL(paidMonth)}`, tone: debt > 0.005 ? 'bad' : null },
      ]} />

      {critical > 0 && can('stok.yaz') && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-2.5 text-sm text-amber-200">
          <TriangleAlert size={16} /> {critical} parça kritik seviyede. Yeni siparişte “Kritik stokları ekle” ile tek tıkla ekleyebilirsiniz.
        </div>
      )}

      <Tabs className="mb-4 mt-6" value={tab} onChange={setTab} tabs={TABS.map(([k, l]) => [k, l, k === 'tum' ? pos.length : count(k)])} />

      <div className="card overflow-x-auto">
        <div className="border-b border-zinc-800 p-3">
          <div className="relative sm:w-80">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input className="input !pl-9" placeholder="Plaka, parça, sipariş no…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
        {list.length === 0 ? (
          <div className="p-5"><Empty>{query || tab !== 'tum' ? 'Eşleşen sipariş yok.' : 'Henüz parça siparişi yok.'}</Empty></div>
        ) : (
          <>
            <table className="w-full">
              <thead className="border-b border-zinc-800"><tr><th className="th">Sipariş</th><th className="th">Araç / Müşteri</th><th className="th">Tedarikçi</th><th className="th">Parçalar</th><th className="th">Teslimat</th><th className="th text-right">Tutar / Vade</th></tr></thead>
              <tbody className="divide-y divide-zinc-800">
                {paged.rows.map((p) => {
                  const wo = p.workOrderId && maps.workOrder[p.workOrderId]
                  const waiting = ['siparis', 'kismi'].includes(p.status)
                  const late = waiting && p.expectedDate && p.expectedDate < today()
                  const overdue = p.debt > 0.005 && p.dueDate && p.dueDate < today()
                  return (
                    <tr key={p.id} className={`cursor-pointer hover:bg-zinc-800/40 ${p.status === 'iptal' ? 'opacity-50' : ''}`} onClick={() => setOpen(p.id)}>
                      <td className="td"><div className="font-mono text-zinc-300">#{p.no}</div><div className="text-xs text-zinc-500">{fmtDate(p.createdAt)}</div></td>
                      <td className="td">{wo ? <><span className="plate">{maps.vehicle[wo.vehicleId]?.plate}</span><div className="mt-0.5 text-xs text-zinc-500">{maps.customer[wo.customerId]?.name}</div></> : <span className="text-xs text-zinc-500">Stok için</span>}</td>
                      <td className="td">{supplierName(p, maps) || <span className="text-zinc-500">Seçilmedi</span>}</td>
                      <td className="td max-w-64"><div className="truncate text-zinc-300">{p.items.map((i) => `${i.name} ×${i.qty}`).join(', ')}</div></td>
                      <td className="td">
                        <Badge map={PO_STATUS} value={p.status} />
                        {waiting && p.expectedDate && <div className={`mt-1 text-xs ${late ? 'font-semibold text-red-400' : 'text-zinc-500'}`}>{fmtDate(p.expectedDate)}{late && ' · gecikti'}</div>}
                      </td>
                      <td className="td text-right">
                        <div className="font-semibold tabular-nums">{fmtTL(p.total)}</div>
                        {p.debt > 0.005 ? <div className={`text-xs ${overdue ? 'font-semibold text-red-400' : 'text-amber-300'}`}>Borç {fmtTL(p.debt)}{p.dueDate && ` · ${fmtDate(p.dueDate)}`}</div>
                          : p.received > 0 && p.paid >= p.received - 0.005 ? <div className="text-xs text-emerald-400">Ödendi</div>
                          : p.dueDate ? <div className="text-xs text-zinc-500">Vade {fmtDate(p.dueDate)}</div> : null}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <Pager {...paged} unit="sipariş" />
          </>
        )}
      </div>
      {open === 'yeni' && <PoForm onClose={() => setOpen(null)} onSaved={(id) => setOpen(id || null)} />}
      {current && <PoDetail key={current.id} po={current} onClose={() => setOpen(null)} />}
    </>
  )
}
