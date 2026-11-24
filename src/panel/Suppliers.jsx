// Tedarikçiler: parça alınan firmalar ve onlara olan borcumuz
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Pencil, Phone, Plus, Search, Trash2, Wallet } from 'lucide-react'
import { useStore } from '../store'
import { fmtDate, fmtTL, today } from '../utils'
import { PAY_METHODS, PO_STATUS } from '../config'
import { Badge, Empty, Field, Modal, PageHeader } from '../components/ui'
import { MethodPicker, Summary, Tabs, near0 } from '../components/Finance'
import Pager, { usePaged } from '../components/Pager'

const blank = { name: '', taxNo: '', address: '', contact: '', phone: '', email: '', note: '' }

// Tedarikçiye borcumuz: alınan parçalar (credit) − yapılan ödemeler (debit). >0 ise borçluyuz.
export const supplierDebt = (moves, id) => moves.filter((m) => m.partyType === 'supplier' && m.partyId === id).reduce((a, m) => a + (m.direction === 'credit' ? m.amount : -m.amount), 0)

function SupplierForm({ supplier, onClose }) {
  const { add, update } = useStore()
  const [f, setF] = useState(() => ({ ...blank, ...(supplier || {}) }))
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const save = async (e) => {
    e.preventDefault()
    const body = Object.fromEntries(Object.keys(blank).map((k) => [k, f[k] || '']))
    if (await (supplier ? update('suppliers', supplier.id, body) : add('suppliers', body))) onClose()
  }
  return (
    <Modal open onClose={onClose} title={supplier ? 'Tedarikçiyi düzenle' : 'Yeni tedarikçi'} wide>
      <form onSubmit={save} className="space-y-5">
        <fieldset className="space-y-3">
          <legend className="mb-2 text-sm font-bold">Firma</legend>
          <Field label="Firma adı *"><input className="input" value={f.name} onChange={on('name')} required maxLength={120} autoFocus /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Vergi numarası"><input className="input font-mono" value={f.taxNo} onChange={on('taxNo')} pattern="\d{10,11}" maxLength={11} inputMode="numeric" /></Field>
            <Field label="Adres"><input className="input" value={f.address} onChange={on('address')} maxLength={300} /></Field>
          </div>
        </fieldset>
        <fieldset className="space-y-3 border-t border-zinc-800 pt-4">
          <legend className="mb-2 pt-4 text-sm font-bold">İletişim</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Yetkili kişi"><input className="input" value={f.contact} onChange={on('contact')} maxLength={80} /></Field>
            <Field label="Telefon"><input type="tel" className="input" value={f.phone} onChange={on('phone')} maxLength={30} placeholder="05xx xxx xx xx" /></Field>
            <Field label="E-posta"><input type="email" className="input" value={f.email} onChange={on('email')} maxLength={120} /></Field>
          </div>
        </fieldset>
        <Field label="Not" className="border-t border-zinc-800 pt-4"><textarea className="input min-h-16" value={f.note} onChange={on('note')} maxLength={1000} placeholder="ör. Çalışma koşulları, vade, iskonto" /></Field>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>İptal</button>
          <button className="btn btn-primary">Tedarikçiyi kaydet</button>
        </div>
      </form>
    </Modal>
  )
}

// Ödeme yap / borç ekle
function SupplierMoveModal({ supplier, kind, owed, onClose }) {
  const { call } = useStore()
  const [f, setF] = useState({ amount: kind === 'odeme' && owed > 0.005 ? Math.round(owed * 100) / 100 : '', date: today(), method: 'nakit', desc: '' })
  const save = async (e) => {
    e.preventDefault()
    if (await call('/cari/moves', { method: 'POST', body: { partyType: 'supplier', partyId: supplier.id, kind, ...f } })) onClose()
  }
  return (
    <Modal open onClose={onClose} title={`${kind === 'odeme' ? 'Ödeme yap' : 'Borç ekle'} · ${supplier.name}`}>
      <form onSubmit={save} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tutar (₺) *"><input type="number" min="0.01" step="0.01" className="input text-lg font-bold" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} required autoFocus /></Field>
          <Field label="Tarih"><input type="date" className="input" value={f.date} max={today()} onChange={(e) => setF({ ...f, date: e.target.value })} required /></Field>
        </div>
        {kind === 'odeme' && <div><span className="label">Ödeme türü</span><MethodPicker value={f.method} onChange={(method) => setF({ ...f, method })} /></div>}
        <Field label="Not"><input className="input" value={f.desc} maxLength={200} onChange={(e) => setF({ ...f, desc: e.target.value })} placeholder={kind === 'odeme' ? '' : 'ör. Açılış borcu'} /></Field>
        <p className="text-xs text-zinc-500">{kind === 'odeme' ? 'Tutar kasadan çıkar, borcunuz düşer. Ödeme en eski açık siparişlerden başlayarak kapatılır.' : 'Sisteme girmeden önceki borcunuz için kullanın. Siparişten gelen parçaların borcu otomatik yazılır.'}</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Vazgeç</button>
          <button className="btn btn-primary">Kaydet</button>
        </div>
      </form>
    </Modal>
  )
}

