// Müşteri girişi (/portal/giris): araç sahibi telefon numarası ve şifresiyle kendi servis portalına girer
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Eye, EyeOff, Smartphone } from 'lucide-react'
import { Field } from './components/ui'
import SiteLogo from './components/SiteLogo'
import { api } from './api'

export default function PortalLogin() {
  const nav = useNavigate()
  const [f, setF] = useState({ phone: '', password: '', shopCode: '' })
  const [showCode, setShowCode] = useState(false)
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // Zaten giriş yapılmışsa doğrudan portala
  useEffect(() => {
    document.title = 'Müşteri Girişi'
    api('/portal/me').then(() => nav('/portal', { replace: true })).catch(() => {})
  }, [nav])

  const set = (k) => (e) => setF({ ...f, [k]: k === 'shopCode' ? e.target.value.toUpperCase() : e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api('/portal/login', { method: 'POST', body: { phone: f.phone, password: f.password, shopCode: showCode ? f.shopCode : '' } })
      nav('/portal', { replace: true })
    } catch (err) {
      if (err.code === 'need_shop_code') setShowCode(true)
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-screen place-items-center px-4 py-10">
      <div className="grid-bg pointer-events-none fixed inset-0 [mask-image:radial-gradient(circle,black,transparent_70%)]" />
      <div className="relative w-full max-w-sm">
        <Link to="/" className="mb-6 inline-flex items-center gap-1 text-sm text-zinc-400 hover:text-white"><ArrowLeft size={16} /> Ana sayfa</Link>
        <form onSubmit={submit} className="card bg-zinc-900 p-8 shadow-2xl">
          <SiteLogo />
          <div className="mt-6 flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-red-500/10 text-red-400"><Smartphone size={18} /></span>
            <div>
              <h1 className="text-lg font-bold leading-tight">Müşteri girişi</h1>
              <p className="text-xs text-zinc-400">Aracınızın servis durumunu ve geçmişini görün.</p>
            </div>
          </div>

          <div className="mt-6 space-y-3">
            <Field label="Telefon numarası">
              <input type="tel" className="input" value={f.phone} onChange={set('phone')} placeholder="05xx xxx xx xx" autoComplete="tel" inputMode="tel" required autoFocus />
            </Field>
            <Field label="Şifre">
              <div className="relative">
                <input type={showPw ? 'text' : 'password'} className="input !pr-10" value={f.password} onChange={set('password')} autoComplete="current-password" required />
                <button type="button" className="absolute inset-y-0 right-2 grid place-items-center px-1 text-zinc-500 hover:text-white" onClick={() => setShowPw(!showPw)} aria-label={showPw ? 'Şifreyi gizle' : 'Şifreyi göster'}>
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </Field>
            {showCode ? (
              <Field label="Servis kodu">
                <input className="input font-mono uppercase tracking-widest" value={f.shopCode} onChange={set('shopCode')} maxLength={6} placeholder="ör. K7M2QX" autoComplete="off" required />
              </Field>
            ) : (
              <button type="button" className="cursor-pointer text-xs text-zinc-400 hover:text-white" onClick={() => setShowCode(true)}>Birden fazla serviste kaydınız mı var?</button>
            )}
          </div>

          {error && <div className="mt-4 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300" role="alert">{error}</div>}

          <button className="btn btn-primary mt-6 w-full py-2.5" disabled={busy}>{busy ? 'Giriş yapılıyor…' : 'Giriş Yap'}</button>

          <div className="mt-5 space-y-1.5 text-center text-xs text-zinc-500">
            <p>Şifreniz yok ya da unuttunuz mu? Aracınızı getirdiğiniz servisten isteyin; size giriş bilgilerinizi ya da kişisel portal bağlantınızı gönderebilirler.</p>
            <p>Servis sahibi misiniz? <Link to="/giris" className="text-zinc-300 underline hover:text-white">Panele giriş yapın</Link></p>
          </div>
        </form>
      </div>
    </div>
  )
}
