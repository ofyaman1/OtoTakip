import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { Router } from 'express'
import { get, newId, run, tx } from './db.js'
import { seedShop } from './seedShop.js'
import { HttpError } from './errors.js'
import { can, ROLES } from '../src/roles.js'
import { audit } from './audit.js'
import { newRecoveryCodes, newSecret, normRecovery, otpauthUrl, verifyTotp } from './totp.js'
import { billingState } from '../src/plans.js'
import { featuresOf } from './shopFeatures.js'
import { trialEnd } from './pricing.js'
import { acceptedVersions, supportContact } from './site.js'
import { findToken, sendPasswordChangedMail, sendResetMail, sendVerifyMail, useToken } from './accountMail.js'

const SESSION_DAYS = 30
const COOKIE = 'ototakip_sid'
const isProd = process.env.NODE_ENV === 'production'

export function hashPassword(pw) {
  const salt = randomBytes(16)
  const hash = scryptSync(pw, salt, 64)
  return `scrypt$${salt.toString('base64')}$${hash.toString('base64')}`
}

export function verifyPassword(pw, stored) {
  const [alg, saltB64, hashB64] = stored.split('$')
  if (alg !== 'scrypt') return false
  const expected = Buffer.from(hashB64, 'base64')
  const actual = scryptSync(pw, Buffer.from(saltB64, 'base64'), expected.length)
  return timingSafeEqual(expected, actual)
}

export const sha256 = (s) => createHash('sha256').update(s).digest('hex')

export function parseCookies(header = '') {
  return Object.fromEntries(
    header.split(';').map((p) => p.trim().split('=')).filter(([k]) => k).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]),
  )
}

function startSession(res, userId) {
  const token = randomBytes(32).toString('base64url')
  run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', sha256(token), userId, Date.now() + SESSION_DAYS * 864e5)
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: isProd, maxAge: SESSION_DAYS * 864e5, path: '/' })
}

// Kullanıcı + bağlı olduğu servisin adı ve aboneliği
const USER_SQL = `SELECT u.*, o.shop_name AS shop_title, b.plan AS b_plan, b.period AS b_period, b.ends_at AS b_ends_at, b.suspended AS b_suspended, b.suspend_reason AS b_reason
  FROM users u JOIN users o ON o.id = u.shop_id LEFT JOIN shop_billing b ON b.shop_id = u.shop_id`
const loadUser = (where, ...p) => get(`${USER_SQL} WHERE ${where}`, ...p)
const billingOf = (u) => billingState(u.b_plan ? { plan: u.b_plan, ends_at: u.b_ends_at, suspended: u.b_suspended } : null)

const publicUser = (u) => {
  const billing = billingOf(u)
  const support = supportContact()
  return {
    id: u.id, email: u.email, emailVerified: !!u.email_verified_at, name: u.name, shopName: u.shop_title, role: u.role,
    twoFactor: !!u.totp_enabled, recoveryLeft: u.totp_enabled ? JSON.parse(u.recovery_codes || '[]').length : null,
    features: featuresOf(u.shop_id),
    billing: { ...billing, period: u.b_period || null, reason: billing.status === 'askida' ? u.b_reason || '' : undefined, support },
  }
}

// Oturum kontrolü: geçerliyse req.user ve req.shop doldurulur.
// Abonelik: askıdaki servis yalnızca oturum işlemlerini yapabilir; süresi dolan servis salt okunurdur.
export function requireUser(req, res, next) {
  const token = parseCookies(req.headers.cookie)[COOKIE]
  if (token) {
    const s = get('SELECT user_id FROM sessions WHERE token_hash = ? AND expires_at > ?', sha256(token), Date.now())
    const u = s && loadUser('u.id = ? AND u.active = 1', s.user_id)
    if (u) {
      req.user = u
      req.shop = u.shop_id
      if (req.baseUrl !== '/api/auth') {
        const { status } = billingOf(u)
        if (status === 'askida') return res.status(403).json({ error: 'Servis hesabınız askıya alındı. Lütfen OtoTakip ile iletişime geçin.', code: 'suspended' })
        if (status === 'bitti' && req.method !== 'GET') return res.status(402).json({ error: 'Abonelik süreniz doldu; kayıtlarınız yalnızca görüntülenebilir. Devam etmek için aboneliğinizi yenileyin.', code: 'expired' })
      }
      return next()
    }
  }
  res.status(401).json({ error: 'Oturum bulunamadı. Lütfen giriş yapın.' })
}

