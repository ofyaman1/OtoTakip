import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight, BookUser, CalendarDays, Car, ChartColumn, Check, ChevronDown, CircleCheck, ClipboardList, Clock, FileText, Gauge, Mail, MapPin, Menu,
  MessageCircle, Package, Phone, ScanLine, ShieldCheck, Smartphone, SquareKanban, TriangleAlert, Truck, Users, Wallet, Wrench, X, Zap,
} from 'lucide-react'
import SiteLogo from '../components/SiteLogo'
import { DEFAULT_PRICING, PERIODS, periodOffer } from '../plans'
import { fillTrial } from '../siteContent'
import { LEGAL_DOCS } from '../legalDefaults'
import { assetUrl, useSite } from '../useSite'

// İçerik yönetimden gelir (/yonetim › Site); burada yalnızca yerleşim var.
// Yönetimde seçilebilen ikonlar (src/siteContent.js › ICONS ile aynı adlar)
export const ICON_MAP = {
  CalendarDays, ClipboardList, SquareKanban, FileText, Users, Car, ScanLine, Clock, Package, TriangleAlert,
  ChartColumn, Wallet, Check, ShieldCheck, MessageCircle, Smartphone, Phone, Mail, Wrench, Gauge, Zap, Truck, BookUser,
}
const Icon = ({ name, ...p }) => {
  const C = ICON_MAP[name] || Check
  return <C {...p} />
}

const NAV = [
  ['Özellikler', '#ozellikler'],
  ['Nasıl Çalışır', '#nasil-calisir'],
  ['Fiyat', '#fiyat'],
  ['SSS', '#sss'],
  ['İletişim', '#iletisim'],
]

