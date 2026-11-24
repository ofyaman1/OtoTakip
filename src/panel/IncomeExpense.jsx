// Gelir / Gider: seçilen ayın gelirleri, gider dökümü, günlük tahsilat ve iş emri durumları
import { useState } from 'react'
import { Plus, Trash2, TrendingDown } from 'lucide-react'
import { useStore } from '../store'
import { fmtDate, fmtTL, today } from '../utils'
import { PAY_METHODS, isClosed } from '../config'
import { Empty, PageHeader } from '../components/ui'
import { BarChart, ChartCard } from '../components/charts'
import CashEntryModal from '../components/CashEntryModal'
import { Lines, Summary, cashSummary, methodOf } from '../components/Finance'

const shortTL = (v) => (v >= 1e6 ? `₺${(v / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} mn` : v >= 1e3 ? `₺${Math.round(v / 1e3)} bin` : `₺${Math.round(v)}`)
export const monthLabel = (m) => new Date(m + '-01T00:00:00').toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' })

// Ayın her günü için tahsilat (gelir) toplamı
export function DailyIncomeChart({ month }) {
  const { data } = useStore()
  const [y, m] = month.split('-').map(Number)
  const days = new Date(y, m, 0).getDate()
  const rows = Array.from({ length: days }, (_, i) => {
    const d = `${month}-${String(i + 1).padStart(2, '0')}`
    return { label: String(i + 1), fullLabel: fmtDate(d, { day: 'numeric', month: 'long', weekday: 'short' }), values: [data.cash.filter((c) => c.type === 'gelir' && c.date === d).reduce((a, c) => a + c.amount, 0)] }
  })
  const total = rows.reduce((a, r) => a + r.values[0], 0)
  return (
    <ChartCard title="Günlük tahsilat" desc={`${monthLabel(month)} · toplam ${fmtTL(total)}`}
      table={{ head: ['Gün', 'Tahsilat'], rows: rows.filter((r) => r.values[0]).map((r) => [r.fullLabel, fmtTL(r.values[0])]) }}>
      {total ? <BarChart data={rows} series={[{ name: 'Tahsilat' }]} format={fmtTL} shortFormat={shortTL} height={200} /> : <div className="py-10 text-center text-sm text-zinc-500">Bu ay tahsilat yok.</div>}
    </ChartCard>
  )
}

