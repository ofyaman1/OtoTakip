import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check } from 'lucide-react'
import { useStore } from '../store'
import { fmtDate, fmtTL, today, woTotals } from '../utils'
import { isDone, isReady } from '../config'
import { PageHeader } from '../components/ui'
import { CollectModal, DailyCash } from '../components/Finance'

// Kasa: seçilen günün tahsilatları (nakit / kart / havale) ve ödemeleri
export default function Cash() {
  const { data, maps, can } = useStore()
  const [date, setDate] = useState(today())
  const [collecting, setCollecting] = useState(null)
  const unpaid = data.workOrders.filter((w) => !w.paid && w.items.length && (isReady(maps.status, w.status) || isDone(maps.status, w.status)))
  const n = data.cash.filter((c) => c.date === date).length

  return (
    <>
      <PageHeader title="Kasa" desc={`${fmtDate(date, { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' })} · ${n} hareket`}>
        <input type="date" className="input !w-44" value={date} max={today()} onChange={(e) => setDate(e.target.value || today())} aria-label="Gün" />
        {date !== today() && <button className="btn btn-ghost" onClick={() => setDate(today())}>Bugün</button>}
      </PageHeader>

      {date === today() && can('tahsilat') && unpaid.length > 0 && (
        <section className="card mb-4 border-amber-500/30">
          <div className="border-b border-zinc-800 px-5 py-3 font-bold text-amber-300">Tahsilat bekleyen iş emirleri</div>
          <div className="divide-y divide-zinc-800">
            {unpaid.map((w) => {
              const total = woTotals(w).total
              return (
                <div key={w.id} className="flex flex-wrap items-center gap-4 px-5 py-3 text-sm">
                  <Link to={`/panel/is-emirleri?ac=${w.id}`} className="font-mono text-zinc-400 hover:text-white">#{w.no}</Link>
                  <span className="plate">{maps.vehicle[w.vehicleId]?.plate}</span>
                  <span className="flex-1">{maps.customer[w.customerId]?.name}</span>
                  <span className="font-bold">{fmtTL(total)}</span>
                  <button className="btn btn-primary btn-sm" onClick={() => setCollecting(w)}><Check size={14} /> Tahsil Et</button>
                </div>
              )
            })}
          </div>
        </section>
      )}

      <DailyCash date={date} />
      <p className="mt-4 text-xs text-zinc-500">Kasaya giriş iş emri tahsilatı ve Cari’den alınan tahsilatla; çıkış tedarikçi ödemesi, maaş ve Gelir / Gider ekranından girilen giderlerle olur.</p>
      {collecting && <CollectModal wo={collecting} total={woTotals(collecting).total} customerName={maps.customer[collecting.customerId]?.name} onClose={() => setCollecting(null)} />}
    </>
  )
}
