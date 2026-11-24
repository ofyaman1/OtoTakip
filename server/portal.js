import { Router } from 'express'
import { randomBytes } from 'node:crypto'
import { all, get, run, tx } from './db.js'
import { HttpError } from './errors.js'
import { audit } from './audit.js'
import { checkPassword, hashPassword, limit, parseCookies, sha256, verifyPassword } from './auth.js'
import { fmtTL, phoneKey } from '../src/utils.js'
import { publicShopInfo } from './shopInfo.js'
import { getConfigKey } from './config.js'
import { isClosed, statusMap, woTotals } from '../src/config.js'

// Herkese açık müşteri portalı. Erişim yalnızca bağlantıdaki anahtarla olur;
// yanıtta sadece o müşterinin kendi bilgileri bulunur.
export const portalRouter = Router()

// Anahtar tahminini zorlaştırmak için IP başına dakikada 60 istek
const hits = new Map()
portalRouter.use((req, res, next) => {
  const now = Date.now()
  const h = hits.get(req.ip)
  if (!h || h.reset < now) hits.set(req.ip, { n: 1, reset: now + 60e3 })
  else if (++h.n > 60) throw new HttpError(429, 'Çok fazla istek. Lütfen biraz sonra tekrar deneyin.')
  // Portal sayfası arama motorlarına ve başka sitelere sızmasın
  res.set('X-Robots-Tag', 'noindex, nofollow')
  res.set('Referrer-Policy', 'no-referrer')
  res.set('Cache-Control', 'no-store')
  next()
})

const TOKEN_RE = /^[A-Za-z0-9_-]{20,64}$/

function customerByToken(token) {
  if (!TOKEN_RE.test(token)) throw new HttpError(404, 'Bağlantı geçersiz veya iptal edilmiş.')
  const c = get('SELECT * FROM customers WHERE portal_token = ?', token)
  if (!c) throw new HttpError(404, 'Bağlantı geçersiz veya iptal edilmiş.')
  return c
}

// ---------- Telefon + şifreyle giriş ----------
const COOKIE = 'ototakip_portal'
const SESSION_DAYS = 30
const isProd = process.env.NODE_ENV === 'production'

// Servis kodu: aynı telefon birden fazla serviste kayıtlıysa müşteri girişte bu kodu yazar
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // karışan karakterler (0/O, 1/I) yok
export function shopCodeOf(shopId) {
  const row = get('SELECT shop_code FROM users WHERE id = ?', shopId)
  if (row?.shop_code) return row.shop_code
  for (;;) {
    const code = Array.from(randomBytes(6), (b) => CODE_CHARS[b % CODE_CHARS.length]).join('')
    if (!get('SELECT 1 FROM users WHERE shop_code = ?', code)) {
      run('UPDATE users SET shop_code = ? WHERE id = ?', code, shopId)
      return code
    }
  }
}

// Bağlantıdaki anahtarla ya da giriş oturumuyla ("me") müşteriyi bulur
function customerOf(req) {
  if (req.params.token !== 'me') {
    req.portalVia = 'link'
    return customerByToken(req.params.token)
  }
  const token = parseCookies(req.headers.cookie)[COOKIE]
  const s = token && get('SELECT customer_id FROM portal_sessions WHERE token_hash = ? AND expires_at > ?', sha256(token), Date.now())
  const c = s && get('SELECT * FROM customers WHERE id = ? AND portal_password_hash IS NOT NULL', s.customer_id)
  if (!c) throw new HttpError(401, 'Oturumunuzun süresi doldu. Lütfen tekrar giriş yapın.')
  req.portalVia = 'session'
  req.portalSession = sha256(token)
  return c
}

const maskPhone = (p) => {
  const d = phoneKey(p)
  return d.length >= 10 ? `0${d.slice(0, 3)} *** ** ${d.slice(-2)}` : ''
}