function SupplierDetail({ supplier, onClose }) {
  const { data, can, call, remove } = useStore()
  const [tab, setTab] = useState('hesap')
  const [edit, setEdit] = useState(false)
  const [move, setMove] = useState(null)
  const moves = data.cariMoves.filter((m) => m.partyType === 'supplier' && m.partyId === supplier.id)
  const owed = supplierDebt(data.cariMoves, supplier.id)
  const bought = moves.filter((m) => m.direction === 'credit').reduce((a, m) => a + m.amount, 0)
  const paid = moves.filter((m) => m.direction === 'debit').reduce((a, m) => a + m.amount, 0)
  const pos = data.purchaseOrders.filter((p) => p.supplierId === supplier.id).sort((a, b) => b.no - a.no)
  const del = async () => { if (confirm(`${supplier.name} silinsin mi?`) && (await remove('suppliers', supplier.id))) onClose() }
  const delMove = (m) => confirm(`Bu hareket silinsin mi?${m.cashId ? ' Kasadaki kaydı da silinir.' : ''}`) && call(`/cari/moves/${m.id}`, { method: 'DELETE' })

  return (
    <Modal open onClose={onClose} title={supplier.name} wide>
      <div className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-zinc-400">
        {supplier.contact && <span>Yetkili: <b className="text-zinc-200">{supplier.contact}</b></span>}
        {supplier.phone && <a href={`tel:${supplier.phone}`} className="inline-flex items-center gap-1 hover:text-white"><Phone size={13} /> {supplier.phone}</a>}
        {supplier.email && <span>{supplier.email}</span>}
        {supplier.taxNo && <span>VN: {supplier.taxNo}</span>}
      </div>
      {can('cari') && (
        <>
          <Summary items={[
            { label: 'Alınan parça', value: fmtTL(bought) },
            { label: 'Ödenen', value: fmtTL(paid) },
            { label: 'Borcumuz', value: fmtTL(Math.max(0, owed)), hint: owed < -0.005 ? `Fazla ödeme: ${fmtTL(-owed)}` : null, tone: owed > 0.005 ? 'bad' : 'good' },
          ]} />
          <div className="mt-4 flex flex-wrap gap-2">
            {can('kasa.yaz') && <button className="btn btn-primary btn-sm" onClick={() => setMove('odeme')}><Wallet size={14} /> Ödeme yap</button>}
            <button className="btn btn-ghost btn-sm" onClick={() => setMove('borc')}><Plus size={14} /> Borç ekle</button>
            {can('stok.yaz') && <button className="btn btn-ghost btn-sm" onClick={() => setEdit(true)}><Pencil size={14} /> Düzenle</button>}
            {can('stok.yaz') && <button className="btn btn-sm ml-auto text-zinc-500 hover:text-red-400" onClick={del}><Trash2 size={14} /> Sil</button>}
          </div>
        </>
      )}
      {!can('cari') && can('stok.yaz') && <button className="btn btn-ghost btn-sm" onClick={() => setEdit(true)}><Pencil size={14} /> Düzenle</button>}

      <Tabs className="mt-5" value={tab} onChange={setTab} tabs={[...(can('cari') ? [['hesap', 'Hesap hareketleri', moves.length]] : []), ['siparis', 'Siparişler', pos.length]]} />
      <div className="mt-3 max-h-80 overflow-auto rounded-xl border border-zinc-800">
        {tab === 'hesap' && can('cari') ? (
          moves.length === 0 ? <div className="p-5"><Empty>Hareket yok.</Empty></div> : (
            <table className="w-full">
              <thead className="sticky top-0 bg-zinc-900"><tr><th className="th">Tarih</th><th className="th">Açıklama</th><th className="th text-right">Alınan</th><th className="th text-right">Ödenen</th><th className="th" /></tr></thead>
              <tbody className="divide-y divide-zinc-800">
                {[...moves].reverse().map((m) => (
                  <tr key={m.id}>
                    <td className="td whitespace-nowrap text-zinc-400">{fmtDate(m.date, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                    <td className="td">{m.refType === 'purchase_order' ? <Link to={`/panel/siparisler?ac=${m.refId}`} className="hover:text-red-400 hover:underline">{m.desc}</Link> : m.desc}
                      {m.cashId && data.cash.find((c) => c.id === m.cashId) && <span className="ml-2 text-xs text-zinc-500">{PAY_METHODS[data.cash.find((c) => c.id === m.cashId).method || 'nakit']}</span>}</td>
                    <td className="td text-right tabular-nums">{m.direction === 'credit' ? fmtTL(m.amount) : ''}</td>
                    <td className="td text-right tabular-nums text-emerald-400">{m.direction === 'debit' ? fmtTL(m.amount) : ''}</td>
                    <td className="td w-10 text-right">{m.refType === 'manual' && (!m.cashId || can('kasa.yaz')) && <button className="rounded p-1 text-zinc-600 hover:text-red-400" onClick={() => delMove(m)} aria-label="Hareketi sil"><Trash2 size={15} /></button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : (
          pos.length === 0 ? <div className="p-5"><Empty>Bu tedarikçiye henüz sipariş verilmedi.</Empty></div> : (
            <div className="divide-y divide-zinc-800">
              {pos.map((p) => (
                <Link key={p.id} to={`/panel/siparisler?ac=${p.id}`} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-zinc-800/50">
                  <span className="font-mono text-xs text-zinc-500">#{p.no}</span>
                  <span className="text-xs text-zinc-500">{fmtDate(p.createdAt)}</span>
                  <span className="flex-1 truncate text-zinc-300">{p.items.map((i) => i.name).join(', ')}</span>
                  <Badge map={PO_STATUS} value={p.status} />
                  <span className="w-24 text-right">{fmtTL(p.total)}</span>
                </Link>
              ))}
            </div>
          )
        )}
      </div>
      {edit && <SupplierForm supplier={supplier} onClose={() => setEdit(false)} />}
      {move && <SupplierMoveModal supplier={supplier} kind={move} owed={owed} onClose={() => setMove(null)} />}
    </Modal>
  )
}

export default function Suppliers() {
  const { data, can } = useStore()
  const [params, setParams] = useSearchParams()
  const open = params.get('ac')
  const [adding, setAdding] = useState(false)
  const [q, setQ] = useState('')
  const showMoney = can('cari')
  const debtOf = (id) => supplierDebt(data.cariMoves, id)
  const lastPay = (id) => data.cariMoves.filter((m) => m.partyType === 'supplier' && m.partyId === id && m.direction === 'debit').reduce((a, m) => (m.date > a ? m.date : a), '')
  const totalDebt = data.suppliers.reduce((a, s) => a + Math.max(0, debtOf(s.id)), 0)
  const owing = data.suppliers.filter((s) => debtOf(s.id) > 0.005).length

  const query = q.trim().toLocaleLowerCase('tr')
  const list = data.suppliers
    .filter((s) => !query || `${s.name} ${s.contact || ''} ${s.phone || ''}`.toLocaleLowerCase('tr').includes(query))
    .sort((a, b) => debtOf(b.id) - debtOf(a.id) || a.name.localeCompare(b.name, 'tr'))
  const paged = usePaged(list)
  const supplier = open && data.suppliers.find((s) => s.id === open)

  return (
    <>
      <PageHeader title="Tedarikçiler" desc="Parça aldığınız firmalar ve onlara borcunuz">
        {can('stok.yaz') && <button className="btn btn-primary" onClick={() => setAdding(true)}><Plus size={16} /> Yeni Tedarikçi</button>}
      </PageHeader>
      {showMoney && (
        <div className="mb-6">
          <Summary items={[
            { label: 'Toplam borcumuz', value: fmtTL(totalDebt), tone: totalDebt > 0.005 ? 'bad' : null },
            { label: 'Borçlu olduğumuz', value: `${owing} tedarikçi` },
          ]} />
        </div>
      )}
      <div className="card overflow-x-auto">
        <div className="border-b border-zinc-800 p-3">
          <div className="relative sm:w-80">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input className="input !pl-9" placeholder="Firma adı, yetkili, telefon…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
        {list.length === 0 ? <div className="p-5"><Empty>{query ? 'Eşleşen tedarikçi yok.' : 'Henüz tedarikçi yok.'}</Empty></div> : (
          <>
            <table className="w-full">
              <thead className="border-b border-zinc-800"><tr><th className="th">Firma</th><th className="th">Yetkili</th><th className="th">Telefon</th>{showMoney && <><th className="th">Son ödeme</th><th className="th text-right">Bakiye</th></>}</tr></thead>
              <tbody className="divide-y divide-zinc-800">
                {paged.rows.map((s) => {
                  const d = debtOf(s.id)
                  const lp = showMoney && lastPay(s.id)
                  return (
                    <tr key={s.id} className="cursor-pointer hover:bg-zinc-800/40" onClick={() => setParams({ ac: s.id })}>
                      <td className="td font-medium">{s.name}</td>
                      <td className="td text-zinc-400">{s.contact || '—'}</td>
                      <td className="td text-zinc-400">{s.phone || '—'}</td>
                      {showMoney && <>
                        <td className="td text-zinc-400">{lp ? fmtDate(lp, { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}</td>
                        <td className={`td text-right font-bold tabular-nums ${d > 0.005 ? 'text-amber-300' : 'text-zinc-500'}`}>{near0(d) ? '—' : d > 0 ? fmtTL(d) : `+${fmtTL(-d)}`}</td>
                      </>}
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <Pager {...paged} unit="tedarikçi" />
          </>
        )}
      </div>
      {adding && <SupplierForm onClose={() => setAdding(false)} />}
      {supplier && <SupplierDetail supplier={supplier} onClose={() => setParams({})} />}
    </>
  )
}
