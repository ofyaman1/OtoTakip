// E-postadaki bağlantıların açtığı sayfalar: şifre sıfırlama (/sifre-sifirla) ve e-posta doğrulama (/dogrula)
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CircleCheck, CircleX, Loader2 } from 'lucide-react'
import { Field, Logo } from './components/ui'
import { api } from './api'
import { useStore } from './store'

// Bağlantı anahtarını adres çubuğundan ve geçmişten kaldırır; başka siteye yönlendirmede de gönderilmez
function useLinkToken() {
  const [params] = useSearchParams()
  const [token] = useState(() => params.get('t') || '')
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'referrer'
    meta.content = 'no-referrer'
    document.head.appendChild(meta)
    if (params.get('t')) window.history.replaceState(null, '', window.location.pathname)
    return () => meta.remove()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return token
}

const Shell = ({ children }) => (
  <div className="grid min-h-screen place-items-center px-4 py-10">
    <div className="card w-full max-w-sm bg-zinc-900 p-8 shadow-2xl">
      <Logo />
      {children}
    </div>
  </div>
)

const Bad = ({ text }) => (
  <>
    <div className="mt-6 flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300"><CircleX size={16} className="mt-0.5 shrink-0" /> {text}</div>
    <Link to="/giris?unuttum=1" className="btn btn-ghost mt-5 w-full border border-zinc-700">Yeni bağlantı iste</Link>
  </>
)

export function ResetPassword() {
  const token = useLinkToken()
  const [state, setState] = useState({ loading: true })
  const [f, setF] = useState({ password: '', again: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!token) return setState({ error: 'Bağlantı eksik. E-postadaki bağlantıyı tam olarak açın.' })
    api(`/auth/reset/check?t=${encodeURIComponent(token)}`).then((r) => setState({ email: r.email })).catch((e) => setState({ error: e.message }))
  }, [token])

  const submit = async (e) => {
    e.preventDefault()
    if (f.password !== f.again) return setError('Şifreler aynı değil.')
    setBusy(true)
    setError('')
    try {
      const r = await api('/auth/reset', { method: 'POST', body: { token, password: f.password } })
      setState({ done: true, twoFactor: r.twoFactor })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Shell>
      <h1 className="mt-6 text-lg font-bold">Yeni şifre belirleyin</h1>
      {state.loading && <div className="mt-6 flex items-center gap-2 text-sm text-zinc-400"><Loader2 size={16} className="animate-spin" /> Bağlantı kontrol ediliyor…</div>}
      {state.error && <Bad text={state.error} />}
      {state.done && (
        <>
          <div className="mt-6 flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">
            <CircleCheck size={16} className="mt-0.5 shrink-0" /> Şifreniz değiştirildi. Tüm cihazlardaki oturumlarınız kapatıldı.
          </div>
          {state.twoFactor && <p className="mt-3 text-xs text-zinc-400">Hesabınızda iki adımlı doğrulama açık; girişte uygulama kodunuz da istenecek.</p>}
          <Link to="/giris" className="btn btn-primary mt-5 w-full">Giriş yap</Link>
        </>
      )}
      {state.email && !state.done && (
        <form onSubmit={submit} className="mt-4 space-y-3">
          <p className="text-sm text-zinc-400">{state.email} hesabı için yeni şifre.</p>
          <input type="email" value={state.email} autoComplete="username" readOnly hidden />
          <Field label="Yeni şifre (en az 8 karakter)"><input type="password" className="input" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} minLength={8} autoComplete="new-password" required autoFocus /></Field>
          <Field label="Yeni şifre (tekrar)"><input type="password" className="input" value={f.again} onChange={(e) => setF({ ...f, again: e.target.value })} minLength={8} autoComplete="new-password" required /></Field>
          {error && <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</div>}
          <button className="btn btn-primary w-full py-2.5" disabled={busy}>{busy ? 'Kaydediliyor…' : 'Şifreyi kaydet'}</button>
        </form>
      )}
    </Shell>
  )
}

export function VerifyEmail() {
  const token = useLinkToken()
  const { user, refreshUser } = useStore()
  const [state, setState] = useState({ loading: true })
  const sent = useRef(false) // StrictMode'da iki kez gönderilmesin (bağlantı tek kullanımlık)

  useEffect(() => {
    if (sent.current) return
    sent.current = true
    if (!token) return setState({ error: 'Bağlantı eksik. E-postadaki bağlantıyı tam olarak açın.' })
    api('/auth/verify', { method: 'POST', body: { token } })
      .then((r) => { setState({ email: r.email }); refreshUser?.().catch(() => {}) })
      .catch((e) => setState({ error: e.message }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  return (
    <Shell>
      <h1 className="mt-6 text-lg font-bold">E-posta doğrulama</h1>
      {state.loading && <div className="mt-6 flex items-center gap-2 text-sm text-zinc-400"><Loader2 size={16} className="animate-spin" /> Doğrulanıyor…</div>}
      {state.error && (
        <>
          <div className="mt-6 flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300"><CircleX size={16} className="mt-0.5 shrink-0" /> {state.error}</div>
          <Link to={user ? '/panel' : '/giris'} className="btn btn-ghost mt-5 w-full border border-zinc-700">{user ? 'Panele dön' : 'Giriş yap'}</Link>
        </>
      )}
      {state.email && (
        <>
          <div className="mt-6 flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">
            <CircleCheck size={16} className="mt-0.5 shrink-0" /> {state.email} adresi doğrulandı.
          </div>
          <Link to={user ? '/panel' : '/giris'} className="btn btn-primary mt-5 w-full">{user ? 'Panele git' : 'Giriş yap'}</Link>
        </>
      )}
    </Shell>
  )
}
