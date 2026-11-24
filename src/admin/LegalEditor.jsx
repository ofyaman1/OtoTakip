// Platform yönetimi › Yasal metinler: KVKK, kullanım koşulları, gizlilik, çerez, mesafeli satış
import { useEffect, useState } from 'react'
import { ExternalLink, Eye, Pencil, RotateCcw, TriangleAlert } from 'lucide-react'
import { api } from '../api'
import { LEGAL_DEFAULTS, fillLegal } from '../legalDefaults'
import { LegalText } from '../LegalPage'

const PLACEHOLDERS = ['{marka}', '{unvan}', '{adres}', '{eposta}', '{telefon}', '{mersis}', '{vergiDairesi}', '{vergiNo}', '{kep}', '{site}']

export default function LegalEditor({ site }) {
  const [docs, setDocs] = useState(null)
  const [slug, setSlug] = useState('kvkk')
  const [body, setBody] = useState('')
  const [preview, setPreview] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)

  useEffect(() => {
    api('/admin/legal').then((r) => {
      setDocs(r.docs)
      setBody(r.docs.find((d) => d.slug === 'kvkk').body)
    }).catch((e) => setMsg({ ok: false, text: e.message }))
  }, [])

  if (!docs) return <div className="text-sm text-zinc-500">{msg?.text || 'Yükleniyor…'}</div>
  const doc = docs.find((d) => d.slug === slug)
  const dirty = body !== doc.body
  const missing = site ? PLACEHOLDERS.filter((p) => body.includes(p) && fillLegal(p, site.company, site.brand.name).startsWith('[')) : []

  const choose = (s) => {
    if (dirty && !confirm('Kaydedilmemiş değişiklikler kaybolacak. Devam edilsin mi?')) return
    setSlug(s)
    setBody(docs.find((d) => d.slug === s).body)
    setMsg(null)
  }
  const save = async () => {
    setBusy(true)
    setMsg(null)
    try {
      const r = await api(`/admin/legal/${slug}`, { method: 'PUT', body: { body } })
      setDocs(docs.map((d) => (d.slug === slug ? r.doc : d)))
      setBody(r.doc.body)
      setMsg({ ok: true, text: `Kaydedildi (sürüm ${r.doc.version}).` })
    } catch (err) {
      setMsg({ ok: false, text: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
        <TriangleAlert size={16} className="mt-0.5 shrink-0" />
        <span>Bu metinler genel bir taslaktır. Yayına almadan önce bir hukukçuya kontrol ettirin. Metin değiştikçe sürüm numarası artar; kayıt olan servislerin hangi sürümü onayladığı saklanır.</span>
      </div>

      <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
        <nav className="flex gap-1 overflow-x-auto lg:flex-col">
          {docs.map((d) => (
            <button key={d.slug} onClick={() => choose(d.slug)} className={`shrink-0 cursor-pointer rounded-lg px-3 py-2 text-left text-sm ${slug === d.slug ? 'bg-zinc-800 font-semibold text-white' : 'text-zinc-400 hover:bg-zinc-900 hover:text-white'}`}>
              {d.title}
              <span className="block text-[11px] font-normal text-zinc-500">Sürüm {d.version}{d.isDefault ? ' · taslak' : ''}</span>
            </button>
          ))}
        </nav>

        <div className="card p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold">{doc.title}</h3>
              <div className="text-xs text-zinc-500">Sürüm {doc.version}{doc.updatedAt ? ` · ${new Date(doc.updatedAt).toLocaleString('tr-TR')}` : ' · ilk taslak'}</div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-ghost btn-sm border border-zinc-700" onClick={() => setPreview(!preview)}>{preview ? <><Pencil size={14} /> Düzenle</> : <><Eye size={14} /> Önizle</>}</button>
              <button className="btn btn-ghost btn-sm border border-zinc-700" onClick={() => { if (confirm('Metin ilk taslağa döndürülsün mü? (Kaydedene kadar yayına geçmez.)')) setBody(LEGAL_DEFAULTS[slug]) }}><RotateCcw size={14} /> Taslağa döndür</button>
              <a href={`/yasal/${slug}`} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm border border-zinc-700"><ExternalLink size={14} /> Sayfayı aç</a>
            </div>
          </div>

          {preview ? (
            <div className="max-h-[65vh] overflow-y-auto rounded-lg border border-zinc-800 bg-zinc-950 p-5">
              <LegalText body={fillLegal(body, site?.company, site?.brand?.name)} />
            </div>
          ) : (
            <textarea className="input min-h-[60vh] font-mono text-[13px] leading-relaxed" value={body} onChange={(e) => setBody(e.target.value)} spellCheck={false} />
          )}

          <div className="mt-3 space-y-1 text-xs text-zinc-500">
            <div>Biçim: <code className="rounded bg-zinc-800 px-1">## Başlık</code> <code className="rounded bg-zinc-800 px-1">### Alt başlık</code> <code className="rounded bg-zinc-800 px-1">- madde</code> <code className="rounded bg-zinc-800 px-1">**kalın**</code> · boş satır yeni paragraf.</div>
            <div>Şirket bilgileri (Site › Şirket ve iletişim) şu yer tutuculara yazılır: {PLACEHOLDERS.map((p) => <code key={p} className="mr-1 rounded bg-zinc-800 px-1">{p}</code>)}</div>
            {missing.length > 0 && <div className="text-amber-300">Eksik şirket bilgisi: {missing.join(', ')} — Site sekmesinden doldurun.</div>}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button className="btn btn-primary" disabled={busy || !dirty} onClick={save}>{busy ? 'Kaydediliyor…' : 'Kaydet'}</button>
            {dirty && !msg && <span className="text-sm text-amber-300">Kaydedilmemiş değişiklik var</span>}
            {msg && <span className={`text-sm ${msg.ok ? 'text-emerald-400' : 'text-red-400'}`} role="status">{msg.text}</span>}
          </div>
        </div>
      </div>
    </div>
  )
}
