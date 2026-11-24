import { Router } from 'express'
import { all, get, run } from './db.js'
import { HttpError } from './errors.js'
import { need } from './auth.js'

// WhatsApp gönderimleri wa.me bağlantısıyla kullanıcının telefonundan/bilgisayarından yapılır.
// Burada yalnızca "kim, kime, hangi metni gönderdi" kaydı tutulur.
export const messagesRouter = Router()

const KINDS = ['durum', 'randevu', 'hatirlatma', 'kampanya', 'portal', 'teklif', 'diger']

// Kayıt eklemek herkese açık (usta da müşteriye bildirim gönderebilir); listeyi görmek yetki ister
messagesRouter.post('/', (req, res) => {
  const kind = KINDS.includes(req.body.kind) ? req.body.kind : 'diger'
  const text = String(req.body.text || '').slice(0, 2000)
  if (!text.trim()) throw new HttpError(400, 'Mesaj boş.')
  let customerId = null
  if (req.body.customerId) {
    const c = get('SELECT id FROM customers WHERE id = ? AND shop_id = ?', String(req.body.customerId), req.shop)
    if (!c) throw new HttpError(404, 'Müşteri bulunamadı.')
    customerId = c.id
  }
  run('INSERT INTO message_log (shop_id, at, user_id, customer_id, kind, text) VALUES (?,?,?,?,?,?)', req.shop, new Date().toISOString(), req.user.id, customerId, kind, text)
  res.status(201).json({ ok: true })
})

messagesRouter.get('/', need('mesaj'), (req, res) => {
  const before = Number(req.query.before) || null
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 200)
  const rows = all(
    `SELECT m.id, m.at, m.kind, m.text, m.customer_id AS customerId, c.name AS customerName, u.name AS userName
     FROM message_log m LEFT JOIN customers c ON c.id = m.customer_id LEFT JOIN users u ON u.id = m.user_id
     WHERE m.shop_id = ? ${before ? 'AND m.id < ?' : ''} ORDER BY m.id DESC LIMIT ?`,
    ...(before ? [req.shop, before, limit + 1] : [req.shop, limit + 1]),
  )
  res.json({ items: rows.slice(0, limit), hasMore: rows.length > limit })
})
