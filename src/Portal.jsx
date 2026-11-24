import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { CalendarDays, Car, Check, ChevronDown, CircleAlert, CircleCheck, Clock, KeyRound, LogOut, Mail, MapPin, MessageCircle, Navigation, Phone, ShieldCheck, Wrench } from 'lucide-react'
import { api } from './api'
import { fmtDate, fmtTL, telHref, waNumber } from './utils'

// Servis süreci adımları (iş emri durumlarıyla eşleşir)
// Servisin durumları farklı adlarda olsa da müşteri hep bu 4 adımı görür (sunucu "phase" gönderir)
const STEPS = ['Kabul edildi', 'İşlemde', 'Teslime hazır', 'Teslim edildi']

// Portal sayfası arama motorlarına girmesin, bağlantı başka sitelere sızmasın
function usePrivatePageMeta() {
  useEffect(() => {
    const metas = [
      ['robots', 'noindex, nofollow'],
      ['referrer', 'no-referrer'],
    ].map(([name, content]) => {
      const m = document.createElement('meta')
      m.name = name
      m.content = content
      document.head.appendChild(m)
      return m
    })
    return () => metas.forEach((m) => m.remove())
  }, [])
}

function Stepper({ wo }) {
  const idx = wo.phase
  return (
    <ol className="grid grid-cols-4 gap-1">
      {STEPS.map((base, i) => {
        const done = i <= idx
        // "İşlemde" adımında servisin kendi durum adı gösterilir (ör. "Parça bekleniyor")
        const label = i === 1 && idx === 1 ? wo.statusLabel : base
        return (
          <li key={base} className="text-center">
            <div className={`mx-auto h-1.5 rounded-full ${done ? 'bg-red-500' : 'bg-zinc-800'}`} />
            <div className={`mt-2 text-[11px] leading-tight ${i === idx ? 'font-bold text-white' : done ? 'text-zinc-400' : 'text-zinc-600'}`}>{label}</div>
          </li>
        )
      })}
    </ol>
  )
}

