import { Link } from 'react-router-dom'
import { CalendarDays, ClipboardList, Package, Wallet, ArrowRight, Store, Wrench } from 'lucide-react'
import { useStore } from '../store'
import { APPT_STATUS, fmtTL, today, woTotals } from '../utils'
import { isClosed, isDone, isReady } from '../config'
import { Badge, Empty, PageHeader, Stat } from '../components/ui'

export default function Dashboard() {
  const { data, maps, user, can } = useStore()
  const S = maps.status
  const mine = data.workOrders.filter((w) => w.assignedTo === user.id && !isClosed(S, w.status))
  const t = today()
  const month = t.slice(0, 7)

  const todayAppts = data.appointments.filter((a) => a.date === t).sort((a, b) => a.time.localeCompare(b.time))
  const openWOs = data.workOrders.filter((w) => !isClosed(S, w.status))
  const monthIncome = data.cash.filter((c) => c.type === 'gelir' && c.date.startsWith(month)).reduce((a, c) => a + c.amount, 0)
  const critical = data.stock.filter((s) => s.qty <= s.min)
  const unpaid = data.workOrders.filter((w) => !w.paid && w.items.length && (isReady(S, w.status) || isDone(S, w.status)))

  return (
    <>
      <PageHeader title={`Günaydın, ${user.name || 'Usta'} 👋`} desc="Servisinizin bugünkü özeti" />
      {can('yonetim') && !data.shop.phone && !data.shop.address && (
        <Link to="/panel/ayarlar" className="mb-6 flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-sm text-amber-200 hover:bg-amber-500/10">
          <Store size={18} className="shrink-0 text-amber-400" />
          <span className="flex-1">Servis bilgilerinizi tamamlayın: telefon ve adres, müşteri portalında ve yazdırılan iş emirlerinde görünür.</span>
          <ArrowRight size={16} />
        </Link>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={CalendarDays} label="Bugünkü Randevular" value={todayAppts.length} hint={`${todayAppts.filter((a) => a.status === 'bekliyor').length} bekleniyor`} />
        <Stat icon={ClipboardList} label="Açık İş Emirleri" value={openWOs.length} hint={`${openWOs.filter((w) => isReady(S, w.status)).length} araç teslime hazır`} tone="amber" />
        {can('kasa.gor') ? (
          <Stat icon={Wallet} label="Bu Ayki Gelir" value={fmtTL(monthIncome)} hint={`${unpaid.length} tahsil edilmemiş iş emri`} tone="emerald" />
        ) : (
          <Stat icon={Wrench} label="Bana Atanan İşler" value={mine.length} hint={`${mine.filter((w) => w.status === 'devam').length} tanesi devam ediyor`} tone="emerald" />
        )}
        <Stat icon={Package} label="Kritik Stok" value={`${critical.length} ürün`} hint="Minimum seviyenin altında" tone="sky" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-5">
        <section className="card xl:col-span-3">
          <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
            <h2 className="font-bold">Bugünkü Randevular</h2>
            <Link to="/panel/randevular" className="-my-1 flex items-center gap-1 rounded-md px-2 py-1.5 text-sm text-red-400 hover:text-red-300">Tümü <ArrowRight size={14} /></Link>
          </div>
          <div className="p-3">
            {todayAppts.length === 0 && <Empty>Bugün randevu yok.</Empty>}
            {todayAppts.map((a) => (
              <div key={a.id} className="flex items-center gap-4 rounded-lg px-3 py-3 hover:bg-zinc-800/50">
                <span className="w-12 font-mono text-sm text-zinc-400">{a.time}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{maps.customer[a.customerId]?.name}</div>
                  <div className="truncate text-xs text-zinc-500">{a.note}</div>
                </div>
                <span className="plate">{maps.vehicle[a.vehicleId]?.plate}</span>
                <Badge map={APPT_STATUS} value={a.status} />
              </div>
            ))}
          </div>
        </section>

        <section className="card xl:col-span-2">
          <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
            <h2 className="font-bold">Atölyedeki Araçlar</h2>
            <Link to="/panel/is-akisi" className="-my-1 flex items-center gap-1 rounded-md px-2 py-1.5 text-sm text-red-400 hover:text-red-300">Pano <ArrowRight size={14} /></Link>
          </div>
          <div className="p-3">
            {openWOs.length === 0 && <Empty>Açık iş emri yok.</Empty>}
            {openWOs.map((w) => (
              <Link to={`/panel/is-emirleri?ac=${w.id}`} key={w.id} className="flex items-center gap-3 rounded-lg px-3 py-3 hover:bg-zinc-800/50">
                <span className="plate">{maps.vehicle[w.vehicleId]?.plate}</span>
                <span className="min-w-0 flex-1 truncate text-sm text-zinc-300">
                  {w.complaint}
                  {w.assignedTo && <span className="block text-xs text-zinc-500">{maps.staff[w.assignedTo]?.name}</span>}
                </span>
                <Badge map={S} value={w.status} />
              </Link>
            ))}
          </div>
        </section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card">
          <div className="border-b border-zinc-800 px-5 py-4 font-bold">Kritik Stok</div>
          <div className="p-3">
            {critical.length === 0 && <Empty>Tüm ürünler yeterli seviyede.</Empty>}
            {critical.map((s) => (
              <div key={s.id} className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm hover:bg-zinc-800/50">
                <span>{s.name}</span>
                <span className="font-semibold text-red-400">{s.qty} adet <span className="text-zinc-500">/ min {s.min}</span></span>
              </div>
            ))}
          </div>
        </section>
        <section className="card">
          <div className="border-b border-zinc-800 px-5 py-4 font-bold">Tahsil Edilmemiş</div>
          <div className="p-3">
            {unpaid.length === 0 && <Empty>Bekleyen tahsilat yok.</Empty>}
            {unpaid.map((w) => (
              <Link to={`/panel/is-emirleri?ac=${w.id}`} key={w.id} className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm hover:bg-zinc-800/50">
                <span>#{w.no} · {maps.customer[w.customerId]?.name}</span>
                <span className="font-semibold text-amber-400">{fmtTL(woTotals(w).total)}</span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </>
  )
}
