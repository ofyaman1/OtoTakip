// Platform yönetimi › Site: tanıtım sayfasının tüm metinleri, logo/görseller ve şirket/iletişim bilgileri
import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, ExternalLink, ImagePlus, Plus, Trash2 } from 'lucide-react'
import { api } from '../api'
import { Field } from '../components/ui'
import { ICONS, SITE_DEFAULTS } from '../siteContent'
import { ICON_MAP } from '../landing/Landing'
import { assetUrl, resetSiteCache } from '../useSite'

const getIn = (o, path) => path.reduce((a, k) => a?.[k], o)
const setIn = (o, [k, ...rest], v) => {
  const copy = Array.isArray(o) ? [...o] : { ...o }
  copy[k] = rest.length ? setIn(o[k], rest, v) : v
  return copy
}

// Alan bileşenleri modül düzeyinde tanımlı (yazarken odak kaybolmasın); veriyi bağlamdan okur
const EditorCtx = createContext(null)
const useEditor = () => useContext(EditorCtx)

function Section({ title, hint, children, defaultOpen = false }) {
  return (
    <details open={defaultOpen} className="card group overflow-hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4">
        <span>
          <span className="font-bold">{title}</span>
          {hint && <span className="mt-0.5 block text-xs text-zinc-500">{hint}</span>}
        </span>
        <ChevronDown size={18} className="shrink-0 text-zinc-500 transition group-open:rotate-180" />
      </summary>
      <div className="space-y-4 border-t border-zinc-800 px-5 py-5">{children}</div>
    </details>
  )
}

function Text({ path, label, long, placeholder, className = '' }) {
  const { f, put } = useEditor()
  const v = getIn(f, path) ?? ''
  return (
    <Field label={label} className={className}>
      {long ? (
        <textarea className="input min-h-20" value={v} maxLength={1000} placeholder={placeholder} onChange={(e) => put(path, e.target.value)} />
      ) : (
        <input className="input" value={v} maxLength={200} placeholder={placeholder} onChange={(e) => put(path, e.target.value)} />
      )}
    </Field>
  )
}

function IconPick({ path }) {
  const { f, put } = useEditor()
  const v = getIn(f, path)
  const I = ICON_MAP[v]
  return (
    <Field label="İkon">
      <div className="flex items-center gap-2">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-red-500/10 text-red-400">{I && <I size={18} />}</span>
        <select className="input" value={v} onChange={(e) => put(path, e.target.value)}>
          {ICONS.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </div>
    </Field>
  )
}

function ImagePick({ path, label, hint }) {
  const { f, put, setMsg } = useEditor()
  const id = getIn(f, path)
  const [up, setUp] = useState(false)
  const pick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > 2 * 1024 * 1024) return setMsg({ ok: false, text: 'Görsel en fazla 2 MB olabilir.' })
    setUp(true)
    try {
      const res = await fetch('/api/admin/site/assets', { method: 'POST', credentials: 'same-origin', body: file })
      const j = await res.json()
      if (!res.ok) throw new Error(j.error || 'Yüklenemedi.')
      put(path, j.id)
      setMsg({ ok: true, text: 'Görsel yüklendi. Yayına almak için kaydedin.' })
    } catch (err) {
      setMsg({ ok: false, text: err.message })
    } finally {
      setUp(false)
    }
  }
  return (
    <Field label={label}>
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid h-16 min-w-24 place-items-center overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950 p-1">
          {id ? <img src={assetUrl(id)} alt="" className="max-h-14 max-w-48 object-contain" /> : <span className="px-2 text-xs text-zinc-600">Varsayılan</span>}
        </span>
        <span className="btn btn-ghost btn-sm relative cursor-pointer border border-zinc-700">
          <ImagePlus size={14} /> {up ? 'Yükleniyor…' : id ? 'Değiştir' : 'Yükle'}
          <input type="file" accept="image/png,image/jpeg,image/webp" className="absolute inset-0 cursor-pointer opacity-0" onChange={pick} disabled={up} aria-label={`${label} yükle`} />
        </span>
        {id && <button type="button" className="btn btn-ghost btn-sm text-zinc-400" onClick={() => put(path, '')}><Trash2 size={14} /> Kaldır</button>}
      </div>
      {hint && <span className="mt-1 block text-xs text-zinc-500">{hint}</span>}
    </Field>
  )
}

