// Tanıtım sayfası içeriği, site görselleri ve yasal metinler.
// Herkese açık okuma uçları burada; düzenleme uçları platform yönetimindedir (admin.js).
import { Router } from 'express'
import { randomBytes } from 'node:crypto'
import { all, get, run } from './db.js'
import { HttpError } from './errors.js'
import { SITE_DEFAULTS, mergeSite } from '../src/siteContent.js'
import { LEGAL_DEFAULTS, LEGAL_DOCS, fillLegal } from '../src/legalDefaults.js'
import { getPricing } from './pricing.js'

const readSetting = (key) => {
  const row = get('SELECT value FROM platform_settings WHERE key = ?', key)
  return row ? JSON.parse(row.value) : null
}
const writeSetting = (key, value) =>
  run('INSERT INTO platform_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, JSON.stringify(value))

// ---------- Site içeriği ----------
export const getSite = () => mergeSite(readSetting('site') || {})
export const saveSite = (content) => writeSetting('site', content)

// Servislere gösterilen destek iletişimi = şirket telefonu/e-postası
export const supportContact = () => {
  const { company } = getSite()
  return { phone: company.phone, email: company.email }
}

// ---------- Görseller ----------
export const MAX_ASSET = 2 * 1024 * 1024
export function addAsset(mime, buf) {
  const id = randomBytes(9).toString('base64url')
  run('INSERT INTO site_assets (id, mime, data, created_at) VALUES (?,?,?,?)', id, mime, buf, Date.now())
  return id
}
// İçerikte kullanılmayan ve 1 saatten eski görseller silinir (yüklenip kaydedilmeyenler dahil)
export function pruneAssets(content) {
  const used = new Set([content.brand.logo, content.hero.image].filter(Boolean))
  const old = all('SELECT id FROM site_assets WHERE created_at < ?', Date.now() - 3600e3)
  for (const { id } of old) if (!used.has(id)) run('DELETE FROM site_assets WHERE id = ?', id)
}

// ---------- Yasal metinler ----------
export function getLegal() {
  const saved = readSetting('legal') || {}
  return Object.fromEntries(Object.keys(LEGAL_DOCS).map((slug) => {
    const s = saved[slug]
    return [slug, { slug, title: LEGAL_DOCS[slug], body: s?.body ?? LEGAL_DEFAULTS[slug], version: s?.version ?? 1, updatedAt: s?.updatedAt ?? null, isDefault: !s || s.body === LEGAL_DEFAULTS[slug] }]
  }))
}

// Metin değişirse sürüm artar (kayıtta hangi sürümün onaylandığı saklanır)
export function saveLegalDoc(slug, body) {
  const saved = readSetting('legal') || {}
  const cur = getLegal()[slug]
  if (cur.body === body) return { changed: false, doc: cur }
  saved[slug] = { body, version: cur.version + 1, updatedAt: new Date().toISOString() }
  writeSetting('legal', saved)
  return { changed: true, doc: getLegal()[slug] }
}

// Kayıtta onaylanan metinlerin sürümleri
export const acceptedVersions = () => {
  const l = getLegal()
  return ['kosullar', 'mesafeli', 'kvkk'].map((s) => `${s}:v${l[s].version}`).join(',')
}

// ---------- Herkese açık uçlar ----------
export const siteRouter = Router()
siteRouter.get('/', (req, res) => {
  res.set('Cache-Control', 'no-cache')
  res.json({ content: getSite(), trialDays: getPricing().trialDays })
})
siteRouter.get('/asset/:id', (req, res) => {
  const a = get('SELECT mime, data FROM site_assets WHERE id = ?', String(req.params.id))
  if (!a) return res.status(404).json({ error: 'Görsel bulunamadı.' })
  res.set({
    'Content-Type': a.mime,
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'Cache-Control': 'public, max-age=31536000, immutable', // kimlik her yüklemede değişir
  })
  res.send(Buffer.from(a.data))
})

export const legalRouter = Router()
legalRouter.get('/', (req, res) => {
  res.json({ docs: Object.values(getLegal()).map(({ slug, title, version, updatedAt }) => ({ slug, title, version, updatedAt })) })
})
legalRouter.get('/:slug', (req, res) => {
  const doc = getLegal()[req.params.slug]
  if (!doc) throw new HttpError(404, 'Metin bulunamadı.')
  const site = getSite()
  res.json({ slug: doc.slug, title: doc.title, version: doc.version, updatedAt: doc.updatedAt, body: fillLegal(doc.body, site.company, site.brand.name) })
})
