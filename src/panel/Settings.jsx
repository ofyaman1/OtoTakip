import { useEffect, useRef, useState } from 'react'
import { Clock, Image as ImageIcon, Info, Mail, MapPin, MessageCircle, Phone, Receipt, Save, Store, Trash2, Upload } from 'lucide-react'
import { useStore } from '../store'
import { prepareLogo } from '../imageResize'
import { Field } from '../components/ui'
import { SectionTitle } from './settings/common'

const KEYS = ['name', 'phone', 'whatsapp', 'email', 'address', 'city', 'hours', 'taxOffice', 'taxNo', 'footerNote']
const pick = (s) => Object.fromEntries(KEYS.map((k) => [k, s?.[k] || '']))

function Section({ icon: Icon, title, desc, children }) {
  return (
    <section className="card p-5 sm:p-6">
      <div className="mb-4 flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-red-500/10 text-red-400"><Icon size={18} /></span>
        <div>
          <h2 className="font-bold">{title}</h2>
          {desc && <p className="text-xs text-zinc-500">{desc}</p>}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </section>
  )
}

// Logo yükleme/kaldırma: form kaydından bağımsız, anında uygulanır
function LogoSection() {
  const { data, setData } = useStore()
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const logo = data.shop.logoUrl

  const send = async (method, body, type) => {
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/shop/logo', { method, body, headers: type ? { 'Content-Type': type } : undefined, credentials: 'same-origin' })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(json?.error || 'Logo kaydedilemedi.')
      setData(json.data)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const pick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // aynı dosya tekrar seçilebilsin
    if (!file) return
    try {
      setBusy(true)
      const { blob } = await prepareLogo(file)
      await send('POST', blob, blob.type)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Section icon={ImageIcon} title="Logo" desc="Müşteri portalında ve yazdırılan iş emrinde servis adının yanında görünür">
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <div className="grid h-24 w-40 place-items-center overflow-hidden rounded-xl border border-dashed border-zinc-700 bg-white/95 p-2">
          {logo ? <img src={logo} alt="Servis logosu" className="max-h-full max-w-full object-contain" /> : <span className="text-xs text-zinc-500">Logo yok</span>}
        </div>
        <div className="space-y-2">
          <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" onChange={pick} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => inputRef.current?.click()}>
              <Upload size={16} /> {busy ? 'Yükleniyor…' : logo ? 'Değiştir' : 'Logo Yükle'}
            </button>
            {logo && (
              <button type="button" className="btn btn-sm text-zinc-500 hover:text-red-400" disabled={busy} onClick={() => confirm('Logo kaldırılsın mı?') && send('DELETE')}>
                <Trash2 size={14} /> Kaldır
              </button>
            )}
          </div>
          <p className="text-xs text-zinc-500">PNG, JPEG, WebP veya SVG. Şeffaf arka planlı, yatay bir logo en iyi sonucu verir. Görsel otomatik olarak küçültülür.</p>
          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>
      </div>
    </Section>
  )
}

export default function Settings() {
  const { data, call } = useStore()
  const [f, setF] = useState(() => pick(data.shop))
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  // Başka sekmede değişirse formu güncelle (kaydedilmemiş değişiklik yoksa)
  const original = pick(data.shop)
  const dirty = KEYS.some((k) => f[k] !== original[k])
  useEffect(() => {
    if (!dirty) setF(pick(data.shop))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.shop])

  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setSaved(false) }

  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    // Yalnızca değişen alanlar gönderilir
    const body = Object.fromEntries(KEYS.filter((k) => f[k] !== original[k]).map((k) => [k, f[k]]))
    const r = await call('/shop', { method: 'PATCH', body })
    setBusy(false)
    if (r) {
      setF(pick(r.data.shop))
      setSaved(true)
    }
  }

  return (
    <form onSubmit={save}>
      <SectionTitle title="Servis profili" desc="Müşteri portalında, yazdırılan iş emirlerinde ve WhatsApp mesajlarında kullanılır.">
        <button className="btn btn-primary" disabled={!dirty || busy}><Save size={16} /> {busy ? 'Kaydediliyor…' : 'Kaydet'}</button>
      </SectionTitle>

      {saved && !dirty && <div className="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-300">Servis bilgileri kaydedildi.</div>}

      <div className="space-y-5">
        <Section icon={Store} title="Genel" desc="Servisinizin müşterilere görünen adı">
          <Field label="Servis adı" className="sm:col-span-2"><input className="input" value={f.name} onChange={set('name')} maxLength={100} required /></Field>
        </Section>

        <LogoSection />

        <Section icon={Phone} title="İletişim" desc="Müşteri portalında 'Ara' ve 'WhatsApp' butonları olarak görünür">
          <Field label="Telefon"><input className="input" type="tel" value={f.phone} onChange={set('phone')} placeholder="0 (5xx) xxx xx xx" maxLength={30} /></Field>
          <Field label="WhatsApp numarası">
            <input className="input" type="tel" value={f.whatsapp} onChange={set('whatsapp')} placeholder="Boşsa telefon kullanılır" maxLength={30} />
          </Field>
          <Field label="E-posta" className="sm:col-span-2">
            <div className="relative">
              <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input className="input !pl-9" type="email" value={f.email} onChange={set('email')} maxLength={120} />
            </div>
          </Field>
        </Section>

        <Section icon={MapPin} title="Adres ve çalışma saatleri" desc="Portalda 'Yol tarifi' bağlantısı adresinizle oluşturulur">
          <Field label="Adres" className="sm:col-span-2"><textarea className="input min-h-20" value={f.address} onChange={set('address')} maxLength={300} placeholder="Mahalle, cadde/sokak, no" /></Field>
          <Field label="İlçe / Şehir"><input className="input" value={f.city} onChange={set('city')} maxLength={60} placeholder="ör. Seyhan / Adana" /></Field>
          <Field label="Çalışma saatleri">
            <div className="relative">
              <Clock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input className="input !pl-9" value={f.hours} onChange={set('hours')} maxLength={120} placeholder="ör. Pzt–Cmt 08:30–18:30" />
            </div>
          </Field>
        </Section>

        <Section icon={Receipt} title="Belge bilgileri" desc="Yalnızca yazdırılan iş emrinde görünür; müşteri portalında gösterilmez">
          <Field label="Vergi dairesi"><input className="input" value={f.taxOffice} onChange={set('taxOffice')} maxLength={80} /></Field>
          <Field label="Vergi / TC kimlik no"><input className="input font-mono" inputMode="numeric" value={f.taxNo} onChange={set('taxNo')} maxLength={11} pattern="\d{10,11}" title="10 veya 11 haneli" /></Field>
          <Field label="İş emri alt notu" className="sm:col-span-2">
            <textarea className="input min-h-20" value={f.footerNote} onChange={set('footerNote')} maxLength={500} placeholder="ör. Değiştirilen parçalar 1 yıl garantilidir. Teslim alınmayan araçlar için günlük otopark ücreti uygulanır." />
          </Field>
        </Section>

        <div className="flex items-start gap-2 text-xs text-zinc-500">
          <Info size={14} className="mt-0.5 shrink-0" />
          <span>Bu bilgileri yalnızca yönetici değiştirebilir. Her değişiklik işlem geçmişine kaydedilir. <MessageCircle size={12} className="inline" /> WhatsApp mesajlarının imzasında servis adı kullanılır.</span>
        </div>
      </div>
    </form>
  )
}
