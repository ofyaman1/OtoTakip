import { useState } from 'react'
import { AlertTriangle, Ban, Clock, LogOut, MailWarning } from 'lucide-react'
import { api } from '../api'
import { Logo } from '../components/ui'
import { PERIODS, PLAN_LABEL } from '../plans'

// Destek iletişim bilgisi yönetimden (Fiyatlandırma) gelir
const contactOf = (billing) => [billing?.support?.phone, billing?.support?.email].filter(Boolean).join(' · ')

// Panelin üstündeki abonelik uyarısı (deneme bitmek üzere / süre doldu)
export function BillingBanner({ billing }) {
  if (!billing) return null
  const { status, daysLeft } = billing
  const contact = contactOf(billing)
  if (status === 'bitti') {
    return (
      <div className="no-print flex items-start gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-sm text-amber-200 sm:px-8">
        <AlertTriangle size={16} className="mt-0.5 shrink-0" />
        <span>Abonelik süreniz doldu. Kayıtlarınızı görüntüleyebilirsiniz ama yeni kayıt ve değişiklik yapılamaz. Yenilemek için bizimle iletişime geçin{contact ? `: ${contact}` : '.'}</span>
      </div>
    )
  }
  if (status === 'deneme' && daysLeft <= 7) {
    return (
      <div className="no-print flex items-start gap-2 border-b border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-sm text-sky-200 sm:px-8">
        <Clock size={16} className="mt-0.5 shrink-0" />
        <span>Deneme sürenizin bitmesine {daysLeft === 0 ? 'bugün son gün' : `${daysLeft} gün kaldı`}. Kesintisiz devam etmek için abonelik başlatın{contact ? `: ${contact}` : '.'}</span>
      </div>
    )
  }
  return null
}

// E-postası doğrulanmamış kullanıcıya uyarı + yeniden gönderme
export function VerifyBanner({ user }) {
  const [state, setState] = useState(null) // null | 'busy' | { ok, text }
  if (!user || user.emailVerified) return null
  const resend = async () => {
    setState('busy')
    try {
      await api('/auth/verify/resend', { method: 'POST' })
      setState({ ok: true, text: `Doğrulama bağlantısı ${user.email} adresine gönderildi.` })
    } catch (e) {
      setState({ ok: false, text: e.message })
    }
  }
  return (
    <div className="no-print flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-violet-500/30 bg-violet-500/10 px-4 py-2.5 text-sm text-violet-200 sm:px-8">
      <MailWarning size={16} className="shrink-0" />
      <span className="flex-1">
        {state?.text || <>E-posta adresiniz (<b>{user.email}</b>) doğrulanmadı. Şifrenizi unutursanız hesabınıza ulaşabilmeniz için gelen kutunuzdaki bağlantıya tıklayın.</>}
      </span>
      {!state?.ok && (
        <button className="cursor-pointer rounded-md border border-violet-400/40 px-2.5 py-1 text-xs font-semibold hover:bg-violet-500/20 disabled:opacity-50" disabled={state === 'busy'} onClick={resend}>
          {state === 'busy' ? 'Gönderiliyor…' : 'Bağlantıyı tekrar gönder'}
        </button>
      )}
    </div>
  )
}

// Kenar çubuğundaki küçük paket etiketi
export function PlanChip({ billing }) {
  if (!billing) return null
  const { status, daysLeft, plan, period } = billing
  const text = status === 'askida' ? 'Askıda' : status === 'bitti' ? 'Süresi doldu' : status === 'deneme' ? `Deneme · ${daysLeft} gün` : `${PLAN_LABEL[plan] || plan}${PERIODS[period] ? ` · ${PERIODS[period].label}` : ''}`
  const cls = { deneme: 'text-sky-300 bg-sky-500/10', aktif: 'text-emerald-300 bg-emerald-500/10', bitti: 'text-amber-300 bg-amber-500/10', askida: 'text-red-300 bg-red-500/10' }[status]
  return <span className={`mt-0.5 inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${cls}`}>{text}</span>
}

// Askıya alınan servis paneli kullanamaz
export function SuspendedScreen({ billing, onLogout }) {
  const contact = contactOf(billing)
  return (
    <div className="grid min-h-screen place-items-center px-4">
      <div className="card w-full max-w-md bg-zinc-900 p-8 text-center">
        <Logo />
        <div className="mx-auto mt-6 grid h-12 w-12 place-items-center rounded-full bg-red-500/15 text-red-400"><Ban size={22} /></div>
        <h1 className="mt-4 text-lg font-bold">Servis hesabınız askıya alındı</h1>
        {billing.reason && <p className="mt-2 rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-sm text-zinc-300">{billing.reason}</p>}
        <p className="mt-3 text-sm text-zinc-400">Verileriniz silinmedi. Hesabı yeniden açmak için bizimle iletişime geçin{contact ? `: ${contact}` : '.'}</p>
        <button className="btn btn-ghost mt-6 border border-zinc-700" onClick={onLogout}><LogOut size={16} /> Çıkış yap</button>
      </div>
    </div>
  )
}