portalRouter.post('/login', (req, res) => {
  const recordFail = limit(`plogin:${req.ip}`, 10, 15 * 60e3, 'Çok fazla hatalı deneme. Lütfen 15 dakika sonra tekrar deneyin.')
  const key = phoneKey(req.body.phone)
  const password = String(req.body.password || '')
  const code = String(req.body.shopCode || '').trim().toUpperCase()
  if (key.length < 10 || !password) throw new HttpError(400, 'Telefon numaranızı ve şifrenizi girin.')
  const recordPhoneFail = limit(`plogin-tel:${key}`, 10, 60 * 60e3, 'Bu numarayla çok fazla hatalı deneme yapıldı. Lütfen 1 saat sonra tekrar deneyin.')

  const candidates = all(
    `SELECT c.*, o.shop_code AS code FROM customers c JOIN users o ON o.id = c.shop_id
     WHERE c.portal_password_hash IS NOT NULL AND o.active = 1`,
  ).filter((c) => phoneKey(c.phone) === key && (!code || c.code === code))
  const matches = candidates.filter((c) => verifyPassword(password, c.portal_password_hash))
  if (!matches.length) {
    recordFail()
    recordPhoneFail()
    throw new HttpError(401, code ? 'Telefon, şifre veya servis kodu hatalı.' : 'Telefon numarası veya şifre hatalı.')
  }
  if (matches.length > 1) {
    return res.status(409).json({ error: 'Bu telefonla birden fazla serviste kaydınız var. Giriş yapmak istediğiniz servisin kodunu yazın (servisinizden alabilirsiniz).', code: 'need_shop_code' })
  }
  const c = matches[0]
  const token = randomBytes(32).toString('base64url')
  run('DELETE FROM portal_sessions WHERE expires_at < ?', Date.now())
  run('INSERT INTO portal_sessions (token_hash, customer_id, shop_id, expires_at) VALUES (?,?,?,?)', sha256(token), c.id, c.shop_id, Date.now() + SESSION_DAYS * 864e5)
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: isProd, maxAge: SESSION_DAYS * 864e5, path: '/api/portal' })
  audit({ req, shopId: c.shop_id, actor: { id: null, name: `${c.name} (müşteri portalı)`, role: null }, action: 'giris', entity: 'customers', entityId: c.id, summary: 'Müşteri portala telefon ve şifreyle giriş yaptı' })
  res.json({ ok: true })
})

portalRouter.post('/logout', (req, res) => {
  const token = parseCookies(req.headers.cookie)[COOKIE]
  if (token) run('DELETE FROM portal_sessions WHERE token_hash = ?', sha256(token))
  res.clearCookie(COOKIE, { path: '/api/portal' })
  res.json({ ok: true })
})

// Müşteri kendi şifresini belirler / değiştirir. Oturumla girildiyse mevcut şifre istenir;
// bağlantıyla girildiyse bağlantı zaten erişim sağladığı için istenmez.
portalRouter.post('/:token/password', (req, res) => {
  const c = customerOf(req)
  const next = checkPassword(req.body.next)
  if (req.portalVia === 'session') {
    const recordFail = limit(`ppw:${c.id}`, 5, 15 * 60e3, 'Çok fazla hatalı deneme. Lütfen 15 dakika sonra tekrar deneyin.')
    if (!verifyPassword(String(req.body.current || ''), c.portal_password_hash)) {
      recordFail()
      throw new HttpError(400, 'Mevcut şifre hatalı.')
    }
  }
  if (phoneKey(c.phone).length < 10) throw new HttpError(400, 'Kayıtlı telefon numaranız eksik. Lütfen servisinizle iletişime geçin.')
  tx(() => {
    run("UPDATE customers SET portal_password_hash = ?, portal_password_set_at = datetime('now') WHERE id = ?", hashPassword(next), c.id)
    // Diğer cihazlardaki oturumlar kapanır (şu anki oturum açık kalır)
    run('DELETE FROM portal_sessions WHERE customer_id = ? AND token_hash != ?', c.id, req.portalSession || '')
    audit({ req, shopId: c.shop_id, actor: { id: null, name: `${c.name} (müşteri portalı)`, role: null }, action: 'sifre', entity: 'customers', entityId: c.id, summary: c.portal_password_hash ? 'Müşteri portal şifresini değiştirdi' : 'Müşteri portal şifresi belirledi' })
  })
  res.json(portalView(get('SELECT * FROM customers WHERE id = ?', c.id), req.portalVia))
})

