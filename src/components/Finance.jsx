// Stok ve finans ekranlarının ortak parçaları: ödeme türü seçimi, tahsilat penceresi, özet kutuları, sekmeler, günlük kasa
import { useState } from 'react'
import { Banknote, BookUser, CreditCard, Landmark, Trash2 } from 'lucide-react'
import { useStore } from '../store'
import { fmtDate, fmtTL } from '../utils'
import { PAY_METHODS } from '../config'
import { useWorkOrderActions } from '../panel/woActions'
import { Empty, Modal } from './ui'

export const METHOD_ICON = { nakit: Banknote, kart: CreditCard, havale: Landmark }
export const methodOf = (c) => c.method || 'nakit'
export const near0 = (n) => Math.abs(n) < 0.005

// Nakit / Kart / Havale seçimi (büyük, dokunmaya uygun düğmeler)
export function MethodPicker({ value, onChange, extra }) {
  const opts = [...Object.entries(PAY_METHODS).map(([k, l]) => [k, l, METHOD_ICON[k]]), ...(extra || [])]
  return (
    <div className={`grid gap-2 ${opts.length > 3 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`} role="radiogroup">
      {opts.map(([k, l, Icon]) => (
        <button key={k} type="button" role="radio" aria-checked={value === k} onClick={() => onChange(k)}
          className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-semibold transition ${value === k ? 'border-red-500 bg-red-500/10 text-white' : 'border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-white'}`}>
          <Icon size={18} /> {l}
        </button>
      ))}
    </div>
  )
}

// İş emri tahsilatı: nakit / kart / havale (kasaya girer) ya da veresiye (müşterinin cari hesabına borç yazılır)
export function CollectModal({ wo, total, customerName, onClose }) {
  const { can } = useStore()
  const { collect, chargeToAccount } = useWorkOrderActions()
  const [method, setMethod] = useState('nakit')
  const [busy, setBusy] = useState(false)
  const credit = method === 'veresiye'
  const save = async () => {
    setBusy(true)
    const r = credit ? await chargeToAccount(wo.id) : await collect(wo.id, method)
    setBusy(false)
    if (r) onClose()
  }
  return (
    <Modal open onClose={onClose} title={`Tahsilat · İş emri #${wo.no}`}>
      <div className="rounded-xl bg-zinc-950/60 p-4 text-center">
        <div className="text-xs text-zinc-500">{customerName}</div>
        <div className="mt-1 text-3xl font-extrabold">{fmtTL(total)}</div>
        <div className="text-xs text-zinc-500">KDV dahil</div>
      </div>
      <div className="mt-4 text-sm font-semibold">Ödeme türü</div>
      <div className="mt-2">
        <MethodPicker value={method} onChange={setMethod} extra={can('cari') ? [['veresiye', 'Veresiye', BookUser]] : []} />
      </div>
      <p className="mt-3 text-xs text-zinc-500">
        {credit ? 'Tutar kasaya girmez; müşterinin cari hesabına borç yazılır. Ödeyince Cari ekranından “Tahsilat” girersiniz.' : `Tutar bugünün kasasına “${PAY_METHODS[method]}” olarak girer.`}
      </p>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className="btn btn-ghost" onClick={onClose}>Vazgeç</button>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={save}>{credit ? 'Cariye yaz' : 'Tahsil et'}</button>
      </div>
    </Modal>
  )
}

// Yan yana özet kutuları (tek kart içinde, aralarında çizgi)
export function Summary({ items }) {
  return (
    <div className={`card grid divide-y divide-zinc-800 sm:divide-x sm:divide-y-0 ${items.length === 4 ? 'sm:grid-cols-2 lg:grid-cols-4 lg:divide-x' : items.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
      {items.map(({ label, value, hint, tone }) => (
        <div key={label} className="px-5 py-4">
          <div className="text-xs text-zinc-500">{label}</div>
          <div className={`mt-1 text-2xl font-extrabold tabular-nums ${tone === 'bad' ? 'text-amber-300' : tone === 'good' ? 'text-emerald-400' : ''}`}>{value}</div>
          {hint && <div className="mt-0.5 text-xs text-zinc-500">{hint}</div>}
        </div>
      ))}
    </div>
  )
}

export function Tabs({ tabs, value, onChange, className = '' }) {
  return (
    <div className={`flex flex-wrap gap-1 rounded-xl bg-zinc-900 p-1 sm:w-fit ${className}`} role="tablist">
      {tabs.map(([k, l, n]) => (
        <button key={k} role="tab" aria-selected={value === k} onClick={() => onChange(k)}
          className={`cursor-pointer rounded-lg px-3 py-1.5 text-sm font-medium ${value === k ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'}`}>
          {l}{n != null && <span className={`ml-1.5 text-xs ${value === k ? 'text-red-100' : 'text-zinc-600'}`}>{n}</span>}
        </button>
      ))}
    </div>
  )
}

// Kart içinde "etiket ........ tutar" satırları
export function Lines({ title, rows, total }) {
  return (
    <section className="card">
      <div className="border-b border-zinc-800 px-5 py-3 font-bold">{title}</div>
      <div className="divide-y divide-zinc-800">
        {rows.map(({ label, value, icon: Icon, hint }) => (
          <div key={label} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
            <span className="flex items-center gap-2 text-zinc-300">{Icon && <Icon size={15} className="text-zinc-500" />}{label}{hint && <span className="text-xs text-zinc-500">{hint}</span>}</span>
            <span className="font-semibold tabular-nums">{value}</span>
          </div>
        ))}
        {total && (
          <div className="flex items-center justify-between px-5 py-2.5 text-sm font-bold">
            <span>{total.label}</span><span className="tabular-nums">{total.value}</span>
          </div>
        )}
      </div>
    </section>
  )
}

const sum = (xs) => xs.reduce((a, x) => a + x.amount, 0)

// Bir günün (ya da ayın: prefix 'YYYY-MM') kasa özeti
export function cashSummary(data, prefix) {
  const day = data.cash.filter((c) => c.date.startsWith(prefix))
  const income = day.filter((c) => c.type === 'gelir')
  const expense = day.filter((c) => c.type === 'gider')
  const byMethod = Object.fromEntries(Object.keys(PAY_METHODS).map((k) => [k, sum(income.filter((c) => methodOf(c) === k))]))
  const supplierPaid = sum(expense.filter((c) => c.category === 'Tedarikçi ödemesi'))
  const salary = sum(expense.filter((c) => c.category === 'Maaş'))
  const moves = data.cariMoves.filter((m) => m.date.startsWith(prefix))
  return {
    entries: day, income: sum(income), expense: sum(expense), byMethod, supplierPaid, salary,
    otherExpense: sum(expense) - supplierPaid - salary,
    // Tedarikçiden teslim alınan parça tutarı ve müşterilere yazılan veresiye borç (kasaya girmez, bilgi içindir)
    // Kayıtlı tedarikçiden gelen parça cari hareketinden; kayıtsız parçacıdan gelen parça siparişin teslim tarihinden
    supplierBought: sum(moves.filter((m) => m.partyType === 'supplier' && m.direction === 'credit' && m.refType === 'purchase_order'))
      + data.purchaseOrders.filter((p) => !p.supplierId && p.receivedAt?.startsWith(prefix)).reduce((a, p) => a + p.received, 0),
    customerDebt: sum(moves.filter((m) => m.partyType === 'customer' && m.direction === 'debit')),
  }
}

// Günlük kasa: Kasa ekranı ve Raporlar > Günlük kasa
export function DailyCash({ date }) {
  const { data, can, remove } = useStore()
  const s = cashSummary(data, date)
  const linked = new Set(data.cariMoves.map((m) => m.cashId).filter(Boolean))
  const list = [...s.entries].sort((a, b) => (a.type === b.type ? 0 : a.type === 'gelir' ? -1 : 1))
  return (
    <>
      <Summary items={[
        { label: 'Toplam tahsilat', value: fmtTL(s.income) },
        { label: 'Ödenen (gider)', value: fmtTL(s.expense), hint: s.supplierPaid ? `Tedarikçiye: ${fmtTL(s.supplierPaid)}` : null },
        { label: 'Net kasa', value: fmtTL(s.income - s.expense), tone: s.income - s.expense < 0 ? 'bad' : null },
      ]} />
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Lines title="Tahsilat" rows={Object.entries(PAY_METHODS).map(([k, l]) => ({ label: l, icon: METHOD_ICON[k], value: fmtTL(s.byMethod[k]) }))} total={{ label: 'Toplam', value: fmtTL(s.income) }} />
        <Lines title="Gider ve borç" rows={[
          { label: 'Tedarikçiye ödenen', value: fmtTL(s.supplierPaid) },
          ...(s.salary ? [{ label: 'Personel maaşı', value: fmtTL(s.salary) }] : []),
          ...(s.otherExpense > 0.005 ? [{ label: 'Diğer giderler', value: fmtTL(s.otherExpense) }] : []),
          { label: 'Tedarikçiden alınan parça', hint: 'borç', value: fmtTL(s.supplierBought) },
          { label: 'Müşteriye yazılan borç', hint: 'veresiye', value: fmtTL(s.customerDebt) },
        ]} />
      </div>
      <section className="card mt-4 overflow-x-auto">
        <div className="border-b border-zinc-800 px-5 py-3 font-bold">Hareketler · {fmtDate(date, { day: 'numeric', month: 'long', year: 'numeric' })}</div>
        {list.length === 0 ? <div className="p-5"><Empty>Bu gün kasa hareketi yok.</Empty></div> : (
          <table className="w-full">
            <thead><tr><th className="th">Açıklama</th><th className="th">Ödeme</th><th className="th text-right">Giriş</th><th className="th text-right">Çıkış</th><th className="th w-10" /></tr></thead>
            <tbody className="divide-y divide-zinc-800">
              {list.map((e) => (
                <tr key={e.id}>
                  <td className="td">{e.desc}{e.category && <span className="ml-2 rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-400">{e.category}</span>}</td>
                  <td className="td text-zinc-400">{PAY_METHODS[methodOf(e)]}</td>
                  <td className="td text-right font-semibold tabular-nums text-emerald-400">{e.type === 'gelir' ? fmtTL(e.amount) : ''}</td>
                  <td className="td text-right font-semibold tabular-nums">{e.type === 'gider' ? fmtTL(e.amount) : ''}</td>
                  <td className="td text-right">
                    {can('kasa.yaz') && !e.workOrderId && !linked.has(e.id) && (
                      <button className="rounded p-1 text-zinc-600 hover:text-red-400" onClick={() => confirm('Kasa kaydı silinsin mi?') && remove('cash', e.id)} aria-label="Sil"><Trash2 size={15} /></button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  )
}
