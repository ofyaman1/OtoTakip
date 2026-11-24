// Yönetici hesabında iki adımlı doğrulama: açma, kurtarma kodları, kapatma
import { useState } from 'react'
import { Copy, Download, ShieldCheck, ShieldOff } from 'lucide-react'
import { api } from '../api'
import { Field } from '../components/ui'

export default function TwoFactor({ admin, onAdmin }) {
  const [pw, setPw] = useState('')
  const [code, setCode] = useState('')
  const [setup, setSetup] = useState(null) // { secret, qr }
  const [codes, setCodes] = useState(null) // kurtarma kodları (bir kez gösterilir)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const run = (fn) => async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try { await fn() } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  const reset = () => { setPw(''); setCode(''); setSetup(null); setError('') }

  const start = run(async () => {
    const r = await api('/admin/2fa/setup', { method: 'POST', body: { adminPassword: pw } })
    const { default: QRCode } = await import('qrcode')
    const qr = await QRCode.toDataURL(r.otpauth, { margin: 1, width: 180, color: { dark: '#09090b', light: '#ffffff' } })
    setPw('')
    setSetup({ ...r, qr })
  })
  const enable = run(async () => {
    const r = await api('/admin/2fa/enable', { method: 'POST', body: { code } })
    reset()
    setCodes(r.recoveryCodes)
    onAdmin(r.admin)
  })
  const disable = run(async () => {
    const r = await api('/admin/2fa/disable', { method: 'POST', body: { adminPassword: pw, code } })
    reset()
    onAdmin(r.admin)
  })
  const download = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([`OtoTakip yönetim kurtarma kodları\nHer kod yalnızca bir kez kullanılabilir.\n\n${codes.join('\n')}\n`], { type: 'text/plain' }))
    a.download = 'ototakip-yonetim-kurtarma-kodlari.txt'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 10e3)
  }

  const err = error && <div className="text-sm text-red-400" role="status">{error}</div>
  const pwField = <Field label="Yönetici şifreniz"><input type="password" className="input" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" required /></Field>

  if (codes) {
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2 font-semibold text-emerald-300"><ShieldCheck size={18} /> İki adımlı doğrulama açıldı</div>
        <p className="text-sm text-zinc-300">Telefonunuzu kaybederseniz bu kodlarla girersiniz. <b>Her kod bir kez kullanılır ve bir daha gösterilmez</b>; güvenli bir yere kaydedin.</p>
        <div className="grid grid-cols-2 gap-2 font-mono text-sm">{codes.map((c) => <div key={c} className="rounded-lg bg-zinc-950 px-3 py-2 text-center">{c}</div>)}</div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigator.clipboard?.writeText(codes.join('\n'))}><Copy size={14} /> Kopyala</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={download}><Download size={14} /> İndir (.txt)</button>
          <button type="button" className="btn btn-primary btn-sm ml-auto" onClick={() => setCodes(null)}>Kaydettim</button>
        </div>
      </div>
    )
  }
  if (admin.twoFactor) {
    return (
      <form onSubmit={disable} className="space-y-3">
        <div className="flex items-center gap-2 font-semibold text-emerald-300"><ShieldCheck size={18} /> İki adımlı doğrulama açık</div>
        <p className="text-sm text-zinc-400">Kalan kurtarma kodu: <b className={admin.recoveryLeft <= 2 ? 'text-amber-300' : 'text-zinc-200'}>{admin.recoveryLeft}</b>. Yeni kod için kapatıp yeniden açın.</p>
        {pwField}
        <Field label="Uygulama kodu veya kurtarma kodu"><input className="input font-mono" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="one-time-code" required /></Field>
        {err}
        <button className="btn btn-ghost w-full border border-zinc-700" disabled={busy}><ShieldOff size={16} /> Kapat</button>
      </form>
    )
  }
  if (setup) {
    return (
      <form onSubmit={enable} className="space-y-3">
        <p className="text-sm text-zinc-300">Google Authenticator veya Microsoft Authenticator ile karekodu okutun. Okutamıyorsanız anahtarı elle girin.</p>
        <div className="mx-auto w-fit rounded-xl bg-white p-2"><img src={setup.qr} alt="Doğrulama uygulaması için karekod" width={180} height={180} /></div>
        <div className="rounded-lg bg-zinc-950 p-3 font-mono text-xs break-all text-zinc-300">{setup.secret.match(/.{1,4}/g).join(' ')}</div>
        <Field label="Uygulamadaki 6 haneli kod"><input className="input text-center font-mono text-lg tracking-[0.3em]" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoComplete="one-time-code" required autoFocus /></Field>
        {err}
        <div className="flex gap-2">
          <button className="btn btn-primary flex-1" disabled={busy || code.length !== 6}>Doğrula ve aç</button>
          <button type="button" className="btn btn-ghost" onClick={reset}>Vazgeç</button>
        </div>
      </form>
    )
  }
  return (
    <form onSubmit={start} className="space-y-3">
      <div className="flex items-center gap-2 font-semibold text-zinc-300"><ShieldOff size={18} /> İki adımlı doğrulama kapalı</div>
      <p className="text-sm text-zinc-400">Açınca girişte şifrenizle birlikte telefonunuzdaki 6 haneli kod da istenir. Diğer cihazlardaki yönetici oturumları kapanır.</p>
      {pwField}
      {err}
      <button className="btn btn-primary w-full" disabled={busy}>Kurulumu başlat</button>
    </form>
  )
}
