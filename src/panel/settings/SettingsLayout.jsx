import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom'
import { BookOpen, Calculator, ClipboardCheck, KeyRound, ListChecks, MessageSquareText, Shield, Store, UsersRound, Wrench } from 'lucide-react'
import { useStore } from '../../store'
import { PageHeader } from '../../components/ui'

// [grup, [[yol, etiket, ikon, yetki]]]
export const SETTINGS_NAV = [
  ['Atölye', [
    ['profil', 'Servis profili', Store, 'yonetim'],
    ['hizmetler', 'Hizmet kataloğu', Wrench, 'yonetim'],
  ]],
  ['Müşteri deneyimi', [
    ['tutanak', 'Tutanak alanları', ClipboardCheck, 'yonetim'],
    ['sablonlar', 'Mesaj şablonları', MessageSquareText, 'yonetim'],
  ]],
  ['Muhasebe', [
    ['muhasebe', 'Muhasebe ayarları', Calculator, 'yonetim'],
    ['durumlar', 'İş emri durumları', ListChecks, 'yonetim'],
  ]],
  ['Yönetim', [
    ['ik', 'İK ayarları', UsersRound, 'yonetim'],
  ]],
  ['Güvenlik', [
    ['guvenlik', 'İki adımlı doğrulama', KeyRound, null],
    ['kvkk', 'KVKK bilgisi', Shield, null],
  ]],
]

export default function SettingsLayout() {
  const { can } = useStore()
  const { pathname } = useLocation()
  const groups = SETTINGS_NAV.map(([g, items]) => [g, items.filter(([, , , perm]) => !perm || can(perm))]).filter(([, items]) => items.length)

  // /panel/ayarlar → ilk erişilebilir bölüm
  if (/\/ayarlar\/?$/.test(pathname)) return <Navigate to={groups[0][1][0][0]} replace />

  return (
    <>
      <PageHeader title="Ayarlar" desc="Servisinizin çalışma şeklini buradan özelleştirin" />
      {/* Dar ekran: tek satır, yatay kaydırılan sekme şeridi (içerik ekranın üstünde başlasın) */}
      <nav className="-mx-4 mb-5 flex gap-1.5 overflow-x-auto px-4 pb-2 lg:hidden" aria-label="Ayar bölümleri">
        {groups.flatMap(([, items]) => items).map(([to, label, Icon]) => (
          <NavLink
            key={to} to={to}
            ref={(el) => el?.classList.contains('active') && el.scrollIntoView({ inline: 'center', block: 'nearest' })}
            className={({ isActive }) => `flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-2 text-sm whitespace-nowrap ${isActive ? 'active border-red-500/50 bg-red-600/15 font-semibold text-red-300' : 'border-zinc-800 text-zinc-400'}`}
          >
            <Icon size={15} /> {label}
          </NavLink>
        ))}
      </nav>
      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <nav className="hidden space-y-4 lg:sticky lg:top-24 lg:block lg:self-start">
          {groups.map(([g, items]) => (
            <div key={g}>
              <div className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{g}</div>
              {items.map(([to, label, Icon]) => (
                <NavLink
                  key={to} to={to}
                  className={({ isActive }) => `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition ${isActive ? 'bg-red-600/15 font-semibold text-red-300' : 'text-zinc-400 hover:bg-zinc-800 hover:text-white'}`}
                >
                  <Icon size={16} /> {label}
                </NavLink>
              ))}
            </div>
          ))}
          <a href="/panel/gecmis" className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-zinc-500 hover:text-white">
            <BookOpen size={14} /> Ayar değişiklikleri işlem geçmişinde
          </a>
        </nav>
        <div className="min-w-0"><Outlet /></div>
      </div>
    </>
  )
}