const localDate = () => {
  const d = new Date()
  const p = (x) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function portalView(c, via = 'link') {
  const vehicles = all('SELECT id, plate, brand, model, year, km FROM vehicles WHERE customer_id = ? AND shop_id = ? ORDER BY rowid', c.id, c.shop_id)
  const plate = Object.fromEntries(vehicles.map((v) => [v.id, v.plate]))
  const wos = all('SELECT * FROM work_orders WHERE customer_id = ? AND shop_id = ? ORDER BY no DESC', c.id, c.shop_id)
  const items = wos.length
    ? all(`SELECT work_order_id, type, name, qty, price FROM wo_items WHERE work_order_id IN (${wos.map(() => '?').join(',')}) ORDER BY rowid`, ...wos.map((w) => w.id))
    : []
  const statuses = statusMap(getConfigKey(c.shop_id, 'durumlar'))
  const workOrders = wos.map((w) => {
    const its = items.filter((i) => i.work_order_id === w.id).map(({ type, name, qty, price }) => ({ type, name, qty, price }))
    const t = woTotals({ items: its, discount: w.discount, kdvRate: w.kdv_rate })
    const s = statuses[w.status]
    const role = s?.role || 'aktif'
    return {
      id: w.id, no: w.no, vehicleId: w.vehicle_id, plate: plate[w.vehicle_id], createdAt: w.created_at, km: w.km,
      complaint: w.complaint, statusLabel: s?.label || w.status, paid: !!w.paid, approvedAt: w.approved_at,
      // Portal adımları: 0 kabul, 1 işlemde, 2 hazır, 3 teslim; iptal ayrı gösterilir
      phase: role === 'tamamlandi' ? 3 : role === 'hazir' ? 2 : w.status === 'bekliyor' ? 0 : 1,
      closed: role === 'tamamlandi' || role === 'iptal',
      cancelled: role === 'iptal',
      items: its, sub: t.sub, discount: t.discount, kdvRate: t.rate, kdv: t.kdv, total: t.total,
    }
  })
  const appointments = all(
    "SELECT date, time, vehicle_id, note FROM appointments WHERE customer_id = ? AND shop_id = ? AND date >= ? AND status != 'iptal' ORDER BY date, time LIMIT 10",
    c.id, c.shop_id, localDate(),
  ).map((a) => ({ date: a.date, time: a.time, plate: plate[a.vehicle_id], note: a.note }))
  // Teklifler: taslaklar gösterilmez; müşteriye gönderilmiş, onaylanmış veya reddedilmiş olanlar görünür
  const qs = all("SELECT * FROM quotes WHERE customer_id = ? AND shop_id = ? AND status IN ('gonderildi','onaylandi','reddedildi') ORDER BY no DESC", c.id, c.shop_id)
  const qItems = qs.length ? all(`SELECT quote_id, type, name, qty, price FROM quote_items WHERE quote_id IN (${qs.map(() => '?').join(',')}) ORDER BY rowid`, ...qs.map((q) => q.id)) : []
  const quotes = qs.map((q) => {
    const its = qItems.filter((i) => i.quote_id === q.id).map(({ type, name, qty, price }) => ({ type, name, qty, price }))
    const t = woTotals({ items: its, discount: q.discount, kdvRate: q.kdv_rate })
    const expired = q.status === 'gonderildi' && q.valid_until && q.valid_until < localDate()
    return {
      id: q.id, no: q.no, plate: plate[q.vehicle_id] || null, createdAt: q.created_at, validUntil: q.valid_until, note: q.note,
      status: expired ? 'suresi_doldu' : q.status, decidedAt: q.decided_at,
      items: its, sub: t.sub, discount: t.discount, kdvRate: t.rate, kdv: t.kdv, total: t.total,
    }
  })
  return {
    shop: publicShopInfo(c.shop_id), customer: { name: c.name }, vehicles, workOrders, appointments, quotes,
    // Telefonla giriş bilgisi: müşteri portalda şifre belirleyebilir / değiştirebilir
    account: { via, hasPassword: !!c.portal_password_hash, phone: maskPhone(c.phone), shopCode: shopCodeOf(c.shop_id) },
  }
}

// Müşteri gönderilen teklifi onaylar veya reddeder
portalRouter.post('/:token/quotes/:quoteId/decision', (req, res) => {
  const c = customerOf(req)
  const decision = req.body.decision
  if (!['onay', 'red'].includes(decision)) throw new HttpError(400, 'Geçersiz karar.')
  tx(() => {
    const q = get('SELECT * FROM quotes WHERE id = ? AND customer_id = ? AND shop_id = ?', req.params.quoteId, c.id, c.shop_id)
    if (!q) throw new HttpError(404, 'Teklif bulunamadı.')
    if (q.status !== 'gonderildi') throw new HttpError(409, 'Bu teklif için karar zaten verilmiş.')
    if (q.valid_until && q.valid_until < localDate()) throw new HttpError(409, 'Teklifin geçerlilik süresi dolmuş. Lütfen servisinizle görüşün.')
    const items = all('SELECT qty, price FROM quote_items WHERE quote_id = ?', q.id)
    const { total } = woTotals({ items, discount: q.discount, kdvRate: q.kdv_rate })
    run('UPDATE quotes SET status = ?, decided_at = ? WHERE id = ?', decision === 'onay' ? 'onaylandi' : 'reddedildi', new Date().toISOString(), q.id)
    audit({
      req, shopId: c.shop_id, actor: { id: null, name: `${c.name} (müşteri portalı)`, role: null },
      action: 'guncelle', entity: 'customers', entityId: c.id,
      summary: `Müşteri teklifi ${decision === 'onay' ? 'onayladı' : 'reddetti'}: #${q.no} · ${fmtTL(total)}`,
    })
  })
  res.json(portalView(c, req.portalVia))
})

portalRouter.get('/:token', (req, res) => {
  res.json(portalView(customerOf(req), req.portalVia))
})

// Müşteri iş emrindeki tutarı ve işlemleri onaylar
portalRouter.post('/:token/work-orders/:woId/approve', (req, res) => {
  const c = customerOf(req)
  tx(() => {
    const wo = get('SELECT * FROM work_orders WHERE id = ? AND customer_id = ? AND shop_id = ?', req.params.woId, c.id, c.shop_id)
    if (!wo) throw new HttpError(404, 'İş emri bulunamadı.')
    if (wo.approved_at) throw new HttpError(409, 'Bu iş emri zaten onaylanmış.')
    const statuses = statusMap(getConfigKey(c.shop_id, 'durumlar'))
    if (wo.paid || isClosed(statuses, wo.status)) throw new HttpError(409, 'Tamamlanmış iş emri onaylanamaz.')
    const items = all('SELECT qty, price FROM wo_items WHERE work_order_id = ?', wo.id)
    if (!items.length) throw new HttpError(409, 'Henüz onaylanacak bir işlem eklenmedi.')
    const { total } = woTotals({ items, discount: wo.discount, kdvRate: wo.kdv_rate })
    run('UPDATE work_orders SET approved_at = ? WHERE id = ?', new Date().toISOString(), wo.id)
    audit({
      req, shopId: c.shop_id, actor: { id: null, name: `${c.name} (müşteri portalı)`, role: null },
      action: 'guncelle', entity: 'work_orders', entityId: wo.id,
      summary: `Müşteri iş emrini onayladı: #${wo.no} · ${fmtTL(total)} (KDV dahil)`,
    })
  })
  res.json(portalView(c, req.portalVia))
})