// Liste düzenleyici: öğe ekle / sil / sırala. render(yol, öğe) her öğenin alanlarını çizer.
function List({ path, template, addLabel, render, max = 30 }) {
  const { f, put } = useEditor()
  const items = getIn(f, path) || []
  const move = (i, d) => {
    const next = [...items]
    ;[next[i], next[i + d]] = [next[i + d], next[i]]
    put(path, next)
  }
  return (
    <div className="space-y-3">
      {items.map((it, i) => (
        <div key={i} className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-3">
          <div className="mb-2 flex items-center justify-between text-xs text-zinc-500">
            <span>#{i + 1}</span>
            <span className="flex gap-1">
              <button type="button" className="rounded p-1 hover:bg-zinc-800 disabled:opacity-30" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Yukarı taşı"><ArrowUp size={14} /></button>
              <button type="button" className="rounded p-1 hover:bg-zinc-800 disabled:opacity-30" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label="Aşağı taşı"><ArrowDown size={14} /></button>
              <button type="button" className="rounded p-1 text-red-400 hover:bg-red-500/10" onClick={() => put(path, items.filter((_, k) => k !== i))} aria-label="Sil"><Trash2 size={14} /></button>
            </span>
          </div>
          {render([...path, i], it)}
        </div>
      ))}
      {items.length < max && (
        <button type="button" className="btn btn-ghost btn-sm border border-dashed border-zinc-700" onClick={() => put(path, [...items, structuredClone(template)])}>
          <Plus size={14} /> {addLabel}
        </button>
      )}
    </div>
  )
}

// Basit metin listesi (madde işaretleri)
function Strings({ path, label, addLabel, placeholder }) {
  const { f, put } = useEditor()
  const items = getIn(f, path) || []
  return (
    <Field label={label}>
      <div className="space-y-2">
        {items.map((s, i) => (
          <div key={i} className="flex gap-2">
            <input className="input" value={s} maxLength={200} placeholder={placeholder} onChange={(e) => put([...path, i], e.target.value)} />
            <button type="button" className="rounded-lg px-2 text-red-400 hover:bg-red-500/10" onClick={() => put(path, items.filter((_, k) => k !== i))} aria-label="Sil"><Trash2 size={15} /></button>
          </div>
        ))}
        {items.length < 30 && <button type="button" className="btn btn-ghost btn-sm border border-dashed border-zinc-700" onClick={() => put(path, [...items, ''])}><Plus size={14} /> {addLabel}</button>}
      </div>
    </Field>
  )
}

function Reset({ k }) {
  const { put } = useEditor()
  const reset = () => { if (confirm('Bu bölüm ilk haline döndürülsün mü? (Kaydedene kadar yayına geçmez.)')) put([k], structuredClone(SITE_DEFAULTS[k])) }
  return <button type="button" className="text-xs text-zinc-500 hover:text-zinc-300" onClick={reset}>Bu bölümü ilk haline döndür</button>
}

const TrialNote = () => <p className="text-xs text-zinc-500">Metinlerde <code className="rounded bg-zinc-800 px-1">{'{deneme}'}</code> yazan yer, Fiyatlandırma'daki deneme gün sayısıyla değiştirilir.</p>

// İkonlu kart (özellik / adım)
const IconCard = (p) => (
  <div className="grid gap-3 sm:grid-cols-[220px_1fr]">
    <IconPick path={[...p, 'icon']} />
    <div className="grid gap-3"><Text path={[...p, 'title']} label="Başlık" /><Text path={[...p, 'text']} label="Metin" long /></div>
  </div>
)

