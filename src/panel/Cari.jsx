// Cari: müşterilerin veresiye borçları ve tahsilatları. (Tedarikçi borçları Tedarikçiler ekranındadır.)
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { MessageCircle, Plus, Search, Trash2 } from 'lucide-react'
import { useStore } from '../store'
import { fmtDate, fmtTL, today } from '../utils'
import { PAY_METHODS } from '../config'
import { sendWhatsApp } from '../messages'
import { Empty, Field, Modal, PageHeader } from '../components/ui'
import { MethodPicker, Summary, Tabs, near0 } from '../components/Finance'
import Pager, { usePaged } from '../components/Pager'

const isCredit = (m) => m.direction === 'credit'

// Tahsilat ya da borç ekleme. customerId verilirse müşteri seçimi gizlenir.
export function CariMoveModal({ customerId, initialKind = 'tahsilat', onClose }) {
  const { data, call, can } = useStore()
  const canCash = can('kasa.yaz')
  const [f, setF] = useState({ customerId: customerId || '', kind: canCash ? initialKind : 'borc', date: today(), amount: '', method: 'nakit', desc: '' })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const customers = [...data.customers].sort((a, b) => a.name.localeCompare(b.name, 'tr'))
  const save = async (e) => {
    e.preventDefault()
    if (!f.customerId) return alert('Müşteri seçin.')
    const body = { partyType: 'customer', partyId: f.customerId, kind: f.kind, amount: f.amount, date: f.date, desc: f.desc, method: f.method }
    if (await call('/cari/moves', { method: 'POST', body })) onClose()
  }
  const name = customerId && data.customers.find((c) => c.id === customerId)?.name
  return (
    <Modal open onClose={onClose} title={name ? `Cari hareket · ${name}` : 'Yeni cari hareket'}>
      <form onSubmit={save} className="space-y-4">
        {!customerId && (
          <Field label="Müşteri *">
            <select className="input" value={f.customerId} onChange={set('customerId')} required autoFocus>
              <option value="">Müşteri seçin</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ''}</option>)}
            </select>
          </Field>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Hareket türü">
            <select className="input" value={f.kind} onChange={set('kind')}>
              {canCash && <option value="tahsilat">Tahsilat (müşteriden alınan)</option>}
              <option value="borc">Borç (müşteriye yazılan)</option>
            </select>
          </Field>
          <Field label="İşlem tarihi *"><input type="date" className="input" value={f.date} max={today()} onChange={set('date')} required /></Field>
        </div>
        <Field label="Tutar (₺) *"><input type="number" min="0.01" step="0.01" className="input text-lg font-bold" value={f.amount} onChange={set('amount')} required autoFocus={!!customerId} /></Field>
        {f.kind === 'tahsilat' && (
          <div>
            <span className="label">Ödeme türü</span>
            <MethodPicker value={f.method} onChange={(method) => setF({ ...f, method })} />
          </div>
        )}
        <Field label="Not"><input className="input" value={f.desc} maxLength={200} onChange={set('desc')} placeholder={f.kind === 'borc' ? 'ör. Açılış bakiyesi, lastik satışı' : 'ör. Kasım ödemesi'} /></Field>
        <p className="text-xs text-zinc-500">
          {f.kind === 'tahsilat' ? 'Müşterinin borcu düşer ve tutar kasaya girer.' : 'Müşterinin borcu artar; kasaya giriş olmaz. İş emrini “Veresiye” tahsil ettiğinizde borç otomatik yazılır, buradan ayrıca girmeyin.'}
        </p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Vazgeç</button>
          <button className="btn btn-primary">{f.kind === 'tahsilat' ? 'Tahsilatı kaydet' : 'Borcu kaydet'}</button>
        </div>
      </form>
    </Modal>
  )
}