// Yetki kontrolü: need('kasa.yaz') gibi
export const need = (perm) => (req, res, next) => {
  if (!can(req.user?.role, perm)) throw new HttpError(403, 'Bu işlem için yetkiniz yok.')
  next()
}

// Kaba kuvvet koruması: IP başına 15 dakikada 10 başarısız giriş; saatte 20 kayıt
const buckets = new Map()
export function limit(key, max, windowMs, msg) {
  const now = Date.now()
  const b = buckets.get(key)
  if (b && b.reset > now && b.count >= max) throw new HttpError(429, msg)
  return () => {
    const cur = buckets.get(key)
    if (!cur || cur.reset < now) buckets.set(key, { count: 1, reset: now + windowMs })
    else cur.count++
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const cleanEmail = (v) => {
  const email = String(v || '').trim().toLowerCase()
  if (!EMAIL_RE.test(email) || email.length > 120) throw new HttpError(400, 'Geçerli bir e-posta girin.')
  return email
}
export const checkPassword = (pw) => {
  if (typeof pw !== 'string' || pw.length < 8) throw new HttpError(400, 'Şifre en az 8 karakter olmalıdır.')
  if (pw.length > 200) throw new HttpError(400, 'Şifre çok uzun.')
  return pw
}
export const checkRole = (r) => {
  if (!ROLES[r]) throw new HttpError(400, 'Geçersiz rol.')
  return r
}
export const emailTaken = (email, exceptId = '') => !!get('SELECT 1 FROM users WHERE email = ? AND id != ?', email, exceptId)

export const authRouter = Router()

authRouter.post('/register', (req, res) => {
  limit(`reg:${req.ip}`, 20, 60 * 60e3, 'Çok fazla kayıt denemesi. Lütfen daha sonra tekrar deneyin.')()
  const email = cleanEmail(req.body.email)
  const name = String(req.body.name || '').trim().slice(0, 100)
  const shopName = String(req.body.shopName || '').trim().slice(0, 100)
  const password = checkPassword(req.body.password)
  if (!name || !shopName) throw new HttpError(400, 'Ad ve servis adı zorunludur.')
  if (req.body.acceptTerms !== true) throw new HttpError(400, 'Devam etmek için Kullanım Koşulları ve Mesafeli Satış Sözleşmesi\'ni onaylayın.')
  if (emailTaken(email)) throw new HttpError(409, 'Bu e-posta ile kayıtlı bir hesap var.')

  const id = newId()
  tx(() => {
    // Yeni servisin sahibi: yönetici, kendi servisi (shop_id = id)
    run(
      "INSERT INTO users (id, email, name, shop_name, password_hash, role, shop_id, terms_accepted_at, terms_version) VALUES (?, ?, ?, ?, ?, 'yonetici', ?, datetime('now'), ?)",
      id, email, name, shopName, hashPassword(password), id, acceptedVersions(),
    )
    run("INSERT INTO shop_billing (shop_id, plan, ends_at) VALUES (?, 'deneme', ?)", id, trialEnd())
    if (req.body.withDemo) seedShop(id)
    const actor = { id, name, role: 'yonetici', shop_id: id }
    audit({ req, actor, action: 'olustur', entity: 'shop', entityId: id, summary: `Servis hesabı oluşturuldu: ${shopName}${req.body.withDemo ? ' (örnek verilerle)' : ''} · Sözleşmeler onaylandı (${acceptedVersions()})` })
  })
  startSession(res, id)
  sendVerifyMail({ id, email, name }, { welcome: true, shopName })
  res.status(201).json({ user: publicUser(loadUser('u.id = ?', id)) })
})

// ---------- Şifremi unuttum / e-posta doğrulama ----------
// Yanıt, e-postanın kayıtlı olup olmadığını belli etmez
authRouter.post('/forgot', (req, res) => {
  limit(`forgot:${req.ip}`, 5, 15 * 60e3, 'Çok fazla istek. Lütfen 15 dakika sonra tekrar deneyin.')()
  const email = String(req.body.email || '').trim().toLowerCase()
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Geçerli bir e-posta girin.')
  const u = get('SELECT id, email, name, active, shop_id FROM users WHERE email = ?', email)
  if (u?.active) {
    try {
      limit(`forgot-mail:${u.id}`, 3, 60 * 60e3, '')() // aynı hesaba saatte en fazla 3 e-posta
      sendResetMail(u)
      audit({ req, actor: u, action: 'sifre', entity: 'auth', entityId: u.id, summary: 'Şifre sıfırlama bağlantısı istendi' })
    } catch { /* sınır aşıldı: sessizce geç */ }
  }
  res.json({ ok: true })
})

// Bağlantı geçerli mi? (sıfırlama sayfası açılırken kontrol edilir)
authRouter.get('/reset/check', (req, res) => {
  const t = findToken(String(req.query.t || ''), 'reset')
  if (!t) throw new HttpError(400, 'Bağlantı geçersiz ya da süresi dolmuş. Yeni bir bağlantı isteyin.')
  res.json({ ok: true, email: t.email })
})

authRouter.post('/reset', (req, res) => {
  limit(`reset:${req.ip}`, 10, 15 * 60e3, 'Çok fazla deneme. Lütfen 15 dakika sonra tekrar deneyin.')()
  const t = findToken(String(req.body.token || ''), 'reset')
  if (!t) throw new HttpError(400, 'Bağlantı geçersiz ya da süresi dolmuş. Yeni bir bağlantı isteyin.')
  const password = checkPassword(req.body.password)
  const u = loadUser('u.id = ?', t.user_id)
  tx(() => {
    useToken(t)
    // Bağlantıya ulaşabildiğine göre adres de doğrulanmış olur
    run("UPDATE users SET password_hash = ?, email_verified_at = COALESCE(email_verified_at, datetime('now')) WHERE id = ?", hashPassword(password), u.id)
    run('DELETE FROM sessions WHERE user_id = ?', u.id)
    audit({ req, actor: u, action: 'sifre', entity: 'auth', entityId: u.id, summary: 'Şifresini e-posta bağlantısıyla sıfırladı (tüm oturumları kapatıldı)' })
  })
  sendPasswordChangedMail(u)
  res.json({ ok: true, twoFactor: !!u.totp_enabled })
})

authRouter.post('/verify', (req, res) => {
  limit(`verify:${req.ip}`, 20, 15 * 60e3, 'Çok fazla deneme. Lütfen daha sonra tekrar deneyin.')()
  const t = findToken(String(req.body.token || ''), 'verify')
  if (!t) throw new HttpError(400, 'Doğrulama bağlantısı geçersiz ya da süresi dolmuş. Panelden yeni bağlantı isteyebilirsiniz.')
  const u = loadUser('u.id = ?', t.user_id)
  tx(() => {
    useToken(t)
    run("UPDATE users SET email_verified_at = datetime('now') WHERE id = ?", u.id)
    audit({ req, actor: u, action: 'guncelle', entity: 'auth', entityId: u.id, summary: `E-posta adresini doğruladı: ${u.email}` })
  })
  res.json({ ok: true, email: u.email })
})

authRouter.post('/verify/resend', requireUser, (req, res) => {
  if (req.user.email_verified_at) return res.json({ ok: true, already: true })
  limit(`verify-mail:${req.user.id}`, 3, 60 * 60e3, 'Son bir saatte çok fazla doğrulama e-postası istendi. Lütfen daha sonra tekrar deneyin.')()
  sendVerifyMail(req.user)
  res.json({ ok: true, email: req.user.email })
})

authRouter.post('/login', (req, res) => {
  const recordFail = limit(`login:${req.ip}`, 10, 15 * 60e3, 'Çok fazla hatalı deneme. Lütfen 15 dakika sonra tekrar deneyin.')
  const email = String(req.body.email || '').trim().toLowerCase()
  const password = String(req.body.password || '')
  const u = loadUser('u.email = ?', email)
  if (!u || !verifyPassword(password, u.password_hash)) {
    recordFail()
    // Kayıtlı bir hesaba yapılan başarısız denemeler o servisin geçmişine yazılır
    if (u) audit({ req, actor: u, action: 'giris_basarisiz', entity: 'auth', entityId: u.id, summary: `Hatalı şifreyle giriş denemesi: ${u.email}` })
    throw new HttpError(401, 'E-posta veya şifre hatalı.')
  }
  if (!u.active) {
    audit({ req, actor: u, action: 'giris_basarisiz', entity: 'auth', entityId: u.id, summary: `Pasif hesapla giriş denemesi: ${u.email}` })
    throw new HttpError(403, 'Hesabınız pasif durumda. Servis yöneticinizle görüşün.')
  }
  run('DELETE FROM sessions WHERE expires_at < ?', Date.now())
  // İki adımlı doğrulama açıksa oturum hemen açılmaz; 5 dakika geçerli bir bilet verilir
  if (u.totp_enabled) {
    const ticket = randomBytes(24).toString('base64url')
    tickets.set(sha256(ticket), { userId: u.id, exp: Date.now() + 5 * 60e3, tries: 0 })
    return res.json({ need2fa: true, ticket })
  }
  startSession(res, u.id)
  audit({ req, actor: u, action: 'giris', entity: 'auth', entityId: u.id, summary: 'Oturum açtı' })
  res.json({ user: publicUser(u) })
})

// ---------- İki adımlı doğrulama ----------
const tickets = new Map() // sha256(bilet) -> { userId, exp, tries }

// Kodu (uygulama kodu veya kurtarma kodu) doğrular; başarılıysa ilgili alanları günceller
function checkSecondFactor(u, code) {
  const step = verifyTotp(u.totp_secret, code, u.totp_last_step)
  if (step != null) {
    run('UPDATE users SET totp_last_step = ? WHERE id = ?', step, u.id)
    return 'totp'
  }
  const n = normRecovery(code)
  if (n.length === 8) {
    const hashes = JSON.parse(u.recovery_codes || '[]')
    const i = hashes.indexOf(sha256(n))
    if (i >= 0) {
      hashes.splice(i, 1) // her kurtarma kodu tek kullanımlık
      run('UPDATE users SET recovery_codes = ? WHERE id = ?', JSON.stringify(hashes), u.id)
      return 'recovery'
    }
  }
  return null
}

authRouter.post('/login/2fa', (req, res) => {
  const recordFail = limit(`2fa:${req.ip}`, 10, 15 * 60e3, 'Çok fazla hatalı kod denemesi. Lütfen 15 dakika sonra tekrar deneyin.')
  const key = sha256(String(req.body.ticket || ''))
  const t = tickets.get(key)
  if (!t || t.exp < Date.now()) {
    tickets.delete(key)
    throw new HttpError(401, 'Oturum süresi doldu. Lütfen e-posta ve şifrenizle tekrar giriş yapın.')
  }
  const u = loadUser('u.id = ? AND u.active = 1', t.userId)
  if (!u || !u.totp_enabled) { tickets.delete(key); throw new HttpError(401, 'Giriş yapılamadı.') }
  const how = checkSecondFactor(u, req.body.code)
  if (!how) {
    recordFail()
    if (++t.tries >= 5) tickets.delete(key) // aynı biletle en fazla 5 deneme
    audit({ req, actor: u, action: 'giris_basarisiz', entity: 'auth', entityId: u.id, summary: 'Hatalı iki adımlı doğrulama kodu' })
    throw new HttpError(401, t.tries >= 5 ? 'Çok fazla hatalı kod. Lütfen tekrar giriş yapın.' : 'Kod hatalı veya süresi geçmiş.')
  }
  tickets.delete(key)
  startSession(res, u.id)
  const left = how === 'recovery' ? JSON.parse(loadUser('u.id = ?', u.id).recovery_codes || '[]').length : null
  audit({ req, actor: u, action: 'giris', entity: 'auth', entityId: u.id, summary: how === 'recovery' ? `Oturum açtı (kurtarma koduyla, ${left} kod kaldı)` : 'Oturum açtı (iki adımlı doğrulama)' })
  res.json({ user: publicUser(u), recoveryLeft: left })
})

// Kurulum 1: gizli anahtar üretilir (henüz etkin değil)
authRouter.post('/2fa/setup', requireUser, (req, res) => {
  if (req.user.totp_enabled) throw new HttpError(400, 'İki adımlı doğrulama zaten açık.')
  const secret = newSecret()
  run('UPDATE users SET totp_secret = ?, totp_last_step = NULL WHERE id = ?', secret, req.user.id)
  res.json({ secret, otpauth: otpauthUrl({ secret, account: req.user.email, issuer: `OtoTakip (${req.user.shop_title})` }) })
})

// Kurulum 2: uygulamadaki kod doğrulanınca etkinleşir; kurtarma kodları bir kez gösterilir
authRouter.post('/2fa/enable', requireUser, (req, res) => {
  const u = req.user
  if (u.totp_enabled) throw new HttpError(400, 'İki adımlı doğrulama zaten açık.')
  if (!u.totp_secret) throw new HttpError(400, 'Önce kurulumu başlatın.')
  const step = verifyTotp(u.totp_secret, req.body.code)
  if (step == null) throw new HttpError(400, 'Kod hatalı. Uygulamadaki güncel 6 haneli kodu girin.')
  const codes = newRecoveryCodes()
  tx(() => {
    run('UPDATE users SET totp_enabled = 1, totp_last_step = ?, recovery_codes = ? WHERE id = ?', step, JSON.stringify(codes.map((c) => sha256(normRecovery(c)))), u.id)
    audit({ req, action: 'guncelle', entity: 'auth', entityId: u.id, summary: 'İki adımlı doğrulamayı açtı' })
  })
  res.json({ recoveryCodes: codes })
})

authRouter.post('/2fa/disable', requireUser, (req, res) => {
  const u = req.user
  if (!u.totp_enabled) throw new HttpError(400, 'İki adımlı doğrulama zaten kapalı.')
  if (!verifyPassword(String(req.body.password || ''), u.password_hash)) throw new HttpError(400, 'Şifre hatalı.')
  if (!checkSecondFactor(u, req.body.code)) throw new HttpError(400, 'Doğrulama kodu hatalı.')
  tx(() => {
    run('UPDATE users SET totp_enabled = 0, totp_secret = NULL, recovery_codes = NULL, totp_last_step = NULL WHERE id = ?', u.id)
    audit({ req, action: 'guncelle', entity: 'auth', entityId: u.id, summary: 'İki adımlı doğrulamayı kapattı' })
  })
  res.json({ ok: true })
})

authRouter.post('/logout', (req, res) => {
  const token = parseCookies(req.headers.cookie)[COOKIE]
  if (token) {
    const s = get('SELECT user_id FROM sessions WHERE token_hash = ?', sha256(token))
    const u = s && loadUser('u.id = ?', s.user_id)
    if (u) audit({ req, actor: u, action: 'cikis', entity: 'auth', entityId: u.id, summary: 'Oturumu kapattı' })
    run('DELETE FROM sessions WHERE token_hash = ?', sha256(token))
  }
  res.clearCookie(COOKIE, { path: '/' })
  res.json({ ok: true })
})

authRouter.get('/me', requireUser, (req, res) => res.json({ user: publicUser(req.user) }))

// Kendi şifresini değiştirme: diğer cihazlardaki oturumlar kapatılır
authRouter.post('/password', requireUser, (req, res) => {
  if (!verifyPassword(String(req.body.current || ''), req.user.password_hash)) throw new HttpError(400, 'Mevcut şifre hatalı.')
  const next = checkPassword(req.body.next)
  const token = parseCookies(req.headers.cookie)[COOKIE]
  tx(() => {
    run('UPDATE users SET password_hash = ? WHERE id = ?', hashPassword(next), req.user.id)
    run('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?', req.user.id, sha256(token))
    audit({ req, action: 'sifre', entity: 'auth', entityId: req.user.id, summary: 'Kendi şifresini değiştirdi (diğer oturumları kapatıldı)' })
  })
  sendPasswordChangedMail(req.user)
  res.json({ ok: true })
})
