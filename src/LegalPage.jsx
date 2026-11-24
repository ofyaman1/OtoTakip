// Yasal metin sayfası (/yasal/:slug). Metin yönetimden gelir; basit biçim desteklenir (HTML çalıştırılmaz).
import { Fragment, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import SiteLogo from './components/SiteLogo'
import { SiteFooter } from './landing/Landing'

// **kalın** destekli satır içi metin
function Inline({ text }) {
  const parts = String(text).split(/(\*\*[^*]+\*\*)/g)
  return parts.map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <strong key={i} className="font-semibold text-zinc-100">{p.slice(2, -2)}</strong> : <Fragment key={i}>{p}</Fragment>))
}

// "## " başlık, "### " alt başlık, "- " madde, boş satır = paragraf
export function LegalText({ body }) {
  const blocks = []
  let para = []
  let list = null
  const flush = () => {
    if (para.length) blocks.push({ t: 'p', text: para.join(' ') })
    if (list) blocks.push({ t: 'ul', items: list })
    para = []
    list = null
  }
  for (const raw of String(body || '').split('\n')) {
    const line = raw.trim()
    if (!line) { flush(); continue }
    if (line.startsWith('### ')) { flush(); blocks.push({ t: 'h3', text: line.slice(4) }); continue }
    if (line.startsWith('## ')) { flush(); blocks.push({ t: 'h2', text: line.slice(3) }); continue }
    if (line.startsWith('- ')) { if (para.length) { blocks.push({ t: 'p', text: para.join(' ') }); para = [] } (list ||= []).push(line.slice(2)); continue }
    if (list) { blocks.push({ t: 'ul', items: list }); list = null }
    para.push(line)
  }
  flush()
  return (
    <div className="space-y-4 text-[15px] leading-relaxed text-zinc-300">
      {blocks.map((b, i) => {
        if (b.t === 'h2') return <h2 key={i} className="pt-4 text-lg font-bold text-white">{b.text}</h2>
        if (b.t === 'h3') return <h3 key={i} className="pt-2 font-bold text-zinc-100">{b.text}</h3>
        if (b.t === 'ul') return <ul key={i} className="list-disc space-y-1.5 pl-5 marker:text-red-500">{b.items.map((it, k) => <li key={k}><Inline text={it} /></li>)}</ul>
        return <p key={i}><Inline text={b.text} /></p>
      })}
    </div>
  )
}

export default function LegalPage() {
  const { slug } = useParams()
  const [doc, setDoc] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    setDoc(null)
    setError('')
    fetch(`/api/legal/${encodeURIComponent(slug)}`)
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Metin bulunamadı.'); return j })
      .then((d) => { setDoc(d); document.title = d.title })
      .catch((e) => setError(e.message))
    window.scrollTo(0, 0)
  }, [slug])

  return (
    <div className="min-h-screen">
      <header className="border-b border-zinc-800 bg-zinc-950/80">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link to="/"><SiteLogo /></Link>
          <Link to="/" className="inline-flex items-center gap-1 text-sm text-zinc-400 hover:text-white"><ArrowLeft size={16} /> Ana sayfa</Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        {error && <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</div>}
        {!doc && !error && <div className="text-sm text-zinc-500">Yükleniyor…</div>}
        {doc && (
          <article>
            <h1 className="text-3xl font-extrabold tracking-tight">{doc.title}</h1>
            <div className="mt-2 text-xs text-zinc-500">
              Sürüm {doc.version}{doc.updatedAt && ` · Son güncelleme: ${new Date(doc.updatedAt).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}`}
            </div>
            <div className="mt-8"><LegalText body={doc.body} /></div>
          </article>
        )}
      </main>
      <SiteFooter />
    </div>
  )
}