function MoveRow({ m, showCustomer }) {
  const { maps, call, can } = useStore()
  const ref = m.refType === 'work_order' ? `/panel/is-emirleri?ac=${m.refId}` : null
  const del = () => confirm(`Bu hareket silinsin mi?${m.cashId ? ' Kasadaki kaydı da silinir.' : ''}`) && call(`/cari/moves/${m.id}`, { method: 'DELETE' })
  const method = m.cashId && maps.cash?.[m.cashId]?.method
  return (
    <tr>
      <td className="td whitespace-nowrap text-zinc-400">{fmtDate(m.date, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
      {showCustomer && <td className="td font-medium">{maps.customer[m.partyId]?.name || '—'}</td>}
      <td className="td">
        <span className={`rounded px-1.5 py-0.5 text-xs font-semibold ${isCredit(m) ? 'bg-emerald-500/10 text-emerald-400' : 'bg-amber-500/10 text-amber-300'}`}>{isCredit(m) ? 'Tahsilat' : 'Borç'}</span>
        {method && <span className="ml-2 text-xs text-zinc-500">{PAY_METHODS[method]}</span>}
      </td>
      <td className="td text-zinc-300">{ref ? <Link to={ref} className="hover:text-red-400 hover:underline">{m.desc}</Link> : m.desc}</td>
      <td className={`td text-right font-semibold tabular-nums ${isCredit(m) ? 'text-emerald-400' : ''}`}>{isCredit(m) ? '−' : '+'}{fmtTL(m.amount)}</td>
      <td className="td w-10 text-right">
        {m.refType === 'manual' && (!m.cashId || can('kasa.yaz')) && <button className="rounded p-1 text-zinc-600 hover:text-red-400" onClick={del} aria-label="Hareketi sil"><Trash2 size={15} /></button>}
      </td>
    </tr>
  )
}

function Statement({ customer, onClose }) {
  const { data, can } = useStore()
  const [add, setAdd] = useState(null)
  const moves = data.cariMoves.filter((m) => m.partyType === 'customer' && m.partyId === customer.id)
  const debt = moves.filter((m) => !isCredit(m)).reduce((a, m) => a + m.amount, 0)
  const paid = moves.filter(isCredit).reduce((a, m) => a + m.amount, 0)
  const bal = debt - paid
  const remind = () => sendWhatsApp({
    phone: customer.phone, customerId: customer.id, kind: 'diger',
    text: `Sayın ${customer.name},\nServisimizdeki açık hesap bakiyeniz ${fmtTL(bal)}'dir. Ödeme ve bilgi için bize ulaşabilirsiniz.\n${data.shop.name}`,
  })
  return (
    <Modal open onClose={onClose} title={customer.name} wide>
      <Summary items={[
        { label: 'Borç', value: fmtTL(debt) },
        { label: 'Tahsilat', value: fmtTL(paid) },
        { label: 'Bakiye', value: fmtTL(Math.abs(bal)), hint: near0(bal) ? 'Hesap kapalı' : bal > 0 ? 'Müşteri borçlu' : 'Fazla ödeme (müşteri alacaklı)', tone: bal > 0.005 ? 'bad' : 'good' },
      ]} />
      <div className="mt-4 flex flex-wrap gap-2">
        {can('kasa.yaz') && <button className="btn btn-primary btn-sm" onClick={() => setAdd('tahsilat')}><Plus size={14} /> Tahsilat al</button>}
        <button className="btn btn-ghost btn-sm" onClick={() => setAdd('borc')}><Plus size={14} /> Borç yaz</button>
        {bal > 0.005 && customer.phone?.length > 3 && <button className="btn btn-ghost btn-sm" onClick={remind}><MessageCircle size={14} /> WhatsApp ile hatırlat</button>}
      </div>
      <div className="mt-4 max-h-96 overflow-auto rounded-xl border border-zinc-800">
        {moves.length === 0 ? <div className="p-5"><Empty>Hareket yok.</Empty></div> : (
          <table className="w-full">
            <thead className="sticky top-0 bg-zinc-900"><tr><th className="th">Tarih</th><th className="th">Tür</th><th className="th">Açıklama</th><th className="th text-right">Tutar</th><th className="th" /></tr></thead>
            <tbody className="divide-y divide-zinc-800">{[...moves].reverse().map((m) => <MoveRow key={m.id} m={m} />)}</tbody>
          </table>
        )}
      </div>
      {add && <CariMoveModal customerId={customer.id} initialKind={add} onClose={() => setAdd(null)} />}
    </Modal>
  )
}

export default function Cari() {
  const { data } = useStore()
  const [params, setParams] = useSearchParams()
  const tab = params.get('sekme') === 'hareketler' ? 'hareketler' : 'bakiyeler'
  const open = params.get('ac')
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const set = (patch) => setParams({ ...(tab === 'hareketler' ? { sekme: 'hareketler' } : {}), ...patch })

  const moves = data.cariMoves.filter((m) => m.partyType === 'customer')
  const rows = useMemo(() => {
    const m = {}
    for (const x of moves) {
      const r = (m[x.partyId] ||= { debt: 0, paid: 0 })
      if (isCredit(x)) r.paid += x.amount
      else r.debt += x.amount
    }
    // Her müşterinin cari hesabı vardır: hareketi olmayanlar da 0 bakiyeyle listelenir
    return data.customers.map((c) => { const r = m[c.id] || { debt: 0, paid: 0 }; return { c, ...r, bal: r.debt - r.paid } })
  }, [moves, data.customers])
  const totalDebt = moves.filter((m) => !isCredit(m)).reduce((a, m) => a + m.amount, 0)
  const totalPaid = moves.filter(isCredit).reduce((a, m) => a + m.amount, 0)
  const owing = rows.filter((r) => r.bal > 0.005)
  const receivable = owing.reduce((a, r) => a + r.bal, 0)

  const query = q.trim().toLocaleLowerCase('tr')
  const match = (c) => !query || `${c?.name || ''} ${c?.phone || ''}`.toLocaleLowerCase('tr').includes(query)
  const [onlyOwing, setOnlyOwing] = useState(false)
  const balanceList = rows.filter((r) => match(r.c) && (!onlyOwing || r.bal > 0.005)).sort((a, b) => b.bal - a.bal || a.c.name.localeCompare(b.c.name, 'tr'))
  const moveList = [...moves].filter((m) => match(data.customers.find((c) => c.id === m.partyId))).reverse()
  const pagedB = usePaged(balanceList)
  const pagedM = usePaged(moveList)
  const customer = open && data.customers.find((c) => c.id === open)

  return (
    <>
      <PageHeader title="Cari" desc="Müşterilerin veresiye borçları ve tahsilatları">
        <button className="btn btn-primary" onClick={() => setAdding(true)}><Plus size={16} /> Tahsilat / Borç Ekle</button>
      </PageHeader>

      <Summary items={[
        { label: 'Toplam borç', value: fmtTL(totalDebt), hint: 'Müşterilere yazılan' },
        { label: 'Toplam tahsilat', value: fmtTL(totalPaid), hint: 'Müşterilerden alınan' },
        { label: 'Net bakiye (alacağımız)', value: fmtTL(receivable), hint: `${owing.length} müşteri borçlu`, tone: receivable > 0.005 ? 'bad' : null },
      ]} />

      <div className="mb-4 mt-6 flex flex-wrap items-center justify-between gap-3">
        <Tabs value={tab} onChange={(k) => setParams(k === 'hareketler' ? { sekme: 'hareketler' } : {})} tabs={[['bakiyeler', 'Müşteri bakiyeleri', rows.length], ['hareketler', 'Tüm hareketler', moves.length]]} />
        {tab === 'bakiyeler' && <label className="ml-auto flex cursor-pointer items-center gap-2 text-sm text-zinc-400"><input type="checkbox" className="accent-red-600" checked={onlyOwing} onChange={(e) => setOnlyOwing(e.target.checked)} /> Yalnızca borçlu olanlar</label>}
        <div className="relative w-full sm:w-72">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input className="input !pl-9" placeholder="Müşteri adı, telefon…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      <div className="card overflow-x-auto">
        {tab === 'bakiyeler' ? (
          balanceList.length === 0 ? <div className="p-5"><Empty>{query || onlyOwing ? 'Eşleşen müşteri yok.' : 'Henüz müşteri yok. Müşteri eklediğinizde cari hesabı otomatik açılır.'}</Empty></div> : (
            <>
              <table className="w-full">
                <thead className="border-b border-zinc-800"><tr><th className="th">Müşteri</th><th className="th">Telefon</th><th className="th text-right">Borç</th><th className="th text-right">Tahsilat</th><th className="th text-right">Bakiye</th></tr></thead>
                <tbody className="divide-y divide-zinc-800">
                  {pagedB.rows.map((r) => (
                    <tr key={r.c.id} className="cursor-pointer hover:bg-zinc-800/40" onClick={() => set({ ac: r.c.id })}>
                      <td className="td font-medium">{r.c.name}</td>
                      <td className="td text-zinc-400">{r.c.phone}</td>
                      <td className="td text-right tabular-nums">{fmtTL(r.debt)}</td>
                      <td className="td text-right tabular-nums text-emerald-400">{fmtTL(r.paid)}</td>
                      <td className={`td text-right font-bold tabular-nums ${near0(r.bal) ? 'text-zinc-500' : r.bal > 0 ? 'text-amber-300' : 'text-emerald-400'}`}>{near0(r.bal) ? '—' : fmtTL(r.bal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pager {...pagedB} unit="müşteri" />
            </>
          )
        ) : (
          moveList.length === 0 ? <div className="p-5"><Empty>Hareket yok.</Empty></div> : (
            <>
              <table className="w-full">
                <thead className="border-b border-zinc-800"><tr><th className="th">Tarih</th><th className="th">Müşteri</th><th className="th">Tür</th><th className="th">Açıklama</th><th className="th text-right">Tutar</th><th className="th" /></tr></thead>
                <tbody className="divide-y divide-zinc-800">{pagedM.rows.map((m) => <MoveRow key={m.id} m={m} showCustomer />)}</tbody>
              </table>
              <Pager {...pagedM} unit="hareket" />
            </>
          )
        )}
      </div>

      {customer && <Statement customer={customer} onClose={() => set({})} />}
      {adding && <CariMoveModal onClose={() => setAdding(false)} />}
    </>
  )
}