function Items({ wo }) {
  if (!wo.items.length) return <p className="text-sm text-zinc-500">Yapılacak işlemler henüz eklenmedi. Servisimiz kontrolü tamamlayınca burada görünecek.</p>
  return (
    <div className="text-sm">
      <ul className="divide-y divide-zinc-800">
        {wo.items.map((i, n) => (
          <li key={n} className="flex items-start justify-between gap-3 py-2">
            <span className="text-zinc-300">
              {i.name}
              <span className="ml-1 text-xs text-zinc-500">{i.qty > 1 ? `×${i.qty}` : ''} · {i.type === 'parca' ? 'Parça' : 'İşçilik'}</span>
            </span>
            <span className="shrink-0 tabular-nums">{fmtTL(i.qty * i.price)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-2 space-y-1 border-t border-zinc-800 pt-2">
        <div className="flex justify-between text-zinc-500"><span>Ara toplam</span><span className="tabular-nums">{fmtTL(wo.sub)}</span></div>
        {wo.discount > 0 && <div className="flex justify-between text-zinc-500"><span>İskonto</span><span className="tabular-nums">−{fmtTL(wo.discount)}</span></div>}
        <div className="flex justify-between text-zinc-500"><span>KDV (%{wo.kdvRate})</span><span className="tabular-nums">{fmtTL(wo.kdv)}</span></div>
        <div className="flex justify-between text-base font-extrabold"><span>Toplam</span><span className="tabular-nums text-red-400">{fmtTL(wo.total)}</span></div>
      </div>
    </div>
  )
}

function ActiveOrder({ wo, vehicle, onApprove, busy }) {
  const canApprove = !wo.approvedAt && !wo.paid && wo.items.length > 0 && !wo.closed
  return (
    <article className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/70">
      {wo.phase === 2 && (
        <div className="flex items-center gap-2 bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white">
          <CircleCheck size={18} /> Aracınız teslime hazır!
        </div>
      )}
      <div className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="plate">{wo.plate}</span>
          <span className="font-semibold">{vehicle ? `${vehicle.brand} ${vehicle.model}` : ''}</span>
          <span className="ml-auto font-mono text-xs text-zinc-500">#{wo.no} · {fmtDate(wo.createdAt, { day: 'numeric', month: 'long' })}</span>
        </div>
        <div className="mt-5"><Stepper wo={wo} /></div>
        <div className="mt-5 rounded-xl bg-zinc-950/60 p-3 text-sm">
          <div className="text-xs text-zinc-500">Şikâyet / talep</div>
          <div className="mt-0.5 text-zinc-200">{wo.complaint}</div>
        </div>
        <div className="mt-4"><Items wo={wo} /></div>

        {wo.approvedAt && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-sm text-emerald-300">
            <ShieldCheck size={16} /> {new Date(wo.approvedAt).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} tarihinde onayladınız.
          </div>
        )}
        {canApprove && (
          <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/5 p-3">
            <p className="text-sm text-zinc-300">Yukarıdaki işlemleri ve <b>{fmtTL(wo.total)}</b> tutarı onaylıyor musunuz?</p>
            <button className="btn btn-primary mt-3 w-full py-3" disabled={busy} onClick={() => onApprove(wo)}>
              <Check size={18} /> Onaylıyorum
            </button>
          </div>
        )}
        {wo.paid && <div className="mt-4 text-center text-xs font-semibold text-emerald-400">Ödeme alındı · Teşekkür ederiz</div>}
      </div>
    </article>
  )
}

const mapsHref = (s) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([s.name, s.address, s.city].filter(Boolean).join(', '))}`

// Ara / WhatsApp / Yol tarifi: yalnızca bilgisi girilmiş olanlar gösterilir
function ContactButtons({ shop }) {
  const wa = shop.whatsapp || shop.phone
  const btns = [
    shop.phone && { href: telHref(shop.phone), icon: Phone, label: 'Ara' },
    wa && { href: `https://wa.me/${waNumber(wa)}`, icon: MessageCircle, label: 'WhatsApp', ext: true },
    shop.address && { href: mapsHref(shop), icon: Navigation, label: 'Yol tarifi', ext: true },
  ].filter(Boolean)
  if (!btns.length) return null
  return (
    <div className={`grid gap-2 ${btns.length === 3 ? 'grid-cols-3' : btns.length === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
      {btns.map(({ href, icon: Icon, label, ext }) => (
        <a key={label} href={href} {...(ext ? { target: '_blank', rel: 'noreferrer noopener' } : {})}
          className="flex flex-col items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900/60 py-3 text-xs font-semibold text-zinc-300 hover:border-red-500/50 hover:text-white">
          <Icon size={18} className="text-red-500" /> {label}
        </a>
      ))}
    </div>
  )
}

function ShopCard({ shop }) {
  const lines = [
    shop.address && [MapPin, [shop.address, shop.city].filter(Boolean).join(', ')],
    !shop.address && shop.city && [MapPin, shop.city],
    shop.hours && [Clock, shop.hours],
    shop.phone && [Phone, shop.phone],
    shop.email && [Mail, shop.email],
  ].filter(Boolean)
  if (!lines.length) return null
  return (
    <section className="mt-8 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4 sm:p-5">
      <h2 className="mb-3 font-bold">{shop.name}</h2>
      <ul className="space-y-2 text-sm text-zinc-300">
        {lines.map(([Icon, text], i) => (
          <li key={i} className="flex gap-2"><Icon size={16} className="mt-0.5 shrink-0 text-zinc-500" /> <span className="whitespace-pre-line">{text}</span></li>
        ))}
      </ul>
      <div className="mt-4"><ContactButtons shop={shop} /></div>
    </section>
  )
}

const Q_LABEL = {
  gonderildi: ['Onayınızı bekliyor', 'text-amber-300'],
  onaylandi: ['Onayladınız', 'text-emerald-400'],
  reddedildi: ['Reddettiniz', 'text-zinc-400'],
  suresi_doldu: ['Süresi doldu', 'text-zinc-500'],
}

function QuoteCard({ q, onDecide, busy }) {
  const [label, cls] = Q_LABEL[q.status] || ['', '']
  return (
    <article className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">Fiyat teklifi #{q.no}</span>
        {q.plate && <span className="plate">{q.plate}</span>}
        <span className={`ml-auto text-xs font-semibold ${cls}`}>{label}</span>
      </div>
      <div className="mt-1 text-xs text-zinc-500">
        {fmtDate(q.createdAt, { day: 'numeric', month: 'long' })}{q.validUntil ? ` · ${fmtDate(q.validUntil, { day: 'numeric', month: 'long' })} tarihine kadar geçerli` : ''}
      </div>
      {q.note && <div className="mt-3 rounded-xl bg-zinc-950/60 p-3 text-sm text-zinc-200">{q.note}</div>}
      <div className="mt-4"><Items wo={q} /></div>
      {q.status === 'gonderildi' && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button className="btn btn-ghost py-3" disabled={busy} onClick={() => onDecide(q, 'red')}>Reddet</button>
          <button className="btn btn-primary py-3" disabled={busy} onClick={() => onDecide(q, 'onay')}><Check size={18} /> Onaylıyorum</button>
        </div>
      )}
    </article>
  )
}

function PastOrder({ wo }) {
  const [open, setOpen] = useState(false)
  return (
    <li className="py-3">
      <button className="flex w-full cursor-pointer items-center gap-3 text-left" onClick={() => setOpen(!open)}>
        <span className="plate">{wo.plate}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm">{wo.complaint}</span>
          <span className="text-xs text-zinc-500">{fmtDate(wo.createdAt, { day: 'numeric', month: 'long', year: 'numeric' })}{wo.km ? ` · ${Number(wo.km).toLocaleString('tr-TR')} km` : ''}</span>
        </span>
        <span className="text-sm font-semibold tabular-nums">{fmtTL(wo.total)}</span>
        <ChevronDown size={16} className={`text-zinc-500 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="mt-3 rounded-xl bg-zinc-950/60 p-3"><Items wo={wo} /></div>}
    </li>
  )
}

