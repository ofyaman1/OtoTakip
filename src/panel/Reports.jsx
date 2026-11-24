import { useMemo, useState } from 'react'
import { Download, Info } from 'lucide-react'
import { useStore } from '../store'
import { dateStr, fmtDate, fmtTL, today } from '../utils'
import { PAY_METHODS, isClosed, woTotals } from '../config'
import { ROLES } from '../roles'
import { PageHeader } from '../components/ui'
import { BarChart, ChartCard, HBarList, SERIES } from '../components/charts'
import { DailyCash, Lines, Summary, Tabs, cashSummary } from '../components/Finance'
import { DailyIncomeChart, WoStatusCard, monthLabel } from './IncomeExpense'

const shortTL = (v) => (v >= 1e6 ? `₺${(v / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} mn` : v >= 1e3 ? `₺${Math.round(v / 1e3)} bin` : `₺${Math.round(v)}`)
const monthName = (m, opts = { month: 'short' }) => new Date(m + '-01T00:00:00').toLocaleDateString('tr-TR', opts)

function periodRange(p, custom) {
  const t = today()
  const d = new Date(t + 'T00:00:00')
  const ym = (y, m) => dateStr(0, new Date(y, m, 1))
  if (p === 'bu-ay') return [t.slice(0, 7) + '-01', t]
  if (p === 'gecen-ay') return [ym(d.getFullYear(), d.getMonth() - 1), dateStr(-1, new Date(d.getFullYear(), d.getMonth(), 1))]
  if (p === 'son-3') return [ym(d.getFullYear(), d.getMonth() - 2), t]
  if (p === 'bu-yil') return [`${d.getFullYear()}-01-01`, t]
  return [custom.from || t, custom.to || t]
}

// CSV (Excel uyumlu: noktalı virgül, UTF-8 BOM)
function downloadCsv(name, head, rows) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const csv = '﻿' + [head, ...rows].map((r) => r.map(esc).join(';')).join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}

