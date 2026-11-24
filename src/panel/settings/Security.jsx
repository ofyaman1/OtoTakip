import { useEffect, useState } from 'react'
import { Copy, Download, ShieldCheck, ShieldOff } from 'lucide-react'
import { useStore } from '../../store'
import { api } from '../../api'
import { Field } from '../../components/ui'
import { SectionTitle } from './common'

export default function Security() {
  const { user, refreshUser } = useStore()
  const [setup, setSetup] = useState(null) // { secret, otpauth, qr }
  const [code, setCode] = useState('')
  const [codes, setCodes] = useState(null) // yeni kurtarma kodları (bir kez gösterilir)
  const [off, setOff] = useState({ password: '', code: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { setError('') }, [user.twoFactor])

  const run = async (fn) => {
    setBusy(true); setError('')
    try { await fn() } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  const start = () => run(async () => {
    const r = await api('/auth/2fa/setup', { method: 'POST' })
    // Karekod kütüphanesi yalnızca burada gerektiği için ayrı yüklenir
    const { default: QRCode } = await import('qrcode')
    const qr = await QRCode.toDataURL(r.otpauth, { margin: 1, width: 220, color: { dark: '#09090b', light: '#ffffff' } })
    setSetup({ ...r, qr })
  })
  const enable = (e) => { e.preventDefault(); run(async () => {
    const r = await api('/auth/2fa/enable', { method: 'POST', body: { code } })
    setCodes(r.recoveryCodes); setSetup(null); setCode('')
    await refreshUser()
  }) }
  const disable = (e) => { e.preventDefault(); run(async () => {
    await api('/auth/2fa/disable', { method: 'POST', body: off })
    setOff({ password: '', code: '' })
    await refreshUser()
  }) }
  const downloadCodes = () => {
    const blob = new Blob([`OtoTakip kurtarma kodları (${user.email})\nHer kod yalnızca bir kez kullanılabilir.\n\n${codes.join('\n')}\n`], { type: 'text/plain' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob); a.download = 'ototakip-kurtarma-kodlari.txt'; a.click(); URL.revokeObjectURL(a.href)
  }

  return (
    <>
      <SectionTitle title="İki adımlı doğrulama" desc="Girişte şifrenize ek olarak telefonunuzdaki doğrulama uygulamasından (Google Authenticator, Microsoft Authenticator vb.) 6 haneli bir kod istenir. Şifreniz ele geçse bile hesabınız korunur." />

      {codes && (
        <div className="card mb-5 border-emerald-500/40 p-5">
          <div className="flex items-center gap-2 font-semibold text-emerald-300"><ShieldCheck size={18} /> İki adımlı doğrulama açıldı</div>
          <p className="mt-2 text-sm text-zinc-300">Telefonunuzu kaybederseniz bu kurtarma kodlarıyla giriş yapabilirsiniz. <b>Her kod bir kez kullanılır ve bir daha gösterilmez</b>; güvenli bir yere kaydedin.</p>
          <div className="mt-4 grid grid-cols-2 gap-2 font-mono text-sm sm:grid-cols-4">
            {codes.map((c) => <div key={c} className="rounded-lg bg-zinc-950 px-3 py-2 text-center">{c}</div>)}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="btn btn-ghost btn-sm" onClick={() => navigator.clipboard?.writeText(codes.join('\n'))}><Copy size={14} /> Kopyala</button>
            <button className="btn btn-ghost btn-sm" onClick={downloadCodes}><Download size={14} /> İndir (.txt)</button>
            <button className="btn btn-primary btn-sm ml-auto" onClick={() => setCodes(null)}>Kaydettim</button>
          </div>
        </div>
      )}

      {user.twoFactor ? (
        <div className="card p-5">
          <div className="flex items-center gap-2 font-semibold text-emerald-300"><ShieldCheck size={18} /> Açık</div>
          <p className="mt-1 text-sm text-zinc-400">Kalan kurtarma kodu: <b className={user.recoveryLeft <= 2 ? 'text-amber-300' : 'text-zinc-200'}>{user.recoveryLeft}</b>. Yeni kod almak için kapatıp yeniden açabilirsiniz.</p>
          <form onSubmit={disable} className="mt-5 grid max-w-xl gap-3 border-t border-zinc-800 pt-5 sm:grid-cols-2">
            <div className="text-sm font-semibold sm:col-span-2">Kapat</div>
            <Field label="Şifreniz"><input type="password" className="input" value={off.password} onChange={(e) => setOff({ ...off, password: e.target.value })} autoComplete="current-password" required /></Field>
            <Field label="Uygulama kodu veya kurtarma kodu"><input className="input font-mono" value={off.code} onChange={(e) => setOff({ ...off, code: e.target.value })} autoComplete="one-time-code" required /></Field>
            <div className="sm:col-span-2"><button className="btn btn-ghost" disabled={busy}><ShieldOff size={16} /> İki adımlı doğrulamayı kapat</button></div>
          </form>
        </div>
      ) : setup ? (
        <form onSubmit={enable} className="card grid gap-6 p-5 md:grid-cols-[auto_1fr]">
          <div className="rounded-xl bg-white p-2"><img src={setup.qr} alt="Doğrulama uygulaması için karekod" width={220} height={220} /></div>
          <div className="space-y-3 text-sm">
            <ol className="list-decimal space-y-1 pl-5 text-zinc-300">
              <li>Telefonunuzda bir doğrulama uygulaması açın.</li>
              <li>Karekodu okutun. Okutamıyorsanız aşağıdaki anahtarı elle girin.</li>
              <li>Uygulamanın gösterdiği 6 haneli kodu yazıp onaylayın.</li>
            </ol>
            <div className="rounded-lg bg-zinc-950 p-3 font-mono text-xs break-all text-zinc-300">{setup.secret.match(/.{1,4}/g).join(' ')}</div>
            <Field label="6 haneli kod">
              <input className="input !w-40 text-center font-mono text-lg tracking-[0.3em]" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus required autoComplete="one-time-code" />
            </Field>
            <div className="flex gap-2">
              <button className="btn btn-primary" disabled={busy || code.length !== 6}>Doğrula ve aç</button>
              <button type="button" className="btn btn-ghost" onClick={() => { setSetup(null); setCode('') }}>Vazgeç</button>
            </div>
          </div>
        </form>
      ) : (
        <div className="card p-5">
          <div className="flex items-center gap-2 font-semibold text-zinc-300"><ShieldOff size={18} /> Kapalı</div>
          <p className="mt-1 text-sm text-zinc-400">Özellikle yönetici ve kasa yetkili hesaplar için açmanızı öneririz.</p>
          <button className="btn btn-primary mt-4" onClick={start} disabled={busy}>Kurulumu başlat</button>
        </div>
      )}
      {error && <div className="mt-4 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</div>}
    </>
  )
}