// Telefonla giriş: şifre belirleme / değiştirme
function AccountCard({ account, token, onSaved }) {
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ current: '', next: '', again: '' })
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)
  const needCurrent = account.via === 'session' && account.hasPassword
  const submit = async (e) => {
    e.preventDefault()
    if (f.next !== f.again) return setMsg({ ok: false, text: 'Şifreler aynı değil.' })
    setBusy(true)
    setMsg(null)
    try {
      const r = await api(`/portal/${encodeURIComponent(token)}/password`, { method: 'POST', body: { current: f.current, next: f.next } })
      onSaved(r)
      setF({ current: '', next: '', again: '' })
      setOpen(false)
      setMsg({ ok: true, text: account.hasPassword ? 'Şifreniz değiştirildi.' : 'Şifreniz kaydedildi. Artık telefon numaranız ve şifrenizle giriş yapabilirsiniz.' })
    } catch (err) {
      setMsg({ ok: false, text: err.message })
    } finally {
      setBusy(false)
    }
  }
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return (
    <section className="mt-8 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4 sm:p-5">
      <h2 className="flex items-center gap-2 font-bold"><KeyRound size={18} className="text-red-500" /> Telefonla giriş</h2>
      <p className="mt-1 text-sm text-zinc-400">
        {account.hasPassword
          ? <>Bu portala <b className="text-zinc-200">{window.location.host}/portal/giris</b> adresinden telefon numaranız ({account.phone}) ve şifrenizle girebilirsiniz.</>
          : <>Bir şifre belirlerseniz bu sayfaya bağlantı olmadan, <b className="text-zinc-200">{window.location.host}/portal/giris</b> adresinden telefon numaranız ({account.phone}) ile de girebilirsiniz.</>}
      </p>
      <p className="mt-1 text-xs text-zinc-500">Servis kodu (aynı numarayla başka serviste de kaydınız varsa gerekir): <b className="font-mono text-zinc-300">{account.shopCode}</b></p>
      {msg && <div className={`mt-3 text-sm ${msg.ok ? 'text-emerald-400' : 'text-red-400'}`} role="status">{msg.text}</div>}
      {!open ? (
        <button className="btn btn-ghost mt-3 border border-zinc-700" onClick={() => { setOpen(true); setMsg(null) }}>{account.hasPassword ? 'Şifremi değiştir' : 'Şifre belirle'}</button>
      ) : (
        <form onSubmit={submit} className="mt-3 space-y-2">
          {needCurrent && <input type="password" className="input" placeholder="Mevcut şifre" value={f.current} onChange={set('current')} autoComplete="current-password" required aria-label="Mevcut şifre" />}
          <input type="password" className="input" placeholder="Yeni şifre (en az 8 karakter)" value={f.next} onChange={set('next')} minLength={8} autoComplete="new-password" required aria-label="Yeni şifre" />
          <input type="password" className="input" placeholder="Yeni şifre (tekrar)" value={f.again} onChange={set('again')} minLength={8} autoComplete="new-password" required aria-label="Yeni şifre tekrar" />
          <div className="flex gap-2">
            <button className="btn btn-primary flex-1" disabled={busy}>{busy ? 'Kaydediliyor…' : 'Kaydet'}</button>
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Vazgeç</button>
          </div>
        </form>
      )}
    </section>
  )
}