function DetailedReport() {
  const { data, maps } = useStore()
  const [period, setPeriod] = useState('bu-ay')
  const [custom, setCustom] = useState({ from: today().slice(0, 8) + '01', to: today() })
  const [from, to] = periodRange(period, custom)
  const inRange = (d) => d >= from && d <= to

  // İş emrinin kapanış (tahsilat veya cariye işleme) tarihi
  const settledAt = useMemo(() => {
    const m = {}
    for (const c of data.cash) if (c.workOrderId) m[c.workOrderId] = c.date
    for (const c of data.cariMoves) if (c.refType === 'work_order') m[c.refId] = c.date
    return m
  }, [data.cash, data.cariMoves])

  const settled = data.workOrders.filter((w) => w.paid && settledAt[w.id] && inRange(settledAt[w.id]))
  const revenue = settled.reduce((a, w) => a + woTotals(w).total, 0)
  const cashIn = data.cash.filter((c) => c.type === 'gelir' && inRange(c.date)).reduce((a, c) => a + c.amount, 0)
  const cashOut = data.cash.filter((c) => c.type === 'gider' && inRange(c.date)).reduce((a, c) => a + c.amount, 0)
  const opened = data.workOrders.filter((w) => inRange(w.createdAt))
  const receivable = (() => {
    const b = {}
    for (const m of data.cariMoves) if (m.partyType === 'customer') b[m.partyId] = (b[m.partyId] || 0) + (m.direction === 'debit' ? m.amount : -m.amount)
    return Object.values(b).reduce((a, v) => a + Math.max(0, v), 0)
  })()
  const openNow = data.workOrders.filter((w) => !isClosed(maps.status, w.status))

  // Son 12 ay ciro (kapanan iş emirleri, KDV dahil)
  const months = Array.from({ length: 12 }, (_, i) => { const d = new Date(today() + 'T00:00:00'); return dateStr(0, new Date(d.getFullYear(), d.getMonth() - 11 + i, 1)).slice(0, 7) })
  const monthly = months.map((m) => ({
    label: monthName(m), fullLabel: monthName(m, { month: 'long', year: 'numeric' }),
    values: [data.workOrders.filter((w) => w.paid && settledAt[w.id]?.startsWith(m)).reduce((a, w) => a + woTotals(w).total, 0)],
  }))

  // İşçilik ve parça kırılımları (KDV hariç kalem tutarları)
  const group = (type) => {
    const g = {}
    for (const w of settled) for (const i of w.items.filter((x) => x.type === type)) {
      const k = i.name
      g[k] ||= { label: k, value: 0, qty: 0 }
      g[k].value += i.qty * i.price
      g[k].qty += i.qty
    }
    return Object.values(g).sort((a, b) => b.value - a.value)
  }
  const labor = group('iscilik'), parts = group('parca')

  const byStaff = {}
  for (const w of settled) {
    const k = w.assignedTo || '-'
    byStaff[k] ||= { count: 0, total: 0, labor: 0 }
    byStaff[k].count++
    byStaff[k].total += woTotals(w).total
    byStaff[k].labor += w.items.filter((i) => i.type === 'iscilik').reduce((a, i) => a + i.qty * i.price, 0)
  }
  const staffRows = Object.entries(byStaff).sort((a, b) => b[1].total - a[1].total)

  const byCustomer = {}
  for (const w of settled) byCustomer[w.customerId] = (byCustomer[w.customerId] || 0) + woTotals(w).total
  const topCustomers = Object.entries(byCustomer).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([id, v]) => ({ label: maps.customer[id]?.name || '—', value: v, hint: `${settled.filter((w) => w.customerId === id).length} iş` }))

  const exportCsv = () => downloadCsv(`is-emirleri-${from}_${to}.csv`,
    ['No', 'Kapanış', 'Açılış', 'Müşteri', 'Plaka', 'Usta', 'Ara toplam', 'İskonto', 'KDV oranı', 'KDV', 'Toplam', 'Ödeme'],
    [...settled].sort((a, b) => a.no - b.no).map((w) => {
      const t = woTotals(w)
      return [w.no, settledAt[w.id], w.createdAt, maps.customer[w.customerId]?.name, maps.vehicle[w.vehicleId]?.plate, maps.staff[w.assignedTo]?.name || '',
        t.sub.toFixed(2).replace('.', ','), t.discount.toFixed(2).replace('.', ','), t.rate, t.kdv.toFixed(2).replace('.', ','), t.total.toFixed(2).replace('.', ','), w.onAccount ? 'Cari (veresiye)' : 'Kasa']
    }))

  const Kpi = ({ label, value, hint }) => (
    <div className="card p-4">
      <div className="text-xs text-zinc-500">{label}</div>
      <div className="mt-1 text-2xl font-extrabold">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-zinc-500">{hint}</div>}
    </div>
  )

  return (
    <>
      {/* Filtreler tek satırda, grafiklerin üstünde */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <span className="mr-2 text-sm text-zinc-400">{fmtDate(from, { day: 'numeric', month: 'long', year: 'numeric' })} – {fmtDate(to, { day: 'numeric', month: 'long', year: 'numeric' })}</span>
        <div className="flex flex-wrap gap-1 rounded-xl bg-zinc-900 p-1">
          {[['bu-ay', 'Bu ay'], ['gecen-ay', 'Geçen ay'], ['son-3', 'Son 3 ay'], ['bu-yil', 'Bu yıl'], ['ozel', 'Özel']].map(([k, l]) => (
            <button key={k} onClick={() => setPeriod(k)} className={`cursor-pointer rounded-lg px-3 py-1.5 text-sm font-medium ${period === k ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'}`}>{l}</button>
          ))}
        </div>
        {period === 'ozel' && (
          <>
            <input type="date" className="input !w-40 !py-1.5" value={custom.from} max={custom.to} onChange={(e) => setCustom({ ...custom, from: e.target.value })} />
            <span className="text-zinc-500">–</span>
            <input type="date" className="input !w-40 !py-1.5" value={custom.to} min={custom.from} onChange={(e) => setCustom({ ...custom, to: e.target.value })} />
          </>
        )}
        <button className="btn btn-ghost ml-auto" onClick={exportCsv} disabled={!settled.length}><Download size={16} /> İş emirleri (CSV)</button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Ciro (kapanan iş emirleri, KDV dahil)" value={fmtTL(revenue)} hint={`${settled.length} iş emri · ort. ${fmtTL(settled.length ? revenue / settled.length : 0)}`} />
        <Kpi label="Kasaya giren" value={fmtTL(cashIn)} hint="Tüm gelir kayıtları" />
        <Kpi label="Kasadan çıkan" value={fmtTL(cashOut)} hint={`Net nakit: ${fmtTL(cashIn - cashOut)}`} />
        <Kpi label="Açılan iş emri" value={opened.length} hint={`Şu an açık: ${openNow.length} · Açık alacak: ${fmtTL(receivable)}`} />
      </div>

      <ChartCard
        className="mt-6" title="Aylık ciro" desc="Son 12 ay · tahsil edilen veya cariye işlenen iş emirleri (KDV dahil)"
        table={{ head: ['Ay', 'Ciro'], rows: monthly.map((m) => [m.fullLabel, fmtTL(m.values[0])]) }}
      >
        <BarChart data={monthly} series={[{ name: 'Ciro' }]} format={fmtTL} shortFormat={shortTL} />
      </ChartCard>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <ChartCard title="En çok kazandıran işçilikler" desc="KDV hariç" table={{ head: ['İşçilik', 'Adet', 'Tutar'], rows: labor.map((r) => [r.label, r.qty, fmtTL(r.value)]) }}>
          <HBarList rows={labor.slice(0, 8).map((r) => ({ ...r, hint: `×${r.qty}` }))} format={fmtTL} color={SERIES[0]} empty="Bu dönemde kapanan işçilik yok." />
        </ChartCard>
        <ChartCard title="En çok satılan parçalar" desc="KDV hariç" table={{ head: ['Parça', 'Adet', 'Tutar'], rows: parts.map((r) => [r.label, r.qty, fmtTL(r.value)]) }}>
          <HBarList rows={parts.slice(0, 8).map((r) => ({ ...r, hint: `×${r.qty}` }))} format={fmtTL} color={SERIES[0]} empty="Bu dönemde satılan parça yok." />
        </ChartCard>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card overflow-x-auto p-5">
          <h3 className="mb-3 font-bold">Personel performansı</h3>
          {staffRows.length === 0 ? <div className="py-6 text-center text-sm text-zinc-500">Bu dönemde kapanan iş emri yok.</div> : (
            <table className="w-full">
              <thead><tr><th className="th">Sorumlu</th><th className="th text-right">İş emri</th><th className="th text-right">İşçilik</th><th className="th text-right">Ciro</th></tr></thead>
              <tbody className="divide-y divide-zinc-800">
                {staffRows.map(([id, r]) => (
                  <tr key={id}>
                    <td className="td">{id === '-' ? <span className="text-zinc-500">Atanmamış</span> : <>{maps.staff[id]?.name}<div className="text-xs text-zinc-500">{ROLES[maps.staff[id]?.role]?.label}</div></>}</td>
                    <td className="td text-right tabular-nums">{r.count}</td>
                    <td className="td text-right tabular-nums">{fmtTL(r.labor)}</td>
                    <td className="td text-right font-semibold tabular-nums">{fmtTL(r.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        <ChartCard title="En çok iş yapılan müşteriler" desc="İlk 10 · KDV dahil" table={{ head: ['Müşteri', 'Ciro'], rows: topCustomers.map((r) => [r.label, fmtTL(r.value)]) }}>
          <HBarList rows={topCustomers} format={fmtTL} color={SERIES[0]} empty="Bu dönemde kapanan iş emri yok." />
        </ChartCard>
      </div>

      <p className="mt-6 flex items-start gap-2 text-xs text-zinc-500">
        <Info size={14} className="mt-0.5 shrink-0" />
        Ciro, iş emrinin tahsil edildiği veya cariye işlendiği tarihe göre sayılır. “Kasaya giren” ise cari tahsilatlar ve elle girilen gelirler dahil tüm nakit girişleridir; bu yüzden iki rakam farklı olabilir. Bu raporlar resmi muhasebe kaydı yerine geçmez.
      </p>
    </>
  )
}

// ---------- Aylık özet ----------
function MonthlySummary({ month }) {
  const { data } = useStore()
  const settledAt = {}
  for (const c of data.cash) if (c.workOrderId) settledAt[c.workOrderId] = c.date
  for (const c of data.cariMoves) if (c.refType === 'work_order') settledAt[c.refId] = c.date
  const settled = data.workOrders.filter((w) => w.paid && settledAt[w.id]?.startsWith(month))
  const s = cashSummary(data, month)
  const opened = data.workOrders.filter((w) => w.createdAt.startsWith(month))
  return (
    <>
      <Summary items={[
        { label: 'Aylık ciro', value: fmtTL(settled.reduce((a, w) => a + woTotals(w).total, 0)), hint: `${settled.length} iş emri kapandı (KDV dahil)` },
        { label: 'Tahsilat', value: fmtTL(s.income), hint: 'Kasaya giren' },
        { label: 'Yeni borç', value: fmtTL(s.customerDebt), hint: 'Müşterilere yazılan veresiye' },
        { label: 'İş emri', value: opened.length, hint: 'Bu ay açılan' },
      ]} />
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Lines title="Gelir" rows={Object.entries(PAY_METHODS).map(([k, l]) => ({ label: l, value: fmtTL(s.byMethod[k]) }))} total={{ label: 'Toplam', value: fmtTL(s.income) }} />
        <Lines title="Gider" rows={[
          { label: 'Tedarikçi ödemeleri', value: fmtTL(s.supplierPaid) },
          { label: 'Personel (maaş)', value: fmtTL(s.salary) },
          { label: 'Diğer giderler', value: fmtTL(Math.max(0, s.otherExpense)) },
        ]} total={{ label: 'Net (gelir − gider)', value: fmtTL(s.income - s.expense) }} />
      </div>
    </>
  )
}

const REPORT_TABS = [['gunluk', 'Günlük kasa'], ['aylik', 'Aylık özet'], ['grafik', 'Tahsilat grafiği'], ['durum', 'İş emri durumları'], ['detay', 'Detaylı rapor']]

export default function Reports() {
  const [tab, setTab] = useState('gunluk')
  const [date, setDate] = useState(today())
  const [month, setMonth] = useState(today().slice(0, 7))
  const daily = tab === 'gunluk'
  const monthly = ['aylik', 'grafik', 'durum'].includes(tab)
  return (
    <>
      <PageHeader title="Raporlar" desc={daily ? fmtDate(date, { day: 'numeric', month: 'long', year: 'numeric' }) : monthly ? monthLabel(month) : 'Dönem seçerek ciro, işçilik, parça ve personel analizi'}>
        {daily && <input type="date" className="input !w-44" value={date} max={today()} onChange={(e) => setDate(e.target.value || today())} aria-label="Gün" />}
        {monthly && <input type="month" className="input !w-44" value={month} max={today().slice(0, 7)} onChange={(e) => setMonth(e.target.value || today().slice(0, 7))} aria-label="Ay" />}
      </PageHeader>
      <Tabs className="mb-5" value={tab} onChange={setTab} tabs={REPORT_TABS} />
      {tab === 'gunluk' && <DailyCash date={date} />}
      {tab === 'aylik' && <MonthlySummary month={month} />}
      {tab === 'grafik' && <><DailyIncomeChart month={month} /><MonthlyIncomeChart /></>}
      {tab === 'durum' && <WoStatusCard month={month} />}
      {tab === 'detay' && <DetailedReport />}
    </>
  )
}

// Son 12 ayın tahsilatı
function MonthlyIncomeChart() {
  const { data } = useStore()
  const months = Array.from({ length: 12 }, (_, i) => { const d = new Date(today() + 'T00:00:00'); return dateStr(0, new Date(d.getFullYear(), d.getMonth() - 11 + i, 1)).slice(0, 7) })
  const rows = months.map((m) => ({ label: monthName(m), fullLabel: monthName(m, { month: 'long', year: 'numeric' }), values: [data.cash.filter((c) => c.type === 'gelir' && c.date.startsWith(m)).reduce((a, c) => a + c.amount, 0)] }))
  return (
    <ChartCard className="mt-4" title="Aylık tahsilat" desc="Son 12 ay · kasaya giren" table={{ head: ['Ay', 'Tahsilat'], rows: rows.map((r) => [r.fullLabel, fmtTL(r.values[0])]) }}>
      <BarChart data={rows} series={[{ name: 'Tahsilat' }]} format={fmtTL} shortFormat={shortTL} />
    </ChartCard>
  )
}
