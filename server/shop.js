import express, { Router } from 'express'
import { get, run, tx } from './db.js'
import { HttpError } from './errors.js'
import { need } from './auth.js'
import { audit, diff } from './audit.js'
import { snapshot } from './api.js'

const COLS = ['phone', 'whatsapp', 'email', 'address', 'city', 'hours', 'tax_office', 'tax_no', 'footer_note']

// API alan adı -> [sütun, en fazla uzunluk, doğrulayıcı]
const FIELDS = {
  name: ['shop_name', 100],
  phone: ['phone', 30, (v) => /^[0-9+()\s-]*$/.test(v) || 'Telefon yalnızca rakam, boşluk, +, -, ( ) içerebilir.'],
  whatsapp: ['whatsapp', 30, (v) => /^[0-9+()\s-]*$/.test(v) || 'WhatsApp numarası yalnızca rakam ve +, -, ( ) içerebilir.'],
  email: ['email', 120, (v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || 'Geçerli bir e-posta girin.'],
  address: ['address', 300],
  city: ['city', 60],
  hours: ['hours', 120],
  taxOffice: ['tax_office', 80],
  taxNo: ['tax_no', 11, (v) => !v || /^\d{10,11}$/.test(v) || 'Vergi/TC kimlik no 10 veya 11 haneli olmalıdır.'],
  footerNote: ['footer_note', 500],
}

// Ham satır (geçmiş farkı için sütun adlarıyla)
const rawRow = (shopId) => ({
  shop_name: get('SELECT shop_name FROM users WHERE id = ?', shopId)?.shop_name,
  ...(get(`SELECT ${COLS.join(', ')} FROM shop_settings WHERE shop_id = ?`, shopId) || {}),
})

export const shopRouter = Router()

shopRouter.patch('/', need('yonetim'), (req, res) => {
  const sets = {}
  for (const [field, [col, max, check]] of Object.entries(FIELDS)) {
    if (req.body[field] === undefined) continue
    const v = String(req.body[field] ?? '').trim()
    if (v.length > max) throw new HttpError(400, `Bir alan çok uzun (en fazla ${max} karakter).`)
    const ok = check ? check(v) : true
    if (ok !== true) throw new HttpError(400, ok)
    sets[col] = v
  }
  if (sets.shop_name === '') throw new HttpError(400, 'Servis adı boş olamaz.')

  tx(() => {
    const before = rawRow(req.shop)
    const changes = diff('shop', before, sets)
    if (!changes.length) return
    if (sets.shop_name !== undefined) run('UPDATE users SET shop_name = ? WHERE id = ?', sets.shop_name, req.shop)
    const cols = Object.keys(sets).filter((c) => COLS.includes(c))
    if (cols.length) {
      run('INSERT OR IGNORE INTO shop_settings (shop_id) VALUES (?)', req.shop)
      run(`UPDATE shop_settings SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE shop_id = ?`, ...cols.map((c) => sets[c] || null), req.shop)
    }
    audit({ req, action: 'guncelle', entity: 'shop', entityId: req.shop, summary: `Servis bilgileri güncellendi (${changes.map((c) => c.field).join(', ')})`, changes })
  })
  res.json({ data: snapshot(req.shop, req.user.role) })
})

// ---------- Logo ----------
const MAX_LOGO = 512 * 1024

// Dosya türü, istemcinin bildirdiğine değil dosyanın ilk baytlarına göre belirlenir.
// SVG kabul edilmez (içinde betik çalıştırılabilir); tarayıcı SVG'yi PNG'ye çevirip gönderir.
export function sniffImage(buf) {
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png'
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg'
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp'
  return null
}

const KB = (n) => `${Math.max(1, Math.round(n / 1024))} KB`
const TYPE_LABEL = { 'image/png': 'PNG', 'image/jpeg': 'JPEG', 'image/webp': 'WebP' }

shopRouter.post('/logo', need('yonetim'), express.raw({ type: () => true, limit: MAX_LOGO }), (req, res) => {
  const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0)
  if (!buf.length) throw new HttpError(400, 'Logo dosyası boş.')
  const mime = sniffImage(buf)
  if (!mime) throw new HttpError(415, 'Logo PNG, JPEG veya WebP olmalıdır.')
  tx(() => {
    const had = get('SELECT 1 FROM shop_logos WHERE shop_id = ?', req.shop)
    run(
      'INSERT INTO shop_logos (shop_id, mime, data, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(shop_id) DO UPDATE SET mime = excluded.mime, data = excluded.data, updated_at = excluded.updated_at',
      req.shop, mime, buf, Date.now(),
    )
    audit({ req, action: had ? 'guncelle' : 'olustur', entity: 'shop', entityId: req.shop, summary: `Logo ${had ? 'değiştirildi' : 'yüklendi'} (${TYPE_LABEL[mime]}, ${KB(buf.length)})` })
  })
  res.status(201).json({ data: snapshot(req.shop, req.user.role) })
})

shopRouter.delete('/logo', need('yonetim'), (req, res) => {
  tx(() => {
    if (!get('SELECT 1 FROM shop_logos WHERE shop_id = ?', req.shop)) return
    run('DELETE FROM shop_logos WHERE shop_id = ?', req.shop)
    audit({ req, action: 'sil', entity: 'shop', entityId: req.shop, summary: 'Logo kaldırıldı' })
  })
  res.json({ data: snapshot(req.shop, req.user.role) })
})

// Herkese açık: portal ve yazdırılan belgeler oturum olmadan logoyu gösterebilmeli.
// Adres sürüm parametresi içerdiği için uzun süre önbelleğe alınabilir.
export const logoPublicRouter = Router()
logoPublicRouter.get('/:shopId', (req, res) => {
  const l = get('SELECT mime, data, updated_at FROM shop_logos WHERE shop_id = ?', String(req.params.shopId))
  if (!l) return res.status(404).json({ error: 'Logo bulunamadı.' })
  res.set({
    'Content-Type': l.mime,
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    'Cache-Control': req.query.v ? 'public, max-age=31536000, immutable' : 'no-cache',
    'Content-Disposition': 'inline; filename="logo"',
  })
  res.send(Buffer.from(l.data))
})