// Ay içinde açılan iş emirlerinin durumlara göre sayısı
export function WoStatusCard({ month }) {
  const { data, maps } = useStore()
  const wos = data.workOrders.filter((w) => w.createdAt.startsWith(month))
  const by = {}
  for (const w of wos) by[w.status] = (by[w.status] || 0) + 1
  const rows = Object.entries(by).sort((a, b) => b[1] - a[1])
  return (
    <section className="card">
      <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3"><span className="font-bold">İş emri durumları</span><span className="text-xs text-zinc-500">{monthLabel(month)} · {wos.length} iş emri</span></div>
      {rows.length === 0 ? <div className="p-5"><Empty>Bu ay iş emri yok.</Empty></div> : (
        <div className="divide-y divide-zinc-800">
          {rows.map(([k, n]) => (
            <div key={k} className="flex items-center gap-3 px-5 py-2.5 text-sm">
              <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${maps.status[k]?.cls || ''}`}>{maps.status[k]?.label || k}</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-800"><div className="h-full rounded-full bg-zinc-400" style={{ width: `${(n / wos.length) * 100}%` }} /></div>
              <span className="w-8 text-right font-bold tabular-nums">{n}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

export default function IncomeExpense() {
  const { data, maps, can, remove } = useStore()
  const [month, setMonth] = useState(today().slice(0, 7))
  const [form, setForm] = useState(null)
  const s = cashSummary(data, month)
  const openWOs = data.workOrders.filter((w) => !isClosed(maps.status, w.status)).length
  // Elle girilen kayıtlar (iş emri, cari, sipariş ve maaş dışındakiler)
  const linked = new Set(data.cariMoves.map((m) => m.cashId).filter(Boolean))
  const manual = s.entries.filter((e) => !e.workOrderId && !e.poId && !linked.has(e.id)).sort((a, b) => b.date.localeCompare(a.date))

  return (
    <>
      <PageHeader title="Gelir / Gider" desc={monthLabel(month)}>
        <input type="month" className="input !w-44" value={month} max={today().slice(0, 7)} onChange={(e) => setMonth(e.target.value || today().slice(0, 7))} aria-label="Ay" />
        {can('kasa.yaz') && (
          <>
            <button className="btn btn-ghost" onClick={() => setForm('gelir')}><Plus size={16} /> Gelir</button>
            <button className="btn btn-primary" onClick={() => setForm('gider')}><TrendingDown size={16} /> Gider ekle</button>
          </>
        )}
      </PageHeader>

      <Summary items={[
        { label: 'Aylık gelir', value: fmtTL(s.income) },
        { label: 'Aylık gider', value: fmtTL(s.expense), hint: `Net: ${fmtTL(s.income - s.expense)}` },
        { label: 'Açık iş emri', value: openWOs },
        { label: 'Açılan borç (veresiye)', value: fmtTL(s.customerDebt) },
      ]} />

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Lines title="Gider dökümü" rows={[
          { label: 'Tedarikçi ödemeleri', value: fmtTL(s.supplierPaid) },
          { label: 'Personel (maaş)', value: s.salary ? fmtTL(s.salary) : '—', hint: s.salary ? null : 'bu ay maaş ödemesi yok' },
          { label: 'Diğer giderler', hint: 'kira, fatura, yakıt…', value: fmtTL(Math.max(0, s.otherExpense)) },
        ]} total={{ label: 'Toplam gider', value: fmtTL(s.expense) }} />
        <Lines title="Gelir dökümü" rows={Object.entries(PAY_METHODS).map(([k, l]) => ({ label: l, value: fmtTL(s.byMethod[k]) }))} total={{ label: 'Toplam gelir', value: fmtTL(s.income) }} />
      </div>

      <div className="mt-4"><DailyIncomeChart month={month} /></div>
      <div className="mt-4"><WoStatusCard month={month} /></div>

      <section className="card mt-4 overflow-x-auto">
        <div className="border-b border-zinc-800 px-5 py-3 font-bold">Elle girilen gelir ve giderler</div>
        {manual.length === 0 ? <div className="p-5"><Empty>Bu ay elle girilen kayıt yok. Kira, fatura gibi giderleri “Gider ekle” ile girin.</Empty></div> : (
          <table className="w-full">
            <thead><tr><th className="th">Tarih</th><th className="th">Açıklama</th><th className="th">Kategori</th><th className="th">Ödeme</th><th className="th text-right">Tutar</th><th className="th w-10" /></tr></thead>
            <tbody className="divide-y divide-zinc-800">
              {manual.map((e) => (
                <tr key={e.id}>
                  <td className="td whitespace-nowrap text-zinc-400">{fmtDate(e.date)}</td>
                  <td className="td">{e.desc}</td>
                  <td className="td"><span className="rounded bg-zinc-800 px-1.5 py-0.5 text-xs text-zinc-300">{e.category || (e.type === 'gelir' ? 'Diğer gelir' : 'Diğer gider')}</span></td>
                  <td className="td text-zinc-400">{PAY_METHODS[methodOf(e)]}</td>
                  <td className={`td text-right font-semibold tabular-nums ${e.type === 'gelir' ? 'text-emerald-400' : ''}`}>{e.type === 'gelir' ? '+' : '−'}{fmtTL(e.amount)}</td>
                  <td className="td text-right">{can('kasa.yaz') && <button className="rounded p-1 text-zinc-600 hover:text-red-400" onClick={() => confirm('Kayıt silinsin mi?') && remove('cash', e.id)} aria-label="Sil"><Trash2 size={15} /></button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      {form && <CashEntryModal type={form} onClose={() => setForm(null)} />}
    </>
  )
}