export default function Portal() {
  usePrivatePageMeta()
  const nav = useNavigate()
  // /portal/:token → kişisel bağlantı; /portal → telefonla giriş oturumu
  const token = useParams().token || 'me'
  const [d, setD] = useState(null)
  const [error, setError] = useState(null) // { message, status }
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    api(`/portal/${encodeURIComponent(token)}`)
      .then((r) => { setD(r); setError(null) })
      .catch((e) => {
        // Oturum yoksa ya da süresi dolduysa giriş ekranına
        if (token === 'me' && e.status === 401) return nav('/portal/giris', { replace: true })
        setError({ message: e.message, status: e.status })
      })
  }, [token, nav])

  const logout = async () => {
    await api('/portal/logout', { method: 'POST' }).catch(() => {})
    nav('/portal/giris', { replace: true })
  }

  useEffect(() => {
    load()
    // Durum değişikliklerini görmek için sayfa açıkken dakikada bir yenile
    const t = setInterval(() => document.visibilityState === 'visible' && load(), 60e3)
    return () => clearInterval(t)
  }, [load])

  useEffect(() => {
    if (d) document.title = `${d.shop.name} · Müşteri Portalı`
  }, [d])

  const approve = async (wo) => {
    if (!confirm(`#${wo.no} numaralı iş emrindeki işlemleri ve ${fmtTL(wo.total)} tutarı onaylıyor musunuz?`)) return
    setBusy(true)
    try {
      setD(await api(`/portal/${encodeURIComponent(token)}/work-orders/${wo.id}/approve`, { method: 'POST' }))
    } catch (e) {
      alert(e.message)
      load()
    } finally {
      setBusy(false)
    }
  }

  const decideQuote = async (q, decision) => {
    const msg = decision === 'onay'
      ? `#${q.no} numaralı teklifi ${fmtTL(q.total)} tutarıyla onaylıyor musunuz?`
      : `#${q.no} numaralı teklifi reddetmek istiyor musunuz?`
    if (!confirm(msg)) return
    setBusy(true)
    try {
      setD(await api(`/portal/${encodeURIComponent(token)}/quotes/${q.id}/decision`, { method: 'POST', body: { decision } }))
    } catch (e) {
      alert(e.message)
      load()
    } finally {
      setBusy(false)
    }
  }

  // Veri bir kez yüklendiyse geçici hatalarda (ör. bağlantı kopması) mevcut görünüm korunur
  if (error && !d) {
    return (
      <div className="grid min-h-screen place-items-center px-6 text-center">
        <div>
          <CircleAlert className="mx-auto text-red-500" size={40} />
          <h1 className="mt-4 text-xl font-bold">{error.status === 404 ? 'Bağlantı geçersiz' : 'Sayfa yüklenemedi'}</h1>
          <p className="mt-2 text-sm text-zinc-400">{error.message}</p>
          {error.status === 404
            ? <p className="mt-1 text-sm text-zinc-500">Güncel bağlantı için servisinizle iletişime geçin.</p>
            : <button className="btn btn-ghost mt-4" onClick={load}>Tekrar dene</button>}
        </div>
      </div>
    )
  }
  if (!d) return <div className="grid min-h-screen place-items-center text-sm text-zinc-500">Yükleniyor…</div>

  const vehicle = Object.fromEntries(d.vehicles.map((v) => [v.id, v]))
  const active = d.workOrders.filter((w) => !w.closed)
  const past = d.workOrders.filter((w) => w.closed)

  return (
    <div className="mx-auto min-h-screen max-w-2xl px-4 pb-12">
      <header className="flex items-center gap-3 py-6">
        {d.shop.logoUrl ? (
          <span className="grid h-12 max-w-36 place-items-center overflow-hidden rounded-xl bg-white px-2 py-1.5 shadow-lg">
            <img src={d.shop.logoUrl} alt={`${d.shop.name} logosu`} className="max-h-full max-w-full object-contain" />
          </span>
        ) : (
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-red-500 to-red-700 shadow-lg shadow-red-900/40">
            <Wrench size={20} className="text-white" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate font-extrabold">{d.shop.name}</div>
          <div className="text-xs text-zinc-500">Müşteri Portalı</div>
        </div>
        {d.account?.via === 'session' && (
          <button className="btn btn-ghost btn-sm shrink-0 border border-zinc-700" onClick={logout}><LogOut size={14} /> Çıkış</button>
        )}
      </header>

      <h1 className="text-2xl font-extrabold">Merhaba, {d.customer.name} 👋</h1>
      <p className="mt-1 text-sm text-zinc-400">
        {active.length ? `Serviste ${active.length} aracınız var.` : 'Şu an serviste aracınız bulunmuyor.'}
      </p>
      <div className="mt-4"><ContactButtons shop={d.shop} /></div>

      {active.length > 0 && (
        <section className="mt-6 space-y-4">
          {active.map((wo) => <ActiveOrder key={wo.id} wo={wo} vehicle={vehicle[wo.vehicleId]} onApprove={approve} busy={busy} />)}
        </section>
      )}

      {d.quotes?.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 font-bold">Teklifler</h2>
          <div className="space-y-4">
            {d.quotes.map((q) => <QuoteCard key={q.id} q={q} onDecide={decideQuote} busy={busy} />)}
          </div>
        </section>
      )}

      {d.appointments.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 flex items-center gap-2 font-bold"><CalendarDays size={18} className="text-red-500" /> Yaklaşan randevular</h2>
          <ul className="divide-y divide-zinc-800 rounded-2xl border border-zinc-800 bg-zinc-900/50 px-4">
            {d.appointments.map((a, i) => (
              <li key={i} className="flex items-center gap-3 py-3 text-sm">
                <span className="w-24 shrink-0">
                  <span className="block font-semibold">{fmtDate(a.date, { day: 'numeric', month: 'long' })}</span>
                  <span className="text-xs text-zinc-500">{fmtDate(a.date, { weekday: 'long' })} · {a.time}</span>
                </span>
                <span className="plate">{a.plate}</span>
                <span className="min-w-0 flex-1 truncate text-zinc-400">{a.note}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-8">
        <h2 className="mb-3 flex items-center gap-2 font-bold"><Car size={18} className="text-red-500" /> Araçlarım</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {d.vehicles.map((v) => (
            <div key={v.id} className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4">
              <span className="plate">{v.plate}</span>
              <div className="mt-2 font-semibold">{v.brand} {v.model}</div>
              <div className="text-xs text-zinc-500">{[v.year, v.km ? `${Number(v.km).toLocaleString('tr-TR')} km` : null].filter(Boolean).join(' · ')}</div>
            </div>
          ))}
        </div>
      </section>

      {past.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-1 font-bold">Servis geçmişi</h2>
          <ul className="divide-y divide-zinc-800">{past.map((wo) => <PastOrder key={wo.id} wo={wo} />)}</ul>
        </section>
      )}

      <ShopCard shop={d.shop} />

      {d.account && <AccountCard account={d.account} token={token} onSaved={setD} />}

      <footer className="mt-12 text-center text-xs text-zinc-600">
        {d.account?.via === 'session' ? 'Ortak kullanılan bir cihazdaysanız işiniz bitince çıkış yapın.' : 'Bu sayfa size özeldir; bağlantıyı başkalarıyla paylaşmayın.'}
        <br />OtoTakip ile hazırlanmıştır.
      </footer>
    </div>
  )
}
