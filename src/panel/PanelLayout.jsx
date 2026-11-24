import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { ArrowLeftRight, BookUser, ChartColumn, FileText, PackagePlus, Truck, CalendarDays, Car, ClipboardList, Gauge, History, KeyRound, LogOut, Menu, MessageCircle, Package, RotateCcw, Settings, SquareKanban, UserCog, Users, Wallet, X } from 'lucide-react'
import { Logo } from '../components/ui'
import GlobalSearch from '../components/GlobalSearch'
import ChangePassword from '../components/ChangePassword'
import { useStore } from '../store'
import { ROLES } from '../roles'
import { BillingBanner, PlanChip, SuspendedScreen, VerifyBanner } from './BillingNotice'

// [grup, [[yol, etiket, ikon, tam eşleşme, gereken yetki]]]
const GROUPS = [
  ['Genel', [['/panel', 'Özet', Gauge, true]]],
  ['Operasyon', [
    ['/panel/randevular', 'Randevular', CalendarDays],
    ['/panel/is-emirleri', 'İş Emirleri', ClipboardList],
    ['/panel/teklifler', 'Teklifler', FileText],
    ['/panel/is-akisi', 'İş Akışı', SquareKanban],
  ]],
  ['Müşteri & Araç', [
    ['/panel/musteriler', 'Müşteriler', Users],
    ['/panel/araclar', 'Araçlar', Car],
  ]],
  ['Stok', [
    ['/panel/stok', 'Yedek Parçalar', Package],
    ['/panel/siparisler', 'Parça Siparişleri', PackagePlus, false, 'stok.yaz'],
    ['/panel/tedarikciler', 'Tedarikçiler', Truck],
  ]],
  ['Finans', [
    ['/panel/cari', 'Cari', BookUser, false, 'cari'],
    ['/panel/kasa', 'Kasa', Wallet, false, 'kasa.gor'],
    ['/panel/gelir-gider', 'Gelir / Gider', ArrowLeftRight, false, 'kasa.gor'],
    ['/panel/raporlar', 'Raporlar', ChartColumn, false, 'rapor'],
  ]],
  ['İletişim', [['/panel/mesajlar', 'Mesajlar', MessageCircle, false, 'mesaj']]],
  ['Yönetim', [
    ['/panel/personel', 'Personel', UserCog, false, 'yonetim'],
    ['/panel/gecmis', 'İşlem Geçmişi', History, false, 'gecmis.gor'],
  ]],
]

const sideBtn = 'flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm text-zinc-500 hover:bg-zinc-800 hover:text-white'

export default function PanelLayout() {
  const nav = useNavigate()
  const { reset, data, user, can, logout: doLogout } = useStore()
  const [open, setOpen] = useState(false)
  const [pwOpen, setPwOpen] = useState(false)
  const critical = data.stock.filter((s) => s.qty <= s.min).length

  const logout = async () => {
    await doLogout()
    nav('/')
  }
  const doReset = () => {
    if (confirm('Servisinizdeki TÜM kayıtlar silinip yerine örnek veriler yüklenecek. Bu işlem geri alınamaz. Emin misiniz?')) reset()
  }

  const sidebar = (
    <nav className="flex h-full flex-col gap-1 p-4">
      <Link to="/" className="mb-4 px-2"><Logo /></Link>
      {/* Servisin kendi logosu ve adı */}
      <div className="mb-4 flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-2.5">
        {data.shop?.logoUrl ? (
          <span className="grid h-10 w-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-white p-1">
            <img src={data.shop.logoUrl} alt="" className="max-h-full max-w-full object-contain" />
          </span>
        ) : (
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-zinc-800 font-bold text-zinc-300">{(data.shop?.name || 'S')[0]}</span>
        )}
        <span className="min-w-0 leading-tight">
          <span className="block truncate text-sm font-semibold text-zinc-200">{data.shop?.name}</span>
          <PlanChip billing={user.billing} />
        </span>
      </div>
      <div className="-mx-1 flex-1 space-y-3 overflow-y-auto px-1">
        {GROUPS.map(([g, links]) => [g, links.filter(([, , , , perm]) => !perm || can(perm))]).filter(([, l]) => l.length).map(([g, links]) => (
          <div key={g}>
            <div className="mb-1 px-3 text-[10px] font-semibold uppercase tracking-wider text-zinc-600">{g}</div>
            {links.map(([to, label, Icon, end]) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-red-600 text-white shadow-lg shadow-red-900/30' : 'text-zinc-400 hover:bg-zinc-800 hover:text-white'}`
                }
              >
                <Icon size={17} /> <span className="flex-1">{label}</span>
                {to === '/panel/stok' && critical > 0 && <span className="rounded-full bg-red-500/20 px-2 text-xs text-red-300">{critical}</span>}
              </NavLink>
            ))}
          </div>
        ))}
      </div>
      <div className="space-y-1 border-t border-zinc-800 pt-3">
        <NavLink to="/panel/ayarlar" onClick={() => setOpen(false)} className={({ isActive }) => `${sideBtn} ${isActive ? '!bg-red-600/15 !text-red-300' : ''}`}><Settings size={16} /> Ayarlar</NavLink>
        {can('yonetim') && <button onClick={doReset} className={sideBtn}><RotateCcw size={16} /> Örnek verileri yükle</button>}
        <button onClick={() => { setPwOpen(true); setOpen(false) }} className={sideBtn}><KeyRound size={16} /> Şifremi değiştir</button>
        <button onClick={logout} className={sideBtn}><LogOut size={16} /> Çıkış</button>
      </div>
    </nav>
  )

  if (user.billing?.status === 'askida') return <SuspendedScreen billing={user.billing} onLogout={logout} />

  return (
    <div className="flex min-h-screen">
      <aside className="no-print sticky top-0 hidden h-screen w-64 shrink-0 border-r border-zinc-800 bg-zinc-950 lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-40 bg-black/70 lg:hidden" onClick={() => setOpen(false)}>
          <aside className="h-full w-64 border-r border-zinc-800 bg-zinc-950" onClick={(e) => e.stopPropagation()}>{sidebar}</aside>
        </div>
      )}
      <div className="min-w-0 flex-1">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between border-b border-zinc-800 bg-zinc-950/80 px-4 backdrop-blur sm:px-8">
          <button className="rounded-md p-2 text-zinc-300 lg:hidden" onClick={() => setOpen(true)} aria-label="Menü">{open ? <X /> : <Menu />}</button>
          <div className="mx-3 flex-1 lg:mx-0"><GlobalSearch /></div>
          <div className="ml-4 flex items-center gap-3">
            <div className="hidden text-right leading-tight sm:block">
              <div className="text-sm font-semibold">{user.name}</div>
              <div className="text-xs text-zinc-500">{ROLES[user.role]?.label} · {data.shop?.name || user.shopName}</div>
            </div>
            <span className="grid h-9 w-9 place-items-center rounded-full bg-red-600 font-bold">{(user.name || 'U')[0].toUpperCase()}</span>
          </div>
        </header>
        <BillingBanner billing={user.billing} />
        <VerifyBanner user={user} />
        <main className="mx-auto max-w-7xl p-4 sm:p-8">
          <Outlet />
        </main>
      </div>
      <ChangePassword open={pwOpen} onClose={() => setPwOpen(false)} />
    </div>
  )
}
