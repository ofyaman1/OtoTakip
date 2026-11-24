import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, Ban, Building2, CalendarClock, CircleCheck, History, KeyRound, LogOut, Search, ShieldCheck, Tag, Users, Wallet, Globe, Scale, DatabaseBackup } from 'lucide-react'
import SiteEditor from './SiteEditor'
import TwoFactor from './TwoFactor'
import Backups from './Backups'
import LegalEditor from './LegalEditor'
import { api } from '../api'
import { Empty, Field, Logo, Modal, Stat } from '../components/ui'
import { fmtDate, fmtTL } from '../utils'
import { PERIODS, PLAN_LABEL, STATUS, periodOffer } from '../plans'
import { ROLES } from '../roles'
import { SHOP_FEATURES } from '../features'

// ---------- yardımcılar ----------
const TONE = {
  sky: 'bg-sky-500/10 text-sky-300 ring-sky-500/30',
  emerald: 'bg-emerald-500/10 text-emerald-300 ring-emerald-500/30',
  amber: 'bg-amber-500/10 text-amber-300 ring-amber-500/30',
  red: 'bg-red-500/10 text-red-300 ring-red-500/30',
}
const StatusBadge = ({ status }) => (
  <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${TONE[STATUS[status]?.tone]}`}>{STATUS[status]?.label}</span>
)
// SQLite datetime('now') UTC ve "Z"siz gelir; ISO olanlar olduğu gibi
const toDate = (s) => (s ? new Date(/Z$|[+-]\d\d:\d\d$/.test(s) ? s : s.replace(' ', 'T') + 'Z') : null)
const fmtDT = (s) => (s ? toDate(s).toLocaleString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—')
function ago(s) {
  if (!s) return 'hiç'
  const d = Math.floor((Date.now() - toDate(s)) / 864e5)
  return d <= 0 ? 'bugün' : d === 1 ? 'dün' : d < 30 ? `${d} gün önce` : fmtDate(toDate(s).toISOString().slice(0, 10), { day: 'numeric', month: 'short', year: 'numeric' })
}
const leftText = (s) => (s.daysLeft < 0 ? `${-s.daysLeft} gün geçti` : s.daysLeft === 0 ? 'bugün bitiyor' : `${s.daysLeft} gün kaldı`)

// ---------- giriş ----------
function AdminLogin({ onDone }) {
  const [f, setF] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [ticket, setTicket] = useState(null) // iki adımlı doğrulama bekleniyor
  const [code, setCode] = useState('')
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const r = ticket ? await api('/admin/login/2fa', { method: 'POST', body: { ticket, code } }) : await api('/admin/login', { method: 'POST', body: f })
      if (r.need2fa) return setTicket(r.ticket)
      if (r.usedRecovery && r.admin.recoveryLeft <= 2) alert(`${r.admin.recoveryLeft} kurtarma kodunuz kaldı. Hesabım bölümünden yenilerini oluşturun.`)
      onDone(r.admin)
    } catch (err) {
      setError(err.message)
      if (ticket && /tekrar giriş/.test(err.message)) { setTicket(null); setCode('') }
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="grid min-h-screen place-items-center px-4">
      <form onSubmit={submit} className="card w-full max-w-sm bg-zinc-900 p-8 shadow-2xl">
        <Logo />
        <div className="mt-5 flex items-center gap-2 text-sm font-semibold text-zinc-300"><ShieldCheck size={16} className="text-red-400" /> Platform yönetimi</div>
        <p className="mt-1 text-xs text-zinc-500">Bu giriş servis hesaplarından ayrıdır.</p>
        {ticket ? (
          <Field label="Uygulamadaki 6 haneli kod veya kurtarma kodu" className="mt-5"><input key="code" className="input text-center font-mono text-lg" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="one-time-code" required autoFocus /></Field>
        ) : <div className="mt-5 space-y-3">
          <Field label="E-posta"><input type="email" className="input" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="username" required autoFocus /></Field>
          <Field label="Şifre"><input type="password" className="input" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="current-password" required /></Field>
        </div>}
        {error && <div className="mt-4 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</div>}
        <button className="btn btn-primary mt-6 w-full py-2.5" disabled={busy}>{busy ? 'Lütfen bekleyin…' : ticket ? 'Doğrula' : 'Giriş Yap'}</button>
        {ticket && <button type="button" className="btn btn-ghost mt-2 w-full" onClick={() => { setTicket(null); setCode(''); setError('') }}>Geri</button>}
      </form>
    </div>
  )
}

// ---------- yöneticinin kendi hesabı: şifre ve iki adımlı doğrulama ----------
function AccountModal({ admin, onAdmin, onClose }) {
  const [f, setF] = useState({ current: '', next: '', again: '' })
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    if (f.next !== f.again) return setMsg({ ok: false, text: 'Yeni şifreler aynı değil.' })
    setBusy(true)
    setMsg(null)
    try {
      await api('/admin/password', { method: 'POST', body: { current: f.current, next: f.next } })
      setMsg({ ok: true, text: 'Şifreniz değiştirildi. Diğer cihazlardaki yönetici oturumları kapatıldı.' })
      setF({ current: '', next: '', again: '' })
    } catch (err) {
      setMsg({ ok: false, text: err.message })
    } finally {
      setBusy(false)
    }
  }
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return (
    <Modal open onClose={onClose} title="Hesabım">
      <TwoFactor admin={admin} onAdmin={onAdmin} />
      <form onSubmit={submit} className="mt-6 space-y-3 border-t border-zinc-800 pt-5">
        <div className="font-semibold text-zinc-300">Şifremi değiştir</div>
        <Field label="Mevcut şifre"><input type="password" className="input" value={f.current} onChange={set('current')} autoComplete="current-password" required /></Field>
        <Field label="Yeni şifre (en az 12 karakter)"><input type="password" className="input" value={f.next} onChange={set('next')} autoComplete="new-password" minLength={12} required /></Field>
        <Field label="Yeni şifre (tekrar)"><input type="password" className="input" value={f.again} onChange={set('again')} autoComplete="new-password" minLength={12} required /></Field>
        {msg && <div className={`text-sm ${msg.ok ? 'text-emerald-400' : 'text-red-400'}`} role="status">{msg.text}</div>}
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Kaydediliyor…' : 'Şifreyi değiştir'}</button>
      </form>
    </Modal>
  )
}

// ---------- servis kullanıcısının şifresini sıfırlama ----------
function ResetUserPassword({ shopId, user, onClose }) {
  const [mode, setMode] = useState('auto')
  const [pw, setPw] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const r = await api(`/admin/shops/${shopId}/users/${user.id}/password`, { method: 'POST', body: mode === 'auto' ? {} : { password: pw } })
      setResult(r.password)
      setPw('')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal open onClose={onClose} title={`Şifre sıfırla: ${user.name}`}>
      {result ? (
        <div className="space-y-3">
          <p className="text-sm text-zinc-300">{user.email} hesabının yeni şifresi:</p>
          <div className="flex items-center gap-2">
            <code className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-lg tracking-wide">{result}</code>
            <button className="btn btn-ghost btn-sm border border-zinc-700" onClick={() => navigator.clipboard?.writeText(result).then(() => setCopied(true))}>{copied ? 'Kopyalandı' : 'Kopyala'}</button>
          </div>
          <p className="text-xs text-zinc-500">Bu şifre bir daha gösterilmez. Kullanıcıya güvenli bir yoldan (telefon, birebir mesaj) iletin; girişten sonra "Şifremi değiştir" ile değiştirmesini isteyin. Kullanıcının açık oturumları kapatıldı.</p>
          <button className="btn btn-primary w-full" onClick={onClose}>Tamam</button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <p className="text-sm text-zinc-400">{user.email} hesabının şifresi değişecek ve açık oturumları kapanacak. İşlem servisin işlem geçmişine yazılır.</p>
          <label className="flex cursor-pointer items-center gap-2 text-sm"><input type="radio" className="accent-red-600" checked={mode === 'auto'} onChange={() => setMode('auto')} /> Güçlü bir şifre üret</label>
          <label className="flex cursor-pointer items-center gap-2 text-sm"><input type="radio" className="accent-red-600" checked={mode === 'manual'} onChange={() => setMode('manual')} /> Şifreyi ben yazacağım</label>
          {mode === 'manual' && <input type="text" className="input font-mono" value={pw} onChange={(e) => setPw(e.target.value)} minLength={8} maxLength={200} placeholder="En az 8 karakter" autoComplete="off" required autoFocus />}
          {error && <div className="text-sm text-red-400" role="status">{error}</div>}
          <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Sıfırlanıyor…' : 'Şifreyi sıfırla'}</button>
        </form>
      )}
    </Modal>
  )
}

// ---------- servisi kalıcı silme ----------
function DeleteShop({ shop, onDeleted }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [pw, setPw] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api(`/admin/shops/${shop.id}`, { method: 'DELETE', body: { confirmName: name, adminPassword: pw } })
      onDeleted()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }
  return (
    <section className="rounded-xl border border-red-500/30 p-4">
      <h4 className="text-sm font-bold text-red-300">Servis hesabını sil</h4>
      <p className="mt-1 text-sm text-zinc-400">
        Servisin <b className="text-zinc-200">{shop.users} kullanıcısı, {shop.customers} müşterisi, {shop.vehicles} aracı, {shop.workOrders} iş emri</b> ve diğer tüm kayıtları kalıcı olarak silinir. <b className="text-red-300">Geri alınamaz.</b>
        {' '}Servis verisini isterse önce kendi panelinden (Ayarlar › KVKK) dışa aktarmasını isteyin. Yalnızca erişimi kesmek istiyorsanız askıya almak yeterlidir.
      </p>
      {!open ? (
        <button className="btn btn-sm mt-3 border border-red-500/40 text-red-300 hover:bg-red-500/10" onClick={() => setOpen(true)}>Silme işlemine başla</button>
      ) : (
        <form onSubmit={submit} className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label={`Onay için servis adını yazın: ${shop.name}`}>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" required autoFocus />
          </Field>
          <Field label="Yönetici şifreniz">
            <input type="password" className="input" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" required />
          </Field>
          {error && <div className="text-sm text-red-400 sm:col-span-2" role="status">{error}</div>}
          <div className="flex gap-2 sm:col-span-2">
            <button className="btn btn-sm bg-red-600 text-white hover:bg-red-500 disabled:opacity-50" disabled={busy || name.trim() !== shop.name || !pw}>{busy ? 'Siliniyor…' : 'Kalıcı olarak sil'}</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setOpen(false); setName(''); setPw(''); setError('') }}>Vazgeç</button>
          </div>
        </form>
      )}
    </section>
  )
}

// ---------- servis detayı ----------
function ShopModal({ id, pricing, onClose, onChanged, onDeleted }) {
  const [resetFor, setResetFor] = useState(null)
  const [d, setD] = useState(null)
  const [form, setForm] = useState(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)

  const load = useCallback(async () => {
    const r = await api(`/admin/shops/${id}`)
    setD(r)
    setForm({ plan: r.shop.plan, period: r.shop.period || 'yillik', price: r.shop.price ?? '', endsAt: r.shop.endsAt, note: r.shop.note })
  }, [id])
  useEffect(() => { load().catch((e) => setMsg({ ok: false, text: e.message })) }, [load])

  const act = async (path, body, method = 'POST', okText = 'Kaydedildi.') => {
    setBusy(true)
    setMsg(null)
    try {
      await api(`/admin/shops/${id}${path}`, { method, body })
      await load()
      onChanged()
      setMsg({ ok: true, text: okText, at: path })
      return true
    } catch (e) {
      setMsg({ ok: false, text: e.message, at: path })
      return false
    } finally {
      setBusy(false)
    }
  }

  // Ödeme alındı: Tam Paket'e geçirir ve seçili dönemi ekler. Denemeden ya da süresi bitmişken
  // geçişte dönem bugünden başlar (kalan deneme günleri eklenmez); aktif abonelikte bitişin üstüne eklenir.
  const startPeriod = async () => {
    const p = PERIODS[form.period]
    const price = form.price === '' ? pricing?.periods[form.period]?.price : Number(form.price)
    if (!confirm(`${s.name}: ${p.label} dönem başlatılsın mı? Tutar ${fmtTL(price)} (KDV hariç).`)) return
    const fresh = s.plan !== 'tam' || s.status === 'bitti'
    const today = new Date().toISOString().slice(0, 10)
    setBusy(true)
    setMsg(null)
    try {
      await api(`/admin/shops/${id}/billing`, { method: 'PATCH', body: { plan: 'tam', period: form.period, price: form.price, ...(fresh ? { endsAt: today } : {}) } })
      await api(`/admin/shops/${id}/extend`, { method: 'POST', body: { months: p.months } })
      await load()
      onChanged()
      setMsg({ ok: true, text: `${p.label} dönem başlatıldı.` })
    } catch (e) {
      setMsg({ ok: false, text: e.message })
    } finally {
      setBusy(false)
    }
  }

  const s = d?.shop
  return (
    <Modal open onClose={onClose} title={s ? s.name : 'Servis'} wide>
      {!s ? <div className="text-sm text-zinc-500">{msg?.text || 'Yükleniyor…'}</div> : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <StatusBadge status={s.status} />
            <span className="text-zinc-400">Sahibi: <span className="text-zinc-200">{s.ownerName}</span> · {s.ownerEmail}</span>
            {s.phone && <span className="text-zinc-400">Tel: <span className="text-zinc-200">{s.phone}</span></span>}
            {s.city && <span className="text-zinc-400">{s.city}</span>}
            <span className="text-zinc-500">Kayıt: {fmtDT(s.createdAt)}</span>
          </div>
          {s.status === 'askida' && <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">Askıda: {s.reason}</div>}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[['Aktif kullanıcı', s.users], ['Müşteri', s.customers], ['Araç', s.vehicles], ['İş emri (30 gün)', `${s.wo30} / ${s.workOrders}`]].map(([l, v]) => (
              <div key={l} className="rounded-lg border border-zinc-800 bg-zinc-950/50 p-3"><div className="text-xs text-zinc-500">{l}</div><div className="mt-1 text-lg font-bold">{v}</div></div>
            ))}
          </div>

          {/* Abonelik */}
          <section className="rounded-xl border border-zinc-800 p-4">
            <h4 className="mb-3 text-sm font-bold">Abonelik</h4>
            <form
              className="grid gap-3 sm:grid-cols-3"
              onSubmit={(e) => { e.preventDefault(); act('/billing', form, 'PATCH') }}
            >
              <Field label="Paket">
                <select className="input" value={form.plan} onChange={(e) => setForm({ ...form, plan: e.target.value, period: form.period || 'yillik' })}>
                  {Object.entries(PLAN_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </Field>
              <Field label="Dönem">
                <select className="input" value={form.period} disabled={form.plan !== 'tam'} onChange={(e) => setForm({ ...form, period: e.target.value })}>
                  {Object.entries(PERIODS).map(([k, p]) => <option key={k} value={k}>{p.label} · {fmtTL(pricing?.periods[k]?.price)}</option>)}
                </select>
              </Field>
              <Field label="Anlaşılan fiyat (boş = liste fiyatı)">
                <input
                  type="number" min="0" className="input" value={form.price} disabled={form.plan !== 'tam'}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  placeholder={form.plan === 'tam' ? `${fmtTL(pricing?.periods[form.period]?.price)} (liste)` : '—'}
                />
              </Field>
              <Field label={`Bitiş tarihi (${leftText(s)})`}>
                <input type="date" className="input" value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} required />
              </Field>
              <div className="flex items-end gap-2 sm:col-span-2">
                <button type="button" className="btn btn-ghost btn-sm flex-1 border border-zinc-700" disabled={busy} onClick={() => act('/extend', { days: 30 }, 'POST', '30 gün uzatıldı.')}>+30 gün</button>
                {s.plan === 'tam' && s.period && (
                  <button type="button" className="btn btn-ghost btn-sm flex-1 border border-zinc-700" disabled={busy} onClick={() => act('/extend', { months: PERIODS[s.period].months }, 'POST', `${PERIODS[s.period].label} dönem eklendi.`)}>+1 dönem ({PERIODS[s.period].label.toLocaleLowerCase('tr')})</button>
                )}
              </div>
              <Field label="Not (yalnızca yöneticiler görür)" className="sm:col-span-3">
                <textarea className="input min-h-16" value={form.note} maxLength={1000} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="ör. Havale ile yıllık ödedi, fatura no…" />
              </Field>
              <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
                <button className="btn btn-primary btn-sm" disabled={busy}>Kaydet</button>
                <button type="button" className="btn btn-sm bg-emerald-600 text-white hover:bg-emerald-500" disabled={busy} onClick={startPeriod} title="Tam Paket'e geçirir ve seçili dönemi ekler">
                  <Wallet size={14} /> Ödeme alındı · {PERIODS[form.period]?.label} dönemi başlat
                </button>
                {msg && !msg.at?.startsWith('/features') && <span className={`text-xs ${msg.ok ? 'text-emerald-400' : 'text-red-400'}`} role="status">{msg.text}</span>}
              </div>
            </form>
          </section>

          {/* Servise özel özellikler */}
          <section className="rounded-xl border border-zinc-800 p-4">
            <h4 className="mb-1 text-sm font-bold">Servise özel özellikler</h4>
            <p className="text-sm text-zinc-400">Yalnızca bu serviste açılır; diğer servisler etkilenmez. Servis sayfayı yenileyince görür.</p>
            <ul className="mt-3 divide-y divide-zinc-800">
              {Object.entries(SHOP_FEATURES).map(([k, f]) => (
                <li key={k} className="flex items-center gap-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold">{f.label}</div>
                    <div className="text-xs text-zinc-500">{f.desc}</div>
                  </div>
                  <button
                    type="button" role="switch" aria-checked={d.features[k]} aria-label={f.label} disabled={busy}
                    className={`relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition disabled:opacity-50 ${d.features[k] ? 'bg-emerald-600' : 'bg-zinc-700'}`}
                    onClick={() => act(`/features/${k}`, { enabled: !d.features[k] }, 'PUT', `${f.label} ${d.features[k] ? 'kapatıldı' : 'açıldı'}.`)}
                  >
                    <span className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition ${d.features[k] ? 'translate-x-5' : ''}`} />
                  </button>
                </li>
              ))}
            </ul>
            {msg?.at?.startsWith('/features') && <div className={`text-xs ${msg.ok ? 'text-emerald-400' : 'text-red-400'}`} role="status">{msg.text}</div>}
          </section>

          {/* Askı */}
          <section className="rounded-xl border border-zinc-800 p-4">
            <h4 className="mb-1 text-sm font-bold">Erişim</h4>
            {s.status === 'askida' ? (
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-sm text-zinc-400">Servis şu an paneli kullanamıyor. Veriler duruyor.</p>
                <button className="btn btn-sm bg-emerald-600 text-white hover:bg-emerald-500" disabled={busy} onClick={() => act('/resume', undefined, 'POST', 'Askı kaldırıldı.')}><CircleCheck size={14} /> Askıyı kaldır</button>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-sm text-zinc-400">Askıya alınan servis panele giremez; yazdığınız neden kendisine gösterilir. Veriler silinmez.</p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input className="input flex-1" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder="Neden (ör. Ödeme alınamadı, lütfen bizi arayın)" />
                  <button
                    className="btn btn-sm border border-red-500/40 text-red-300 hover:bg-red-500/10"
                    disabled={busy || !reason.trim()}
                    onClick={async () => { if (confirm(`${s.name} askıya alınsın mı? Servisin tüm kullanıcıları panele erişemeyecek.`) && await act('/suspend', { reason }, 'POST', 'Servis askıya alındı.')) setReason('') }}
                  ><Ban size={14} /> Askıya al</button>
                </div>
              </div>
            )}
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section>
              <h4 className="mb-2 text-sm font-bold">Kullanıcılar</h4>
              <ul className="divide-y divide-zinc-800 rounded-xl border border-zinc-800 text-sm">
                {d.users.map((u) => (
                  <li key={u.id} className="flex items-center justify-between gap-3 px-3 py-2">
                    <span className="min-w-0">
                      <span className={`block truncate font-medium ${u.active ? '' : 'text-zinc-500 line-through'}`}>{u.name}{u.owner && <span className="ml-1.5 text-[10px] font-semibold text-red-400">SAHİBİ</span>}</span>
                      <span className="block truncate text-xs text-zinc-500">{u.email}{!u.emailVerified && <span className="ml-1 text-violet-300">· doğrulanmadı</span>}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2 text-xs text-zinc-400">
                      <span className="text-right">{ROLES[u.role]?.label || u.role}{u.twoFactor && <span className="ml-1 text-emerald-400" title="İki adımlı doğrulama açık">· 2FA</span>}</span>
                      <button className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white" title="Şifresini sıfırla" aria-label={`${u.name} şifresini sıfırla`} onClick={() => setResetFor(u)}><KeyRound size={14} /></button>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
            <section>
              <h4 className="mb-2 text-sm font-bold">Son girişler</h4>
              {d.logins.length === 0 ? <Empty>Kayıtlı giriş yok.</Empty> : (
                <ul className="divide-y divide-zinc-800 rounded-xl border border-zinc-800 text-sm">
                  {d.logins.map((l, i) => (
                    <li key={i} className="flex justify-between gap-3 px-3 py-2">
                      <span className={`truncate ${l.action === 'giris_basarisiz' ? 'text-amber-300' : ''}`}>{l.user_name}{l.action === 'giris_basarisiz' && ' · hatalı deneme'}</span>
                      <span className="shrink-0 text-xs text-zinc-500">{fmtDT(l.at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section>
            <h4 className="mb-2 text-sm font-bold">Yönetici işlemleri</h4>
            {d.history.length === 0 ? <Empty>Bu servis için henüz işlem yapılmadı.</Empty> : (
              <ul className="space-y-1 text-sm">
                {d.history.map((h, i) => <li key={i} className="flex gap-3"><span className="w-36 shrink-0 text-xs text-zinc-500">{fmtDT(h.at)}</span><span className="text-zinc-300">{h.summary} <span className="text-zinc-500">· {h.admin_name}</span></span></li>)}
              </ul>
            )}
          </section>

          <DeleteShop shop={s} onDeleted={onDeleted} />
        </div>
      )}
      {resetFor && <ResetUserPassword shopId={id} user={resetFor} onClose={() => { setResetFor(null); load() }} />}
    </Modal>
  )
}

// ---------- servis listesi ----------
const FILTERS = [['', 'Tümü'], ['aktif', 'Aktif'], ['deneme', 'Deneme'], ['bitti', 'Süresi doldu'], ['askida', 'Askıda']]

function Shops({ pricing }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('')
  const [open, setOpen] = useState(null)

  const load = useCallback(() => api('/admin/overview').then(setD).catch((e) => setError(e.message)), [])
  useEffect(() => { load() }, [load])

  const shops = useMemo(() => {
    if (!d) return []
    const k = q.trim().toLocaleLowerCase('tr')
    return d.shops.filter((s) => (!filter || s.status === filter) && (!k || [s.name, s.ownerName, s.ownerEmail, s.phone, s.city].some((x) => x.toLocaleLowerCase('tr').includes(k))))
  }, [d, q, filter])

  if (error) return <Empty>{error}</Empty>
  if (!d) return <div className="text-sm text-zinc-500">Yükleniyor…</div>
  const st = d.stats

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={Building2} label="Toplam servis" value={st.total} hint={`Son 30 günde ${st.new30} yeni kayıt`} />
        <Stat icon={Wallet} label="Aylık gelir (aktif)" value={fmtTL(st.mrr)} hint={`${st.aktif} aktif abone (${Object.entries(st.byPeriod).filter(([, n]) => n).map(([k, n]) => `${n} ${PERIODS[k].label.toLocaleLowerCase('tr')}`).join(', ') || 'yok'}) · KDV hariç`} tone="emerald" />
        <Stat icon={CalendarClock} label="Denemede" value={st.deneme} hint={st.trialEnding ? `${st.trialEnding} servisin denemesi 3 gün içinde bitiyor` : 'Yakında biten deneme yok'} tone="sky" />
        <Stat icon={Activity} label="Son 30 günde kullanan" value={`${st.active30} / ${st.total}`} hint={`${st.bitti} süresi dolmuş · ${st.askida} askıda`} tone="amber" />
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1 rounded-lg bg-zinc-900 p-1">
          {FILTERS.map(([k, l]) => (
            <button key={k} onClick={() => setFilter(k)} className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold ${filter === k ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'}`}>
              {l}{k && <span className="ml-1 opacity-70">{st[k]}</span>}
            </button>
          ))}
        </div>
        <label className="relative sm:w-72">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input className="input !pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Servis, kişi, e-posta, şehir…" />
        </label>
      </div>

      <div className="card mt-4 overflow-x-auto">
        {shops.length === 0 ? <div className="p-6"><Empty>Eşleşen servis yok.</Empty></div> : (
          <table className="w-full min-w-[820px] text-sm">
            <thead className="border-b border-zinc-800 text-left text-xs text-zinc-500">
              <tr><th className="px-4 py-3">Servis</th><th className="px-4 py-3">Durum</th><th className="px-4 py-3">Paket / bitiş</th><th className="px-4 py-3">Kullanıcı</th><th className="px-4 py-3">Kullanım</th><th className="px-4 py-3">Son etkinlik</th></tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {shops.map((s) => (
                <tr key={s.id} className="cursor-pointer hover:bg-zinc-800/40" onClick={() => setOpen(s.id)}>
                  <td className="px-4 py-3">
                    <div className="font-semibold">{s.name}</div>
                    <div className="text-xs text-zinc-500">{s.ownerName} · {s.ownerEmail}{!s.ownerVerified && <span className="text-violet-300" title="Servis sahibi e-postasını doğrulamadı"> (doğrulanmadı)</span>}{s.city && ` · ${s.city}`}</div>
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={s.status} /></td>
                  <td className="px-4 py-3">
                    <div>{PLAN_LABEL[s.plan] || s.plan}{s.period && <span className="text-zinc-400"> · {PERIODS[s.period]?.label}</span>}{s.price != null && <span className="ml-1 text-[11px] text-amber-300" title="Servise özel anlaşılan fiyat">özel</span>}</div>
                    <div className={`text-xs ${s.daysLeft < 0 ? 'text-amber-400' : s.daysLeft <= 3 ? 'text-sky-300' : 'text-zinc-500'}`}>{fmtDate(s.endsAt, { day: 'numeric', month: 'short', year: 'numeric' })} · {leftText(s)}</div>
                  </td>
                  <td className="px-4 py-3">{s.users}{s.maxUsers ? <span className="text-zinc-500"> / {s.maxUsers}</span> : ''}</td>
                  <td className="px-4 py-3 text-xs text-zinc-400">{s.customers} müşteri · {s.wo30} iş emri/30g</td>
                  <td className="px-4 py-3 text-xs text-zinc-400">{ago(s.lastActivity)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {open && <ShopModal id={open} pricing={pricing} onClose={() => setOpen(null)} onChanged={load} onDeleted={() => { setOpen(null); load() }} />}
    </>
  )
}

// ---------- fiyatlandırma ----------
function PricingEditor({ pricing, onSaved }) {
  const [f, setF] = useState(() => structuredClone(pricing))
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)
  const setPeriod = (k, patch) => setF({ ...f, periods: { ...f.periods, [k]: { ...f.periods[k], ...patch } } })
  const setFeatured = (k) => setF({ ...f, periods: Object.fromEntries(Object.entries(f.periods).map(([pk, p]) => [pk, { ...p, featured: pk === k }])) })

  // Canlı önizleme (geçersiz girişte boş kalır)
  const preview = useMemo(() => {
    try {
      const p = { ...f, periods: Object.fromEntries(Object.entries(f.periods).map(([k, v]) => [k, { ...v, price: Number(v.price) || 0, campaignPrice: v.campaignPrice === '' || v.campaignPrice == null ? null : Number(v.campaignPrice) }])) }
      return Object.keys(PERIODS).map((k) => periodOffer(p, k))
    } catch {
      return []
    }
  }, [f])

  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    try {
      const r = await api('/admin/pricing', { method: 'PUT', body: { pricing: f } })
      setF(structuredClone(r.pricing))
      onSaved(r.pricing)
      setMsg({ ok: true, text: 'Kaydedildi. Tanıtım sayfası ve yeni kayıtlar yeni değerleri kullanıyor.' })
    } catch (err) {
      setMsg({ ok: false, text: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save} className="space-y-6">
      <p className="max-w-3xl text-sm text-zinc-400">
        Tek paket: tüm modüller dahil, kullanıcı başına ücret yok. Servis deneme süresiyle başlar, sonra seçtiği dönemle devam eder.
        Fiyatlar KDV hariçtir. Değişiklik mevcut abonelerin anlaşılan fiyatını değiştirmez; özel fiyatı olmayanların aylık gelir hesabı yeni liste fiyatıyla yapılır.
      </p>

      <section className="card p-5">
        <h3 className="mb-4 font-bold">Dönem fiyatları</h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs text-zinc-500">
              <tr><th className="pb-2">Dönem</th><th className="pb-2">Satışta</th><th className="pb-2">Liste fiyatı (₺)</th><th className="pb-2">Kampanya fiyatı (₺)</th><th className="pb-2">Öne çıkan</th><th className="pb-2">Sonuç</th></tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {Object.entries(PERIODS).map(([k, meta], i) => {
                const p = f.periods[k]
                const o = preview[i]
                return (
                  <tr key={k}>
                    <td className="py-2.5 pr-3 font-semibold">{meta.label}</td>
                    <td className="py-2.5 pr-3"><input type="checkbox" className="accent-red-600" checked={p.enabled !== false} onChange={(e) => setPeriod(k, { enabled: e.target.checked })} aria-label={`${meta.label} satışta`} /></td>
                    <td className="py-2.5 pr-3"><input type="number" min="1" className="input w-32" value={p.price ?? ''} onChange={(e) => setPeriod(k, { price: e.target.value })} required aria-label={`${meta.label} liste fiyatı`} /></td>
                    <td className="py-2.5 pr-3"><input type="number" min="0" className="input w-32" value={p.campaignPrice ?? ''} onChange={(e) => setPeriod(k, { campaignPrice: e.target.value })} placeholder="yok" aria-label={`${meta.label} kampanya fiyatı`} /></td>
                    <td className="py-2.5 pr-3"><input type="radio" name="featured" className="accent-red-600" checked={!!p.featured} onChange={() => setFeatured(k)} aria-label={`${meta.label} öne çıkan`} /></td>
                    <td className="py-2.5 text-xs text-zinc-400">
                      {o && <>
                        <span className="font-semibold text-zinc-200">{fmtTL(o.sale)}</span> {meta.per}
                        {o.months > 1 && <> · ayda {fmtTL(Math.round(o.perMonth))}</>}
                        {o.savings > 0 && <span className="text-emerald-400"> · %{o.savings} tasarruf</span>}
                        {o.discounted && <span className="text-amber-300"> · kampanyalı</span>}
                      </>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-zinc-500">Tasarruf oranı aylık fiyata göre kendiliğinden hesaplanır. Kampanya fiyatı yalnızca aşağıdaki kampanya etkinken uygulanır.</p>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card p-5">
          <h3 className="mb-4 font-bold">Deneme süresi</h3>
          <Field label="Gün (yeni kayıtlar için)">
            <input type="number" min="0" max="365" className="input" value={f.trialDays} onChange={(e) => setF({ ...f, trialDays: e.target.value })} required />
          </Field>
          <p className="mt-2 text-xs text-zinc-500">Mevcut denemelerin bitişi değişmez; gerekirse servis detayından uzatın.</p>
        </section>
        <section className="card p-5">
          <h3 className="mb-4 font-bold">Kampanya</h3>
          <div className="space-y-3">
            <Field label="Etiket (boş = kampanya yok)"><input className="input" value={f.campaign.label} maxLength={80} onChange={(e) => setF({ ...f, campaign: { ...f.campaign, label: e.target.value } })} placeholder="ör. Bahar kampanyası" /></Field>
            <Field label="Bitiş tarihi (boş = süresiz)"><input type="date" className="input" value={f.campaign.endsAt} onChange={(e) => setF({ ...f, campaign: { ...f.campaign, endsAt: e.target.value } })} /></Field>
          </div>
        </section>
        <section className="card p-5">
          <h3 className="mb-2 font-bold">Destek iletişimi</h3>
          <p className="text-sm text-zinc-400">Süresi biten ya da askıya alınan servislere gösterilen telefon ve e-posta artık <b className="text-zinc-200">Site › Şirket ve iletişim</b> bölümünden gelir; tanıtım sayfası ve yasal metinlerle aynı bilgiyi kullanır.</p>
        </section>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Kaydediliyor…' : 'Fiyatları kaydet'}</button>
        <a href="/#fiyat" target="_blank" rel="noreferrer" className="text-sm text-zinc-400 hover:text-white">Tanıtım sayfasında gör ↗</a>
        {msg && <span className={`text-sm ${msg.ok ? 'text-emerald-400' : 'text-red-400'}`} role="status">{msg.text}</span>}
      </div>
    </form>
  )
}

// ---------- platform işlem kaydı ----------
function AdminLog() {
  const [log, setLog] = useState(null)
  useEffect(() => { api('/admin/log').then((r) => setLog(r.log)).catch(() => setLog([])) }, [])
  if (!log) return <div className="text-sm text-zinc-500">Yükleniyor…</div>
  if (!log.length) return <Empty>Henüz kayıt yok.</Empty>
  return (
    <div className="card divide-y divide-zinc-800 text-sm">
      {log.map((l) => (
        <div key={l.id} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:gap-4">
          <span className="w-40 shrink-0 text-xs text-zinc-500">{fmtDT(l.at)}</span>
          <span className={`flex-1 ${l.action === 'giris_basarisiz' ? 'text-amber-300' : 'text-zinc-200'}`}>
            {l.shop_name && <span className="font-semibold">{l.shop_name}: </span>}{l.summary}
          </span>
          <span className="shrink-0 text-xs text-zinc-500">{l.admin_name || '—'}{l.ip ? ` · ${l.ip}` : ''}</span>
        </div>
      ))}
    </div>
  )
}

// ---------- kabuk ----------
export default function AdminApp() {
  const [admin, setAdmin] = useState(undefined) // undefined: kontrol ediliyor
  const [tab, setTab] = useState('servisler')
  const [pwOpen, setPwOpen] = useState(false)
  const [pricing, setPricing] = useState(null)
  const [site, setSite] = useState(null)

  useEffect(() => {
    document.title = 'OtoTakip Yönetim'
    api('/admin/me').then((r) => setAdmin(r.admin)).catch(() => setAdmin(null))
  }, [])
  useEffect(() => {
    if (!admin) return
    api('/admin/pricing').then((r) => setPricing(r.pricing)).catch(() => {})
    api('/admin/site').then((r) => setSite(r.content)).catch(() => {})
  }, [admin])

  if (admin === undefined) return <div className="grid min-h-screen place-items-center text-sm text-zinc-500">Yükleniyor…</div>
  if (!admin) return <AdminLogin onDone={setAdmin} />

  const logout = async () => {
    await api('/admin/logout', { method: 'POST' }).catch(() => {})
    setAdmin(null)
  }
  const tabs = [['servisler', 'Servisler', Users], ['fiyat', 'Fiyatlandırma', Tag], ['site', 'Site', Globe], ['yasal', 'Yasal metinler', Scale], ['yedek', 'Yedekler', DatabaseBackup], ['kayit', 'İşlem kaydı', History]]
  const titles = { servisler: 'Servisler', fiyat: 'Fiyatlandırma', site: 'Tanıtım sayfası', yasal: 'Yasal metinler', yedek: 'Yedekler', kayit: 'İşlem kaydı' }
  const loading = <div className="text-sm text-zinc-500">Yükleniyor…</div>

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-zinc-800 bg-zinc-950/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:gap-4 sm:px-8">
          <Link to="/"><Logo /></Link>
          <span className="hidden rounded-md bg-red-600/15 px-2 py-0.5 text-xs font-semibold text-red-300 md:inline">Yönetim</span>
          <nav className="flex min-w-0 flex-1 gap-1 overflow-x-auto lg:ml-2">
            {tabs.map(([k, l, Icon]) => (
              <button key={k} onClick={() => setTab(k)} title={l} aria-label={l} aria-current={tab === k ? 'page' : undefined} className={`flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ${tab === k ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-white'}`}>
                <Icon size={15} /> <span className="hidden whitespace-nowrap xl:inline">{l}</span>
              </button>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <span className="hidden text-right text-xs leading-tight text-zinc-400 xl:block"><span className="block text-sm font-semibold text-zinc-200">{admin.name}</span>{admin.email}</span>
            <button aria-label="Hesabım" className={`btn btn-ghost btn-sm border ${admin.twoFactor ? 'border-zinc-700' : 'border-amber-500/60'}`} title={admin.twoFactor ? 'Hesabım' : 'İki adımlı doğrulama kapalı'} onClick={() => setPwOpen(true)}><KeyRound size={14} /> <span className="hidden sm:inline">Hesabım</span></button>
            <button className="btn btn-ghost btn-sm border border-zinc-700" onClick={logout}><LogOut size={14} /> <span className="hidden sm:inline">Çıkış</span></button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl p-4 sm:p-8">
        <h1 className="mb-6 text-2xl font-extrabold tracking-tight">{titles[tab]}</h1>
        {tab === 'servisler' && <Shops pricing={pricing} />}
        {tab === 'fiyat' && (pricing ? <PricingEditor pricing={pricing} onSaved={setPricing} /> : loading)}
        {tab === 'site' && (site ? <SiteEditor initial={site} onSaved={setSite} /> : loading)}
        {tab === 'yasal' && <LegalEditor site={site} />}
        {tab === 'yedek' && <Backups />}
        {tab === 'kayit' && <AdminLog />}
      </main>
      {pwOpen && <AccountModal admin={admin} onAdmin={setAdmin} onClose={() => setPwOpen(false)} />}
    </div>
  )
}