export default function SiteEditor({ initial, onSaved }) {
  const [f, setF] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const [dirty, setDirty] = useState(false)

  const put = useCallback((path, v) => { setF((cur) => setIn(cur, path, v)); setDirty(true); setMsg(null) }, [])
  const ctx = useMemo(() => ({ f, put, setMsg }), [f, put])

  const save = async () => {
    setBusy(true)
    setMsg(null)
    try {
      const r = await api('/admin/site', { method: 'PUT', body: { content: f } })
      setF(r.content)
      setDirty(false)
      resetSiteCache()
      onSaved?.(r.content)
      setMsg({ ok: true, text: 'Kaydedildi. Tanıtım sayfası güncellendi.' })
    } catch (err) {
      setMsg({ ok: false, text: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <EditorCtx.Provider value={ctx}>
      <div className="space-y-4 pb-24">
        <p className="max-w-3xl text-sm text-zinc-400">
          Tanıtım sayfasındaki her metni, logoyu ve görseli buradan değiştirebilirsiniz. Şirket bilgileri tanıtım sayfasının alt bilgisinde, yasal metinlerde ve servislere giden uyarılarda da kullanılır.
        </p>

        <Section title="Şirket ve iletişim" hint="Alt bilgi, yasal metinler, destek uyarıları" defaultOpen>
          <div className="grid gap-4 sm:grid-cols-2">
            <Text path={['company', 'title']} label="Ticari unvan" placeholder="ör. Örnek Yazılım Ltd. Şti." />
            <Text path={['company', 'website']} label="Site adresi" placeholder="ör. https://ototakip.com.tr" />
            <Text path={['company', 'phone']} label="Telefon" placeholder="ör. 0 (212) 000 00 00" />
            <Text path={['company', 'whatsapp']} label="WhatsApp numarası" placeholder="ör. 0 5xx xxx xx xx" />
            <Text path={['company', 'email']} label="E-posta" placeholder="ör. destek@alanadi.com" />
            <Text path={['company', 'hours']} label="Çalışma saatleri" />
            <Text path={['company', 'address']} label="Açık adres" long className="sm:col-span-2" />
            <Text path={['company', 'city']} label="Kısa konum (adres yoksa gösterilir)" />
            <Text path={['company', 'kep']} label="KEP adresi" />
            <Text path={['company', 'taxOffice']} label="Vergi dairesi" />
            <Text path={['company', 'taxNo']} label="Vergi no" />
            <Text path={['company', 'mersis']} label="MERSİS no" />
          </div>
          <p className="text-xs text-zinc-500">Telefon ve e-posta, süresi biten ya da askıya alınan servislere "bizimle iletişime geçin" uyarısında da gösterilir. Boş bırakılan alanlar yasal metinlerde "[… girilmedi]" olarak görünür.</p>
        </Section>

        <Section title="Marka ve logo">
          <div className="grid gap-4 sm:grid-cols-2">
            <Text path={['brand', 'name']} label="Marka adı" />
            <ImagePick path={['brand', 'logo']} label="Logo" hint="PNG (şeffaf), JPEG veya WebP, en fazla 2 MB. 36 px yükseklikte gösterilir; yatay logo önerilir. Boşsa varsayılan logo." />
          </div>
        </Section>

        <Section title="Sosyal medya" hint="Boş bırakılanlar gösterilmez">
          <div className="grid gap-4 sm:grid-cols-2">
            {[['instagram', 'Instagram'], ['facebook', 'Facebook'], ['youtube', 'YouTube'], ['linkedin', 'LinkedIn'], ['x', 'X (Twitter)']].map(([k, l]) => (
              <Text key={k} path={['social', k]} label={l} placeholder="https://…" />
            ))}
          </div>
        </Section>

        <Section title="Arama motoru (SEO)">
          <Text path={['seo', 'title']} label="Sayfa başlığı" />
          <Text path={['seo', 'description']} label="Açıklama" long />
        </Section>

        <Section title="Giriş bölümü (sayfanın en üstü)">
          <TrialNote />
          <div className="grid gap-4 sm:grid-cols-2">
            <Text path={['hero', 'badge']} label="Üst etiket" />
            <Text path={['hero', 'title']} label="Başlık" />
            <Text path={['hero', 'highlight']} label="Başlığın renkli kısmı" />
            <Text path={['hero', 'primaryCta']} label="Ana düğme (kayıt ekranını açar)" />
            <Text path={['hero', 'secondaryCta']} label="İkinci düğme" />
            <ImagePick path={['hero', 'image']} label="Sağdaki görsel" hint="Boşsa panel önizlemesi çizilir. Geniş (yatay) bir ekran görüntüsü önerilir." />
          </div>
          <Text path={['hero', 'text']} label="Açıklama" long />
          <Strings path={['hero', 'bullets']} label="Onay işaretli maddeler" addLabel="Madde ekle" />
          <Reset k="hero" />
        </Section>

        <Section title="Rakamlar şeridi">
          <List path={['stats']} template={{ value: '', label: '' }} addLabel="Rakam ekle" max={8} render={(p) => (
            <div className="grid gap-3 sm:grid-cols-2"><Text path={[...p, 'value']} label="Değer" /><Text path={[...p, 'label']} label="Açıklama" /></div>
          )} />
          <Reset k="stats" />
        </Section>

        <Section title="Sorunlar bölümü">
          <div className="grid gap-4 sm:grid-cols-2">
            <Text path={['problems', 'eyebrow']} label="Üst başlık" />
            <Text path={['problems', 'title']} label="Başlık" />
          </div>
          <Text path={['problems', 'desc']} label="Açıklama" long />
          <List path={['problems', 'items']} template={{ title: '', text: '', quote: '' }} addLabel="Sorun ekle" max={6} render={(p) => (
            <div className="grid gap-3"><Text path={[...p, 'title']} label="Başlık" /><Text path={[...p, 'text']} label="Metin" long /><Text path={[...p, 'quote']} label="Alıntı" /></div>
          )} />
          <Text path={['problems', 'solution']} label="Çözüm cümlesi" long />
          <Reset k="problems" />
        </Section>

        <Section title="Özellikler bölümü" hint="Sekmeler ve her sekmedeki kartlar">
          <div className="grid gap-4 sm:grid-cols-2">
            <Text path={['features', 'eyebrow']} label="Üst başlık" />
            <Text path={['features', 'title']} label="Başlık" />
          </div>
          <Text path={['features', 'desc']} label="Açıklama" long />
          <List path={['features', 'tabs']} template={{ name: '', items: [] }} addLabel="Sekme ekle" max={8} render={(p) => (
            <div className="space-y-3">
              <Text path={[...p, 'name']} label="Sekme adı" />
              <List path={[...p, 'items']} template={{ icon: 'Check', title: '', text: '' }} addLabel="Kart ekle" max={12} render={IconCard} />
            </div>
          )} />
          <Reset k="features" />
        </Section>

        <Section title="Nasıl çalışır">
          <div className="grid gap-4 sm:grid-cols-2">
            <Text path={['steps', 'eyebrow']} label="Üst başlık" />
            <Text path={['steps', 'title']} label="Başlık" />
          </div>
          <List path={['steps', 'items']} template={{ icon: 'Check', title: '', text: '' }} addLabel="Adım ekle" max={6} render={IconCard} />
          <Reset k="steps" />
        </Section>

        <Section title="Fiyat bölümü" hint="Fiyatlar Fiyatlandırma sekmesinden gelir; burada yalnızca metinler">
          <div className="grid gap-4 sm:grid-cols-2">
            <Text path={['pricing', 'eyebrow']} label="Üst başlık" />
            <Text path={['pricing', 'title']} label="Başlık" />
            <Text path={['pricing', 'featuredBadge']} label="Öne çıkan etiketi" />
            <Text path={['pricing', 'cta']} label="Düğme metni" />
          </div>
          <Text path={['pricing', 'desc']} label="Açıklama" long />
          <Strings path={['pricing', 'includes']} label="Pakete dahil olanlar" addLabel="Madde ekle" />
          <Reset k="pricing" />
        </Section>

        <Section title="Sık sorulan sorular">
          <div className="grid gap-4 sm:grid-cols-2">
            <Text path={['faq', 'eyebrow']} label="Üst başlık" />
            <Text path={['faq', 'title']} label="Başlık" />
          </div>
          <List path={['faq', 'items']} template={{ q: '', a: '' }} addLabel="Soru ekle" render={(p) => (
            <div className="grid gap-3"><Text path={[...p, 'q']} label="Soru" /><Text path={[...p, 'a']} label="Cevap" long /></div>
          )} />
          <Reset k="faq" />
        </Section>

        <Section title="Kapanış çağrısı">
          <TrialNote />
          <Text path={['cta', 'title']} label="Başlık" />
          <Text path={['cta', 'text']} label="Metin" long />
          <Text path={['cta', 'button']} label="Düğme" />
          <Reset k="cta" />
        </Section>

        <Section title="Alt bilgi">
          <Text path={['footer', 'about']} label="Kısa tanıtım" long />
          <Text path={['footer', 'copyright']} label="Telif satırı (yıl ve unvan otomatik eklenir)" />
        </Section>

        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-800 bg-zinc-950/90 backdrop-blur">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3 sm:px-8">
            <button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Kaydediliyor…' : 'Değişiklikleri kaydet'}</button>
            <a href="/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-zinc-400 hover:text-white">Tanıtım sayfasını aç <ExternalLink size={14} /></a>
            {dirty && !msg && <span className="text-sm text-amber-300">Kaydedilmemiş değişiklik var</span>}
            {msg && <span className={`text-sm ${msg.ok ? 'text-emerald-400' : 'text-red-400'}`} role="status">{msg.text}</span>}
          </div>
        </div>
      </div>
    </EditorCtx.Provider>
  )
}
