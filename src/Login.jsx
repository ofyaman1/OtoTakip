import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from './api'
import { ArrowLeft } from 'lucide-react'
import { Field } from './components/ui'
import SiteLogo from './components/SiteLogo'
import { useStore } from './store'

export default function Login() {
  const nav = useNavigate()
  const { user, ready, login, login2fa, register } = useStore()
  const [params] = useSearchParams()
  // /giris?kayit=1 kayıt ekranını, /giris?unuttum=1 şifre sıfırlamayı açar
  const [mode, setMode] = useState(params.get('unuttum') ? 'unuttum' : params.get('kayit') ? 'kayit' : 'giris') // giris | kayit | unuttum
  const [forgotSent, setForgotSent] = useState(false)
  const [f, setF] = useState({ email: '', password: '', name: '', shopName: '', withDemo: true, acceptTerms: false })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [ticket, setTicket] = useState(null) // iki adımlı doğrulama bekleniyor
  const [code, setCode] = useState('')
  const [useRecovery, setUseRecovery] = useState(false)

  useEffect(() => {
    if (ready && user) nav('/panel', { replace: true })
  }, [ready, user, nav])

  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (mode === 'giris') {
        const r = await login({ email: f.email, password: f.password })
        if (r?.need2fa) return setTicket(r.ticket)
      } else await register(f)
      nav('/panel')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const submitCode = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const r = await login2fa({ ticket, code })
      if (r.recoveryLeft != null && r.recoveryLeft <= 2) alert(`Kurtarma kodu kullandınız. ${r.recoveryLeft} kurtarma kodunuz kaldı; Ayarlar > İki adımlı doğrulama'dan yenilerini oluşturun.`)
      nav('/panel')
    } catch (err) {
      setError(err.message)
      if (/tekrar giriş/.test(err.message)) { setTicket(null); setCode('') }
    } finally {
      setBusy(false)
    }
  }

  const submitForgot = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await api('/auth/forgot', { method: 'POST', body: { email: f.email } })
      setForgotSent(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (mode === 'unuttum') {
    const back = () => { setMode('giris'); setForgotSent(false); setError('') }
    return (
      <div className="grid min-h-screen place-items-center px-4 py-10">
        <div className="relative w-full max-w-sm">
          <button type="button" onClick={back} className="mb-6 inline-flex cursor-pointer items-center gap-1 text-sm text-zinc-400 hover:text-white"><ArrowLeft size={16} /> Girişe dön</button>
          <form onSubmit={submitForgot} className="card bg-zinc-900 p-8 shadow-2xl">
            <SiteLogo />
            <h1 className="mt-6 text-lg font-bold">Şifremi unuttum</h1>
            {forgotSent ? (
              <>
                <p className="mt-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">
                  {f.email} adresi kayıtlıysa şifre sıfırlama bağlantısı gönderildi. Gelen kutunuzu (ve istenmeyen klasörünü) kontrol edin. Bağlantı 1 saat geçerlidir.
                </p>
                <button type="button" className="btn btn-ghost mt-5 w-full border border-zinc-700" onClick={back}>Girişe dön</button>
              </>
            ) : (
              <>
                <p className="mt-1 text-sm text-zinc-400">Hesabınızın e-posta adresini yazın; şifrenizi yenilemeniz için bir bağlantı gönderelim.</p>
                <Field label="E-posta" className="mt-5"><input type="email" className="input" value={f.email} onChange={set('email')} autoComplete="email" required autoFocus /></Field>
                {error && <div className="mt-4 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</div>}
                <button className="btn btn-primary mt-5 w-full py-2.5" disabled={busy}>{busy ? 'Gönderiliyor…' : 'Bağlantı gönder'}</button>
                <p className="mt-3 text-center text-xs text-zinc-500">Personel hesaplarında servis yöneticiniz de şifrenizi sıfırlayabilir.</p>
              </>
            )}
          </form>
        </div>
      </div>
    )
  }

  if (ticket) {
    return (
      <div className="grid min-h-screen place-items-center px-4 py-10">
        <form onSubmit={submitCode} className="card relative w-full max-w-sm bg-zinc-900 p-8 shadow-2xl">
          <SiteLogo />
          <h1 className="mt-6 text-lg font-bold">İki adımlı doğrulama</h1>
          <p className="mt-1 text-sm text-zinc-400">
            {useRecovery ? 'Kurulumda kaydettiğiniz kurtarma kodlarından birini girin.' : 'Doğrulama uygulamanızdaki 6 haneli kodu girin.'}
          </p>
          <input
            className="input mt-5 text-center font-mono text-2xl tracking-[0.4em]" value={code} autoFocus required autoComplete="one-time-code"
            inputMode={useRecovery ? 'text' : 'numeric'} maxLength={useRecovery ? 9 : 6} placeholder={useRecovery ? 'XXXX-XXXX' : '000000'}
            onChange={(e) => setCode(useRecovery ? e.target.value.toUpperCase() : e.target.value.replace(/\D/g, ''))}
          />
          {error && <div className="mt-4 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</div>}
          <button className="btn btn-primary mt-5 w-full py-2.5" disabled={busy}>{busy ? 'Doğrulanıyor…' : 'Doğrula'}</button>
          <div className="mt-4 flex justify-between text-xs">
            <button type="button" className="cursor-pointer text-zinc-400 hover:text-white" onClick={() => { setUseRecovery(!useRecovery); setCode(''); setError('') }}>{useRecovery ? 'Uygulama kodu kullan' : 'Kurtarma kodu kullan'}</button>
            <button type="button" className="cursor-pointer text-zinc-400 hover:text-white" onClick={() => { setTicket(null); setCode(''); setError('') }}>Geri</button>
          </div>
        </form>
      </div>
    )
  }

  return (
    <div className="grid min-h-screen place-items-center px-4 py-10">
      <div className="grid-bg pointer-events-none fixed inset-0 [mask-image:radial-gradient(circle,black,transparent_70%)]" />
      <div className="relative w-full max-w-sm">
        <Link to="/" className="mb-6 inline-flex items-center gap-1 text-sm text-zinc-400 hover:text-white"><ArrowLeft size={16} /> Ana sayfa</Link>
        <form onSubmit={submit} className="card bg-zinc-900 p-8 shadow-2xl">
          <SiteLogo />
          <div className="mt-6 grid grid-cols-2 gap-1 rounded-lg bg-zinc-950 p-1">
            {[['giris', 'Giriş Yap'], ['kayit', 'Kayıt Ol']].map(([k, l]) => (
              <button type="button" key={k} onClick={() => { setMode(k); setError('') }} className={`cursor-pointer rounded-md py-2 text-sm font-semibold ${mode === k ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'}`}>{l}</button>
            ))}
          </div>

          <div className="mt-6 space-y-3">
            {mode === 'kayit' && (
              <>
                <Field label="Adınız"><input className="input" value={f.name} onChange={set('name')} autoComplete="name" required /></Field>
                <Field label="Servis / işletme adı"><input className="input" value={f.shopName} onChange={set('shopName')} autoComplete="organization" required /></Field>
              </>
            )}
            <Field label="E-posta"><input type="email" className="input" value={f.email} onChange={set('email')} autoComplete="email" required autoFocus /></Field>
            <Field label="Şifre">
              <input type="password" className="input" value={f.password} onChange={set('password')} minLength={mode === 'kayit' ? 8 : undefined} autoComplete={mode === 'kayit' ? 'new-password' : 'current-password'} required />
            </Field>
            {mode === 'giris' && (
              <div className="text-right">
                <button type="button" className="cursor-pointer text-xs text-zinc-400 hover:text-white" onClick={() => { setMode('unuttum'); setError('') }}>Şifremi unuttum</button>
              </div>
            )}
            {mode === 'kayit' && (
              <label className="flex cursor-pointer items-center gap-2 pt-1 text-sm text-zinc-400">
                <input type="checkbox" className="accent-red-600" checked={f.withDemo} onChange={set('withDemo')} /> Örnek verilerle başla
              </label>
            )}
            {mode === 'kayit' && (
              <label className="flex cursor-pointer items-start gap-2 pt-1 text-xs leading-relaxed text-zinc-400">
                <input type="checkbox" className="mt-0.5 shrink-0 accent-red-600" checked={f.acceptTerms} onChange={set('acceptTerms')} required />
                <span>
                  <Link to="/yasal/kosullar" target="_blank" className="text-zinc-200 underline hover:text-white">Kullanım Koşulları</Link>'nı ve{' '}
                  <Link to="/yasal/mesafeli" target="_blank" className="text-zinc-200 underline hover:text-white">Mesafeli Satış Sözleşmesi</Link>'ni okudum, kabul ediyorum.{' '}
                  Kişisel verilerimin <Link to="/yasal/kvkk" target="_blank" className="text-zinc-200 underline hover:text-white">KVKK Aydınlatma Metni</Link> kapsamında işleneceğini biliyorum.
                </span>
              </label>
            )}
          </div>

          {error && <div className="mt-4 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</div>}

          <button className="btn btn-primary mt-6 w-full py-2.5" disabled={busy}>
            {busy ? 'Lütfen bekleyin…' : mode === 'giris' ? 'Giriş Yap' : 'Hesap Oluştur'}
          </button>
          {mode === 'kayit' && <p className="mt-3 text-center text-xs text-zinc-500">Şifre en az 8 karakter olmalıdır.</p>}
        </form>
      </div>
    </div>
  )
}