function Navbar() {
  const [open, setOpen] = useState(false)
  return (
    <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-zinc-950/80 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <a href="#top"><SiteLogo /></a>
        <nav className="hidden items-center gap-1 md:flex">
          {NAV.map(([l, h]) => (
            <a key={h} href={h} className="rounded-md px-3 py-2 text-sm text-zinc-400 transition hover:text-white">{l}</a>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <Link to="/portal/giris" className="rounded-md px-3 py-2 text-sm text-zinc-400 transition hover:text-white">Müşteri Girişi</Link>
          <Link to="/giris" className="btn btn-ghost">Giriş</Link>
          <Link to="/giris?kayit=1" className="btn btn-primary">Kayıt Ol</Link>
        </div>
        <button className="rounded-md p-2 text-zinc-300 md:hidden" onClick={() => setOpen(!open)} aria-label="Menü">
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <div className="border-t border-zinc-800 px-4 py-3 md:hidden">
          {NAV.map(([l, h]) => (
            <a key={h} href={h} onClick={() => setOpen(false)} className="block rounded-md px-3 py-2 text-zinc-300">{l}</a>
          ))}
          <Link to="/portal/giris" className="block rounded-md px-3 py-2 text-zinc-300">Müşteri Girişi</Link>
          <div className="mt-2 grid grid-cols-2 gap-2"><Link to="/giris" className="btn btn-ghost">Giriş</Link><Link to="/giris?kayit=1" className="btn btn-primary">Kayıt Ol</Link></div>
        </div>
      )}
    </header>
  )
}

function HeroMock() {
  const rows = [
    ['08:30', 'Kerem A.', '34 KRM 214', 'Teslim', 'text-emerald-400 bg-emerald-500/10'],
    ['10:00', 'Zeynep Ç.', '06 ZC 7781', 'Lifte', 'text-amber-400 bg-amber-500/10'],
    ['11:30', 'Burak Ş.', '35 BS 902', 'Sırada', 'text-zinc-300 bg-zinc-700/40'],
    ['14:00', 'Elif K.', '01 EK 4410', 'Sırada', 'text-zinc-300 bg-zinc-700/40'],
  ]
  return (
    <div className="relative">
      <div className="absolute -inset-6 rounded-[2rem] bg-red-600/20 blur-3xl" />
      <div className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl">
        <div className="flex items-center gap-2 border-b border-zinc-800 bg-zinc-950 px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
          <span className="h-2.5 w-2.5 rounded-full bg-zinc-600" />
          <span className="h-2.5 w-2.5 rounded-full bg-zinc-600" />
          <span className="mx-auto rounded bg-zinc-800 px-3 py-0.5 text-[11px] text-zinc-400">panel</span>
        </div>
        <div className="grid grid-cols-[52px_1fr]">
          <div className="flex flex-col items-center gap-3 border-r border-zinc-800 bg-zinc-950/60 py-4">
            {[Gauge, CalendarDays, ClipboardList, SquareKanban, Package, Wallet].map((I, i) => (
              <span key={i} className={`grid h-8 w-8 place-items-center rounded-lg ${i === 0 ? 'bg-red-600 text-white' : 'text-zinc-500'}`}><I size={16} /></span>
            ))}
          </div>
          <div className="p-4">
            <div className="text-sm font-bold">Hoş geldin, Usta 👋</div>
            <div className="mb-3 text-[11px] text-zinc-500">Bugün 4 randevu, 6 açık iş emri</div>
            <div className="grid grid-cols-2 gap-2">
              {[['Randevu', '4', 'text-red-400'], ['Açık İş Emri', '6', 'text-amber-400'], ['Bu Ay Ciro', '₺96.250', 'text-emerald-400'], ['Kritik Stok', '3 ürün', 'text-sky-400']].map(([l, v, c]) => (
                <div key={l} className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-2.5">
                  <div className="text-[10px] text-zinc-500">{l}</div>
                  <div className={`text-base font-extrabold ${c}`}>{v}</div>
                </div>
              ))}
            </div>
            <div className="mt-3 rounded-lg border border-zinc-800">
              {rows.map(([t, n, p, s, c]) => (
                <div key={t} className="flex items-center gap-3 border-b border-zinc-800 px-3 py-2 text-[11px] last:border-0">
                  <span className="font-mono text-zinc-500">{t}</span>
                  <span className="flex-1 font-semibold">{n}</span>
                  <span className="plate !text-[9px]">{p}</span>
                  <span className={`rounded-full px-2 py-0.5 font-semibold ${c}`}>{s}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function Hero({ c, trialDays }) {
  const h = c.hero
  return (
    <section id="top" className="relative overflow-hidden">
      <div className="grid-bg absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:py-28">
        <div>
          {h.badge && (
            <span className="inline-flex items-center gap-2 rounded-full border border-red-500/30 bg-red-500/10 px-3 py-1 text-xs font-semibold text-red-400">
              <Zap size={13} /> {fillTrial(h.badge, trialDays)}
            </span>
          )}
          <h1 className="mt-6 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
            {fillTrial(h.title, trialDays)}
            {h.highlight && <span className="block bg-gradient-to-r from-red-500 to-orange-400 bg-clip-text text-transparent">{fillTrial(h.highlight, trialDays)}</span>}
          </h1>
          {h.text && <p className="mt-6 max-w-xl text-lg text-zinc-400">{fillTrial(h.text, trialDays)}</p>}
          <div className="mt-8 flex flex-wrap gap-3">
            {h.primaryCta && <Link to="/giris?kayit=1" className="btn btn-primary px-6 py-3 text-base">{h.primaryCta} <ArrowRight size={18} /></Link>}
            {h.secondaryCta && <a href="#ozellikler" className="btn btn-ghost px-6 py-3 text-base">{h.secondaryCta}</a>}
          </div>
          {h.bullets.length > 0 && (
            <div className="mt-8 grid max-w-md grid-cols-2 gap-x-6 gap-y-2 text-sm text-zinc-400">
              {h.bullets.map((t, i) => (
                <span key={i} className="flex items-center gap-2"><CircleCheck size={16} className="shrink-0 text-red-500" /> {fillTrial(t, trialDays)}</span>
              ))}
            </div>
          )}
        </div>
        {h.image ? (
          <div className="relative">
            <div className="absolute -inset-6 rounded-[2rem] bg-red-600/20 blur-3xl" />
            <img src={assetUrl(h.image)} alt="" className="relative w-full rounded-2xl border border-zinc-800 object-cover shadow-2xl" />
          </div>
        ) : <HeroMock />}
      </div>
    </section>
  )
}

function Stats({ c }) {
  if (!c.stats.length) return null
  return (
    <section className="border-y border-zinc-800 bg-zinc-900/40">
      <div className={`mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-10 sm:px-6 ${c.stats.length >= 4 ? 'md:grid-cols-4' : 'md:grid-cols-3'}`}>
        {c.stats.map((s, i) => (
          <div key={i} className="text-center">
            <div className="text-3xl font-extrabold text-red-500">{s.value}</div>
            <div className="mt-1 text-sm text-zinc-400">{s.label}</div>
          </div>
        ))}
      </div>
    </section>
  )
}

function SectionTitle({ eyebrow, title, desc }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      {eyebrow && <div className="text-xs font-bold uppercase tracking-[0.2em] text-red-500">{eyebrow}</div>}
      <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h2>
      {desc && <p className="mt-4 text-zinc-400">{desc}</p>}
    </div>
  )
}

function Problems({ c }) {
  const p = c.problems
  return (
    <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
      <SectionTitle eyebrow={p.eyebrow} title={p.title} desc={p.desc} />
      <div className="mt-14 grid gap-5 md:grid-cols-3">
        {p.items.map((it, i) => (
          <div key={i} className="card relative overflow-hidden p-6">
            <div className="absolute right-4 top-3 text-6xl font-black text-zinc-800/70">{String(i + 1).padStart(2, '0')}</div>
            <TriangleAlert className="text-red-500" />
            <h3 className="mt-4 text-lg font-bold">{it.title}</h3>
            <p className="mt-2 text-sm text-zinc-400">{it.text}</p>
            {it.quote && <p className="mt-4 border-l-2 border-red-600 pl-3 text-sm italic text-zinc-300">{it.quote}</p>}
          </div>
        ))}
      </div>
      {p.solution && (
        <div className="mt-8 rounded-2xl border border-red-500/30 bg-gradient-to-r from-red-950/60 to-zinc-900 p-6 text-center">
          <span className="font-bold text-red-400">Çözüm:</span> <span className="text-zinc-200">{p.solution}</span>
        </div>
      )}
    </section>
  )
}

function Features({ c }) {
  const f = c.features
  const [tab, setTab] = useState(0)
  const cur = f.tabs[Math.min(tab, f.tabs.length - 1)]
  return (
    <section id="ozellikler" className="border-t border-zinc-800 bg-zinc-900/30 py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <SectionTitle eyebrow={f.eyebrow} title={f.title} desc={f.desc} />
        {f.tabs.length > 1 && (
          <div className="mt-10 flex flex-wrap justify-center gap-2">
            {f.tabs.map((t, i) => (
              <button
                key={i}
                onClick={() => setTab(i)}
                className={`cursor-pointer rounded-full px-4 py-2 text-sm font-semibold transition ${cur === t ? 'bg-red-600 text-white' : 'bg-zinc-800/70 text-zinc-400 hover:text-white'}`}
              >
                {t.name}
              </button>
            ))}
          </div>
        )}
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {(cur?.items || []).map((it, i) => (
            <div key={i} className="card group p-6 transition hover:-translate-y-1 hover:border-red-500/50">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-red-500/10 text-red-500 transition group-hover:bg-red-600 group-hover:text-white">
                <Icon name={it.icon} size={20} />
              </span>
              <h3 className="mt-4 font-bold">{it.title}</h3>
              <p className="mt-2 text-sm text-zinc-400">{it.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function HowItWorks({ c }) {
  const s = c.steps
  return (
    <section id="nasil-calisir" className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
      <SectionTitle eyebrow={s.eyebrow} title={s.title} />
      <div className={`relative mt-14 grid gap-8 ${s.items.length >= 4 ? 'md:grid-cols-4' : 'md:grid-cols-3'}`}>
        <div className="absolute left-0 right-0 top-7 hidden h-px bg-gradient-to-r from-transparent via-red-600/60 to-transparent md:block" />
        {s.items.map((it, i) => (
          <div key={i} className="relative text-center">
            <span className="relative mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-red-500/40 bg-zinc-950 text-red-500 shadow-lg shadow-red-900/30">
              <Icon name={it.icon} />
              <span className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-red-600 text-xs font-bold text-white">{i + 1}</span>
            </span>
            <h3 className="mt-5 font-bold">{it.title}</h3>
            <p className="mt-2 text-sm text-zinc-400">{it.text}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

// Fiyatlar platform yönetiminden gelir (Fiyatlandırma); sunucuya ulaşılamazsa varsayılanlar gösterilir
const FALLBACK_PRICING = {
  trialDays: DEFAULT_PRICING.trialDays,
  campaign: null,
  offers: Object.keys(PERIODS).map((k) => periodOffer(DEFAULT_PRICING, k)).filter((o) => o.enabled),
}
let pricingPromise = null
function usePublicPricing() {
  const [p, setP] = useState(FALLBACK_PRICING)
  useEffect(() => {
    pricingPromise ||= fetch('/api/pricing').then((r) => (r.ok ? r.json() : FALLBACK_PRICING)).catch(() => FALLBACK_PRICING)
    let live = true
    pricingPromise.then((v) => live && setP(v))
    return () => { live = false }
  }, [])
  return p
}
const tl = (n) => Math.round(n).toLocaleString('tr-TR')

function Pricing({ c }) {
  const { offers, campaign } = usePublicPricing()
  const s = c.pricing
  return (
    <section id="fiyat" className="border-t border-zinc-800 bg-zinc-900/30 py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <SectionTitle eyebrow={s.eyebrow} title={s.title} desc={s.desc} />
        {campaign && (
          <div className="mx-auto mt-8 w-fit rounded-full border border-amber-500/40 bg-amber-500/10 px-4 py-1.5 text-sm font-semibold text-amber-200">
            {campaign.label}{campaign.endsAt && ` · ${new Date(campaign.endsAt + 'T00:00:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })} tarihine kadar`}
          </div>
        )}
        <div className={`mt-14 grid gap-6 ${offers.length === 3 ? 'md:grid-cols-3' : offers.length === 2 ? 'mx-auto max-w-3xl md:grid-cols-2' : 'mx-auto max-w-sm'}`}>
          {offers.map((p) => (
            <div key={p.key} className={`card relative p-8 ${p.featured ? 'border-red-500 bg-gradient-to-b from-red-950/50 to-zinc-900 shadow-2xl shadow-red-900/30 md:-translate-y-3' : ''}`}>
              {p.featured && s.featuredBadge && <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-red-600 px-3 py-1 text-xs font-bold">{s.featuredBadge}</span>}
              <div className="font-bold text-zinc-300">{p.label}</div>
              {p.discounted && <div className="mt-4 text-sm text-zinc-500 line-through">₺{tl(p.list)}</div>}
              <div className={`${p.discounted ? 'mt-0.5' : 'mt-4'} flex items-end gap-1`}>
                <span className="text-4xl font-extrabold">₺{tl(p.sale)}</span>
                <span className="mb-1 text-zinc-500">{p.per}</span>
              </div>
              <div className="mt-1 text-sm text-red-400">
                {p.months === 1 ? 'İstediğiniz zaman iptal' : `Ayda ₺${tl(p.perMonth)}${p.savings ? ` · aylığa göre %${p.savings} avantaj` : ''}`}
              </div>
              <Link to="/giris?kayit=1" className={`btn mt-6 w-full ${p.featured ? 'btn-primary' : 'btn-ghost'}`}>{s.cta || 'Ücretsiz Başla'}</Link>
              <ul className="mt-6 space-y-2.5 text-sm text-zinc-300">
                {s.includes.map((i, k) => (
                  <li key={k} className="flex items-center gap-2"><Check size={16} className="shrink-0 text-red-500" /> {i}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function Faq({ c }) {
  const f = c.faq
  const [open, setOpen] = useState(0)
  if (!f.items.length) return null
  return (
    <section id="sss" className="mx-auto max-w-3xl px-4 py-24 sm:px-6">
      <SectionTitle eyebrow={f.eyebrow} title={f.title} />
      <div className="mt-12 space-y-3">
        {f.items.map((it, i) => (
          <div key={i} className={`card overflow-hidden transition ${open === i ? 'border-red-500/50' : ''}`}>
            <button className="flex w-full cursor-pointer items-center gap-4 px-5 py-4 text-left" onClick={() => setOpen(open === i ? -1 : i)}>
              <span className="font-mono text-sm text-red-500">{String(i + 1).padStart(2, '0')}</span>
              <span className="flex-1 font-semibold">{it.q}</span>
              <ChevronDown size={18} className={`text-zinc-500 transition ${open === i ? 'rotate-180' : ''}`} />
            </button>
            {open === i && <p className="whitespace-pre-line px-5 pb-5 pl-14 text-sm text-zinc-400">{it.a}</p>}
          </div>
        ))}
      </div>
    </section>
  )
}

function Cta({ c, trialDays }) {
  const s = c.cta
  return (
    <section className="px-4 pb-24 sm:px-6">
      <div className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl border border-red-500/40 bg-gradient-to-br from-red-700 via-red-800 to-zinc-900 p-10 text-center sm:p-14">
        <div className="grid-bg absolute inset-0 opacity-40" />
        <div className="relative">
          <h2 className="text-3xl font-extrabold sm:text-4xl">{fillTrial(s.title, trialDays)}</h2>
          {s.text && <p className="mx-auto mt-4 max-w-xl text-red-100/80">{fillTrial(s.text, trialDays)}</p>}
          <Link to="/giris?kayit=1" className="btn mt-8 bg-white px-6 py-3 text-base text-red-700 hover:bg-red-50">{s.button || 'Hemen Başla'} <ArrowRight size={18} /></Link>
        </div>
      </div>
    </section>
  )
}

const SOCIAL = [['instagram', 'Instagram'], ['facebook', 'Facebook'], ['youtube', 'YouTube'], ['linkedin', 'LinkedIn'], ['x', 'X']]
const safeUrl = (u) => (/^https?:\/\//i.test(u) ? u : `https://${u}`)

export function SiteFooter() {
  const { content: c } = useSite()
  const co = c.company
  const tel = co.phone.replace(/[^\d+]/g, '')
  const wa = co.whatsapp.replace(/\D/g, '').replace(/^0/, '90')
  const socials = SOCIAL.filter(([k]) => c.social[k])
  return (
    <footer id="iletisim" className="border-t border-zinc-800 bg-zinc-950">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-4">
        <div>
          <SiteLogo />
          {c.footer.about && <p className="mt-4 max-w-sm text-sm text-zinc-400">{c.footer.about}</p>}
          {socials.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {socials.map(([k, l]) => <a key={k} href={safeUrl(c.social[k])} target="_blank" rel="noopener noreferrer" className="rounded-full border border-zinc-800 px-3 py-1 text-xs text-zinc-400 hover:border-red-500/50 hover:text-white">{l}</a>)}
            </div>
          )}
        </div>
        <div>
          <div className="mb-3 text-sm font-bold">Ürün</div>
          <ul className="space-y-2 text-sm text-zinc-400">
            {NAV.slice(0, 4).map(([l, h]) => <li key={h}><a href={`/${h}`} className="hover:text-white">{l}</a></li>)}
            <li><Link to="/giris" className="hover:text-white">Giriş Yap</Link></li>
            <li><Link to="/giris?kayit=1" className="hover:text-white">Kayıt Ol</Link></li>
            <li><Link to="/portal/giris" className="hover:text-white">Müşteri Girişi</Link></li>
          </ul>
        </div>
        <div>
          <div className="mb-3 text-sm font-bold">Yasal</div>
          <ul className="space-y-2 text-sm text-zinc-400">
            {Object.entries(LEGAL_DOCS).map(([slug, title]) => <li key={slug}><Link to={`/yasal/${slug}`} className="hover:text-white">{title}</Link></li>)}
          </ul>
        </div>
        <div>
          <div className="mb-3 text-sm font-bold">İletişim</div>
          <ul className="space-y-2 text-sm text-zinc-400">
            {co.phone && <li className="flex items-center gap-2"><Phone size={15} className="shrink-0 text-red-500" /> <a href={`tel:${tel}`} className="hover:text-white">{co.phone}</a></li>}
            {co.whatsapp && <li className="flex items-center gap-2"><MessageCircle size={15} className="shrink-0 text-red-500" /> <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="hover:text-white">WhatsApp</a></li>}
            {co.email && <li className="flex items-center gap-2"><Mail size={15} className="shrink-0 text-red-500" /> <a href={`mailto:${co.email}`} className="hover:text-white">{co.email}</a></li>}
            {(co.address || co.city) && <li className="flex items-start gap-2"><MapPin size={15} className="mt-0.5 shrink-0 text-red-500" /> <span className="whitespace-pre-line">{co.address || co.city}</span></li>}
            {co.hours && <li className="flex items-center gap-2"><Clock size={15} className="shrink-0 text-red-500" /> {co.hours}</li>}
          </ul>
        </div>
      </div>
      <div className="border-t border-zinc-800 px-4 py-6 text-center text-xs text-zinc-500">
        © {new Date().getFullYear()} {co.title || c.brand.name}. {c.footer.copyright}
      </div>
    </footer>
  )
}

export default function Landing() {
  const { content: c, trialDays } = useSite()
  // Arama motoru başlığı ve açıklaması
  useEffect(() => {
    if (c.seo.title) document.title = c.seo.title
    let meta = document.querySelector('meta[name="description"]')
    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'description'
      document.head.appendChild(meta)
    }
    meta.content = c.seo.description
  }, [c.seo.title, c.seo.description])

  return (
    <div className="min-h-screen">
      <Navbar />
      <Hero c={c} trialDays={trialDays} />
      <Stats c={c} />
      <Problems c={c} />
      <Features c={c} />
      <HowItWorks c={c} />
      <Pricing c={c} />
      <Faq c={c} />
      <Cta c={c} trialDays={trialDays} />
      <SiteFooter />
    </div>
  )
}
