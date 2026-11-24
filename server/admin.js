// Platform yönetimi (OtoTakip'i işleten kişi için): tüm servisler, abonelikler, askıya alma.
// Servis kullanıcılarından ayrıdır: ayrı tablo (platform_admins), ayrı çerez, yalnızca /api/admin yolunda geçerli.
import { randomBytes } from 'node:crypto'
import express, { Router } from 'express'
import { all, get, run, tx } from './db.js'
import { HttpError } from './errors.js'
import { checkPassword, hashPassword, limit, parseCookies, sha256, verifyPassword } from './auth.js'
import { audit } from './audit.js'
import { newRecoveryCodes, newSecret, normRecovery, otpauthUrl, verifyTotp } from './totp.js'
import { PERIODS, PLAN_LABEL, billingState, cleanPricing, periodOffer } from '../src/plans.js'
import { fmtTL } from '../src/utils.js'
import { getPricing, monthlyValue, savePricing } from './pricing.js'
import { sendPasswordChangedMail } from './accountMail.js'
import { MAX_ASSET, addAsset, getLegal, getSite, pruneAssets, saveLegalDoc, saveSite } from './site.js'
import { sniffImage } from './shop.js'
import { cleanSite } from '../src/siteContent.js'
import { backupPath, backupStatus, createBackup } from './backup.js'
import { featuresOf, hasFeature, setFeature } from './shopFeatures.js'
import { SHOP_FEATURES } from '../src/features.js'
import { LEGAL_DOCS } from '../src/legalDefaults.js'

const SITE_SECTIONS = {
  brand: 'marka/logo', seo: 'arama motoru', company: 'şirket ve iletişim', social: 'sosyal medya', hero: 'giriş bölümü', stats: 'rakamlar',
  problems: 'sorunlar', features: 'özellikler', steps: 'nasıl çalışır', pricing: 'fiyat bölümü', faq: 'SSS', cta: 'kapanış', footer: 'alt bilgi',
}

const COOKIE = 'ototakip_admin'
const SESSION_HOURS = 12
const isProd = process.env.NODE_ENV === 'production'
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export const adminRouter = Router()

const publicAdmin = (a) => ({
  name: a.name, email: a.email, twoFactor: !!a.totp_enabled,
  recoveryLeft: a.totp_enabled ? JSON.parse(a.recovery_codes || '[]').length : null,
})

// ---------- Oturum ----------
const tickets = new Map() // sha256(bilet) -> { adminId, passwordHash, exp, tries }

function startSession(res, a) {
  run('DELETE FROM admin_sessions WHERE expires_at < ?', Date.now())
  const token = randomBytes(32).toString('base64url')
  run('INSERT INTO admin_sessions (token_hash, admin_id, expires_at) VALUES (?, ?, ?)', sha256(token), a.id, Date.now() + SESSION_HOURS * 3600e3)
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'strict', secure: isProd, maxAge: SESSION_HOURS * 3600e3, path: '/api/admin' })
}

const codeLimit = (a) => limit(`admin2fa:${a.id}`, 10, 15 * 60e3, 'Çok fazla hatalı kod denemesi. Lütfen 15 dakika sonra tekrar deneyin.')

// Uygulama kodunu veya tek kullanımlık kurtarma kodunu doğrular
function checkSecondFactor(a, code) {
  const step = verifyTotp(a.totp_secret, code, a.totp_last_step)
  if (step != null) {
    run('UPDATE platform_admins SET totp_last_step = ? WHERE id = ?', step, a.id)
    return 'totp'
  }
  const n = normRecovery(code)
  const hashes = JSON.parse(a.recovery_codes || '[]')
  const i = n.length === 8 ? hashes.indexOf(sha256(n)) : -1
  if (i < 0) return null
  hashes.splice(i, 1)
  run('UPDATE platform_admins SET recovery_codes = ? WHERE id = ?', JSON.stringify(hashes), a.id)
  return 'recovery'
}

adminRouter.post('/login', (req, res) => {
  const recordFail = limit(`admin:${req.ip}`, 5, 15 * 60e3, 'Çok fazla hatalı deneme. Lütfen 15 dakika sonra tekrar deneyin.')
  const email = String(req.body.email || '').trim().toLowerCase()
  const a = get('SELECT * FROM platform_admins WHERE email = ?', email)
  if (!a || !verifyPassword(String(req.body.password || ''), a.password_hash)) {
    recordFail()
    log(req, null, null, 'giris_basarisiz', `Hatalı yönetici girişi denemesi: ${email || '(boş)'}`)
    throw new HttpError(401, 'E-posta veya şifre hatalı.')
  }
  // İki adımlı doğrulama açıksa oturum açılmaz; 5 dakika geçerli bir bilet verilir
  if (a.totp_enabled) {
    for (const [k, t] of tickets) if (t.exp < Date.now()) tickets.delete(k)
    const ticket = randomBytes(24).toString('base64url')
    tickets.set(sha256(ticket), { adminId: a.id, passwordHash: a.password_hash, exp: Date.now() + 5 * 60e3, tries: 0 })
    return res.json({ need2fa: true, ticket })
  }
  startSession(res, a)
  log(req, a, null, 'giris', 'Yönetim paneline giriş yaptı')
  res.json({ admin: publicAdmin(a) })
})

adminRouter.post('/login/2fa', (req, res) => {
  const key = sha256(String(req.body.ticket || ''))
  const t = tickets.get(key)
  const a = t && t.exp > Date.now() && get('SELECT * FROM platform_admins WHERE id = ?', t.adminId)
  if (!a || !a.totp_enabled || a.password_hash !== t.passwordHash) {
    tickets.delete(key)
    throw new HttpError(401, 'Oturum süresi doldu. Lütfen e-posta ve şifrenizle tekrar giriş yapın.')
  }
  const recordFail = codeLimit(a)
  const how = checkSecondFactor(a, req.body.code)
  if (!how) {
    recordFail()
    if (++t.tries >= 5) tickets.delete(key)
    log(req, a, null, 'giris_basarisiz', 'Hatalı iki adımlı doğrulama kodu')
    throw new HttpError(401, t.tries >= 5 ? 'Çok fazla hatalı kod. Lütfen tekrar giriş yapın.' : 'Kod hatalı veya süresi geçmiş.')
  }
  tickets.delete(key)
  startSession(res, a)
  const admin = publicAdmin(get('SELECT * FROM platform_admins WHERE id = ?', a.id))
  log(req, a, null, 'giris', how === 'recovery' ? `Yönetim paneline kurtarma koduyla giriş yaptı (${admin.recoveryLeft} kod kaldı)` : 'Yönetim paneline giriş yaptı (iki adımlı doğrulama)')
  res.json({ admin, usedRecovery: how === 'recovery' })
})

function requireAdmin(req, res, next) {
  const token = parseCookies(req.headers.cookie)[COOKIE]
  const s = token && get('SELECT a.* FROM admin_sessions s JOIN platform_admins a ON a.id = s.admin_id WHERE s.token_hash = ? AND s.expires_at > ?', sha256(token), Date.now())
  if (!s) return res.status(401).json({ error: 'Yönetici oturumu bulunamadı.' })
  req.admin = s
  next()
}

adminRouter.post('/logout', (req, res) => {
  const token = parseCookies(req.headers.cookie)[COOKIE]
  if (token) run('DELETE FROM admin_sessions WHERE token_hash = ?', sha256(token))
  res.clearCookie(COOKIE, { path: '/api/admin' })
  res.json({ ok: true })
})

adminRouter.use(requireAdmin)

adminRouter.get('/me', (req, res) => res.json({ admin: publicAdmin(req.admin) }))

// Kendi şifresini değiştirme: diğer yönetici oturumları kapatılır
adminRouter.post('/password', (req, res) => {
  const recordFail = limit(`adminpw:${req.admin.id}`, 5, 15 * 60e3, 'Çok fazla hatalı deneme. Lütfen 15 dakika sonra tekrar deneyin.')
  if (!verifyPassword(String(req.body.current || ''), req.admin.password_hash)) {
    recordFail()
    throw new HttpError(400, 'Mevcut şifre hatalı.')
  }
  const next = checkPassword(req.body.next)
  if (next.length < 12) throw new HttpError(400, 'Yönetici şifresi en az 12 karakter olmalıdır.')
  const token = parseCookies(req.headers.cookie)[COOKIE]
  tx(() => {
    run('UPDATE platform_admins SET password_hash = ? WHERE id = ?', hashPassword(next), req.admin.id)
    run('DELETE FROM admin_sessions WHERE admin_id = ? AND token_hash != ?', req.admin.id, sha256(token))
    log(req, req.admin, null, 'sifre', 'Kendi şifresini değiştirdi (diğer oturumları kapatıldı)')
  })
  res.json({ ok: true })
})

// Yeniden doğrulama: geri alınamaz işlemlerde yöneticinin kendi şifresi istenir
function confirmAdmin(req) {
  const recordFail = limit(`adminpw:${req.admin.id}`, 5, 15 * 60e3, 'Çok fazla hatalı deneme. Lütfen 15 dakika sonra tekrar deneyin.')
  if (!verifyPassword(String(req.body.adminPassword || ''), req.admin.password_hash)) {
    recordFail()
    throw new HttpError(400, 'Yönetici şifreniz hatalı.')
  }
}

// ---------- İki adımlı doğrulama ----------
// Anahtar, uygulamadaki ilk kod doğrulanana kadar etkin değildir
adminRouter.post('/2fa/setup', (req, res) => {
  if (req.admin.totp_enabled) throw new HttpError(400, 'İki adımlı doğrulama zaten açık.')
  confirmAdmin(req)
  const secret = newSecret()
  run('UPDATE platform_admins SET totp_secret = ?, totp_last_step = NULL WHERE id = ?', secret, req.admin.id)
  res.json({ secret, otpauth: otpauthUrl({ secret, account: req.admin.email, issuer: 'OtoTakip Yönetim' }) })
})

adminRouter.post('/2fa/enable', (req, res) => {
  const a = req.admin
  if (a.totp_enabled) throw new HttpError(400, 'İki adımlı doğrulama zaten açık.')
  if (!a.totp_secret) throw new HttpError(400, 'Önce kurulumu başlatın.')
  const recordFail = codeLimit(a)
  const step = verifyTotp(a.totp_secret, req.body.code)
  if (step == null) {
    recordFail()
    throw new HttpError(400, 'Kod hatalı. Uygulamadaki güncel 6 haneli kodu girin.')
  }
  const codes = newRecoveryCodes()
  const token = parseCookies(req.headers.cookie)[COOKIE]
  tx(() => {
    run('UPDATE platform_admins SET totp_enabled = 1, totp_last_step = ?, recovery_codes = ? WHERE id = ?', step, JSON.stringify(codes.map((c) => sha256(normRecovery(c)))), a.id)
    run('DELETE FROM admin_sessions WHERE admin_id = ? AND token_hash != ?', a.id, sha256(token))
    log(req, a, null, 'iki_adim', 'İki adımlı doğrulamayı açtı (diğer oturumları kapatıldı)')
  })
  res.json({ recoveryCodes: codes, admin: publicAdmin(get('SELECT * FROM platform_admins WHERE id = ?', a.id)) })
})

adminRouter.post('/2fa/disable', (req, res) => {
  const a = req.admin
  if (!a.totp_enabled) throw new HttpError(400, 'İki adımlı doğrulama zaten kapalı.')
  confirmAdmin(req)
  const recordFail = codeLimit(a)
  if (!checkSecondFactor(a, req.body.code)) {
    recordFail()
    throw new HttpError(400, 'Doğrulama kodu hatalı.')
  }
  tx(() => {
    run('UPDATE platform_admins SET totp_enabled = 0, totp_secret = NULL, recovery_codes = NULL, totp_last_step = NULL WHERE id = ?', a.id)
    log(req, a, null, 'iki_adim', 'İki adımlı doğrulamayı kapattı')
  })
  res.json({ admin: publicAdmin(get('SELECT * FROM platform_admins WHERE id = ?', a.id)) })
})

// ---------- Kayıt ----------
// Yönetici işlemi hem platform kaydına hem (servisle ilgiliyse) servisin kendi işlem geçmişine yazılır
function log(req, admin, shop, action, summary) {
  run(
    'INSERT INTO admin_log (at, admin_id, admin_name, shop_id, shop_name, action, summary, ip) VALUES (?,?,?,?,?,?,?,?)',
    new Date().toISOString(), admin?.id ?? null, admin?.name ?? null, shop?.id ?? null, shop?.shop_name ?? null, action, summary, req.ip ?? null,
  )
  if (shop && !shop.gone) audit({ req, actor: { id: null, name: 'OtoTakip Yönetimi', role: 'platform' }, shopId: shop.id, action: 'guncelle', entity: 'shop', entityId: shop.id, summary })
}

// ---------- Servisler ----------
const SHOPS_SQL = `
SELECT o.id, o.shop_name, o.name AS owner_name, o.email AS owner_email, o.email_verified_at AS owner_verified, o.created_at,
  b.plan, b.period, b.price, b.ends_at, b.suspended, b.suspend_reason, b.note,
  st.phone, st.city,
  (SELECT COUNT(*) FROM users WHERE shop_id = o.id AND active = 1) AS users,
  (SELECT COUNT(*) FROM customers WHERE shop_id = o.id) AS customers,
  (SELECT COUNT(*) FROM vehicles WHERE shop_id = o.id) AS vehicles,
  (SELECT COUNT(*) FROM work_orders WHERE shop_id = o.id) AS work_orders,
  (SELECT COUNT(*) FROM work_orders WHERE shop_id = o.id AND created_at >= date('now', '-30 days')) AS wo30,
  (SELECT MAX(at) FROM audit_log WHERE shop_id = o.id AND user_role IS NOT 'platform') AS last_activity
FROM users o
JOIN shop_billing b ON b.shop_id = o.id
LEFT JOIN shop_settings st ON st.shop_id = o.id
WHERE o.id = o.shop_id`

const shape = (r, pricing = getPricing()) => {
  const st = billingState(r)
  const period = PERIODS[r.period] ? r.period : null
  return {
    id: r.id, name: r.shop_name, ownerName: r.owner_name, ownerEmail: r.owner_email, ownerVerified: !!r.owner_verified, createdAt: r.created_at,
    phone: r.phone || '', city: r.city || '',
    plan: r.plan, period, price: r.price, listPrice: period ? pricing.periods[period].price : null,
    monthly: monthlyValue(pricing, r),
    status: st.status, endsAt: r.ends_at, daysLeft: st.daysLeft, reason: r.suspend_reason || '', note: r.note || '',
    users: r.users, customers: r.customers, vehicles: r.vehicles, workOrders: r.work_orders, wo30: r.wo30, lastActivity: r.last_activity,
  }
}

adminRouter.get('/overview', (req, res) => {
  const pricing = getPricing()
  const shops = all(`${SHOPS_SQL} ORDER BY o.created_at DESC`).map((r) => shape(r, pricing))
  const by = (s) => shops.filter((x) => x.status === s).length
  const monthAgo = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10)
  res.json({
    stats: {
      total: shops.length,
      aktif: by('aktif'), deneme: by('deneme'), bitti: by('bitti'), askida: by('askida'),
      // Aylık tekrarlayan gelir: aktif abonelerin dönem fiyatının aylığa düşen payı (KDV hariç)
      mrr: Math.round(shops.filter((s) => s.status === 'aktif').reduce((t, s) => t + s.monthly, 0)),
      byPeriod: Object.fromEntries(Object.keys(PERIODS).map((k) => [k, shops.filter((s) => s.status === 'aktif' && s.plan === 'tam' && (s.period || 'aylik') === k).length])),
      new30: shops.filter((s) => String(s.createdAt).slice(0, 10) >= monthAgo).length,
      trialEnding: shops.filter((s) => s.status === 'deneme' && s.daysLeft <= 3).length,
      active30: shops.filter((s) => s.lastActivity && s.lastActivity.slice(0, 10) >= monthAgo).length,
    },
    shops,
  })
})

const loadShop = (id) => {
  const r = get(`${SHOPS_SQL} AND o.id = ?`, String(id))
  if (!r) throw new HttpError(404, 'Servis bulunamadı.')
  return r
}

adminRouter.get('/shops/:id', (req, res) => {
  const r = loadShop(req.params.id)
  // Gizlilik: servisin müşteri/iş kayıtları gösterilmez; yalnızca hesaplar, sayılar ve oturum hareketleri
  const users = all('SELECT id, name, email, role, active, totp_enabled, email_verified_at, created_at FROM users WHERE shop_id = ? ORDER BY id = shop_id DESC, name', r.id)
    .map((u) => ({ id: u.id, name: u.name, email: u.email, emailVerified: !!u.email_verified_at, role: u.role, active: !!u.active, twoFactor: !!u.totp_enabled, owner: u.id === r.id, createdAt: u.created_at }))
  const logins = all("SELECT at, user_name, action, summary, ip FROM audit_log WHERE shop_id = ? AND entity = 'auth' AND action IN ('giris','giris_basarisiz') ORDER BY id DESC LIMIT 15", r.id)
  const history = all('SELECT at, admin_name, action, summary FROM admin_log WHERE shop_id = ? ORDER BY id DESC LIMIT 30', r.id)
  res.json({ shop: shape(r), users, logins, history, features: featuresOf(r.id) })
})

// Servise özel özelliği aç / kapat
adminRouter.put('/shops/:id/features/:key', (req, res) => {
  const r = loadShop(req.params.id)
  const key = req.params.key
  if (!Object.hasOwn(SHOP_FEATURES, key)) throw new HttpError(404, 'Özellik bulunamadı.')
  if (typeof req.body.enabled !== 'boolean') throw new HttpError(400, 'Geçersiz değer.')
  if (hasFeature(r.id, key) !== req.body.enabled) {
    tx(() => {
      setFeature(r.id, key, req.body.enabled)
      log(req, req.admin, r, 'ozellik', `Özellik ${req.body.enabled ? 'açıldı' : 'kapatıldı'}: ${SHOP_FEATURES[key].label}`)
    })
  }
  res.json({ features: featuresOf(r.id) })
})

// Paket / dönem / anlaşılan fiyat / bitiş tarihi / not
adminRouter.patch('/shops/:id/billing', (req, res) => {
  const r = loadShop(req.params.id)
  const sets = {}
  const parts = []
  if (req.body.plan !== undefined) {
    if (!PLAN_LABEL[req.body.plan]) throw new HttpError(400, 'Geçersiz paket.')
    if (req.body.plan !== r.plan) { sets.plan = req.body.plan; parts.push(`paket ${PLAN_LABEL[r.plan] || r.plan} → ${PLAN_LABEL[req.body.plan]}`) }
  }
  const plan = sets.plan ?? r.plan
  if (plan === 'tam') {
    const period = req.body.period ?? r.period ?? 'aylik'
    if (!PERIODS[period]) throw new HttpError(400, 'Geçersiz dönem.')
    if (period !== r.period) { sets.period = period; parts.push(`dönem ${PERIODS[r.period]?.label || '—'} → ${PERIODS[period].label}`) }
    if (req.body.price !== undefined) {
      // Boş: güncel liste fiyatı uygulanır; dolu: bu servise özel anlaşılan fiyat
      const price = req.body.price === '' || req.body.price === null ? null : Math.round(Number(req.body.price))
      if (price !== null && (!Number.isFinite(price) || price < 0 || price > 1e7)) throw new HttpError(400, 'Geçersiz fiyat.')
      if (price !== (r.price ?? null)) { sets.price = price; parts.push(price === null ? 'özel fiyat kaldırıldı (liste fiyatı)' : `anlaşılan fiyat ${fmtTL(price)}`) }
    }
  } else if (r.period || r.price != null) {
    sets.period = null
    sets.price = null
  }
  if (req.body.endsAt !== undefined) {
    const d = String(req.body.endsAt)
    if (!DATE_RE.test(d) || Number.isNaN(Date.parse(d))) throw new HttpError(400, 'Geçersiz bitiş tarihi.')
    if (d !== r.ends_at) { sets.ends_at = d; sets.trial_reminded_at = null; parts.push(`bitiş ${r.ends_at} → ${d}`) }
  }
  if (req.body.note !== undefined) {
    const n = String(req.body.note).trim().slice(0, 1000)
    if (n !== (r.note || '')) sets.note = n || null
  }
  if (!Object.keys(sets).length) return res.json({ shop: shape(r) })
  tx(() => {
    run(`UPDATE shop_billing SET ${Object.keys(sets).map((k) => `${k} = ?`).join(', ')}, updated_at = datetime('now') WHERE shop_id = ?`, ...Object.values(sets), r.id)
    if (parts.length) log(req, req.admin, r, 'abonelik', `Abonelik güncellendi: ${parts.join(', ')}`)
    else log(req, req.admin, null, 'not', `${r.shop_name}: yönetici notu güncellendi`)
  })
  res.json({ shop: shape(loadShop(r.id)) })
})

// Süre uzatma: bitmemişse bitiş tarihinden, bitmişse bugünden itibaren.
// { days } gün ekler; { months } takvim ayı ekler (ör. yıllık dönem için 12)
adminRouter.post('/shops/:id/extend', (req, res) => {
  const r = loadShop(req.params.id)
  const days = req.body.days != null ? Number(req.body.days) : null
  const months = req.body.months != null ? Number(req.body.months) : null
  if (days != null && (!Number.isInteger(days) || days < 1 || days > 3660)) throw new HttpError(400, 'Gün sayısı 1–3660 arasında olmalı.')
  if (months != null && (!Number.isInteger(months) || months < 1 || months > 120)) throw new HttpError(400, 'Ay sayısı 1–120 arasında olmalı.')
  if ((days == null) === (months == null)) throw new HttpError(400, 'Gün ya da ay sayısı verin.')
  const today = new Date().toISOString().slice(0, 10)
  const base = new Date((r.ends_at >= today ? r.ends_at : today) + 'T00:00:00Z')
  if (days) base.setUTCDate(base.getUTCDate() + days)
  else base.setUTCMonth(base.getUTCMonth() + months)
  const ends = base.toISOString().slice(0, 10)
  const what = days ? `${days} gün` : months % 12 === 0 ? `${months / 12} yıl` : `${months} ay`
  tx(() => {
    // Süre uzayınca deneme hatırlatması yeni bitiş için yeniden gönderilebilir
    run("UPDATE shop_billing SET ends_at = ?, trial_reminded_at = NULL, updated_at = datetime('now') WHERE shop_id = ?", ends, r.id)
    log(req, req.admin, r, 'uzat', `Abonelik ${what} uzatıldı (yeni bitiş: ${ends})`)
  })
  res.json({ shop: shape(loadShop(r.id)) })
})

adminRouter.post('/shops/:id/suspend', (req, res) => {
  const r = loadShop(req.params.id)
  const reason = String(req.body.reason || '').trim().slice(0, 300)
  if (!reason) throw new HttpError(400, 'Askıya alma nedenini yazın (servis bu mesajı görür).')
  tx(() => {
    run("UPDATE shop_billing SET suspended = 1, suspend_reason = ?, updated_at = datetime('now') WHERE shop_id = ?", reason, r.id)
    log(req, req.admin, r, 'askiya_al', `Servis askıya alındı: ${reason}`)
  })
  res.json({ shop: shape(loadShop(r.id)) })
})

adminRouter.post('/shops/:id/resume', (req, res) => {
  const r = loadShop(req.params.id)
  tx(() => {
    run("UPDATE shop_billing SET suspended = 0, suspend_reason = NULL, updated_at = datetime('now') WHERE shop_id = ?", r.id)
    log(req, req.admin, r, 'ac', 'Servisin askısı kaldırıldı')
  })
  res.json({ shop: shape(loadShop(r.id)) })
})

// Kullanıcının şifresini sıfırlama (ör. servis sahibi şifresini unuttu).
// Şifre verilmezse rastgele üretilir; yanıt şifreyi bir kez döndürür. Kullanıcının açık oturumları kapanır.
adminRouter.post('/shops/:id/users/:userId/password', (req, res) => {
  const r = loadShop(req.params.id)
  const u = get('SELECT id, name, email FROM users WHERE id = ? AND shop_id = ?', String(req.params.userId), r.id)
  if (!u) throw new HttpError(404, 'Kullanıcı bulunamadı.')
  const typed = String(req.body.password || '')
  const password = typed ? checkPassword(typed) : randomBytes(9).toString('base64url')
  tx(() => {
    run('UPDATE users SET password_hash = ? WHERE id = ?', hashPassword(password), u.id)
    run('DELETE FROM sessions WHERE user_id = ?', u.id)
    log(req, req.admin, r, 'sifre_sifirla', `${u.name} (${u.email}) kullanıcısının şifresi sıfırlandı; açık oturumları kapatıldı`)
  })
  sendPasswordChangedMail(u, true) // kullanıcı bilgilendirilir (şifre e-postayla gönderilmez)
  res.json({ password, generated: !typed })
})

// Servis hesabını kalıcı olarak silme: servisin tüm kullanıcıları ve kayıtları silinir. Geri alınamaz.
// Onay için servis adının birebir yazılması ve yöneticinin kendi şifresi gerekir.
adminRouter.delete('/shops/:id', (req, res) => {
  const r = loadShop(req.params.id)
  if (String(req.body.confirmName || '').trim() !== r.shop_name) throw new HttpError(400, 'Onay için servis adını birebir yazın.')
  confirmAdmin(req)
  // shop_id sütunu olan tüm tablolar (ileride eklenecek tablolar da kendiliğinden kapsanır)
  const tables = all("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT IN ('users', 'admin_log', 'sqlite_sequence')")
    .map((t) => t.name)
    .filter((t) => all(`PRAGMA table_info(${t})`).some((c) => c.name === 'shop_id'))
  const counts = { users: get('SELECT COUNT(*) AS n FROM users WHERE shop_id = ?', r.id).n, customers: r.customers, workOrders: r.work_orders }
  tx(() => {
    run('PRAGMA defer_foreign_keys = ON') // kayıtlar arası bağlar silme bitince denetlenir
    for (const t of tables) run(`DELETE FROM ${t} WHERE shop_id = ?`, r.id)
    run('DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE shop_id = ?)', r.id)
    run('DELETE FROM users WHERE shop_id = ? AND id != ?', r.id, r.id)
    run('DELETE FROM users WHERE id = ?', r.id)
    // Servisin kendi geçmişi de silindiği için yalnızca platform kaydına yazılır
    log(req, req.admin, { id: r.id, shop_name: r.shop_name, gone: true }, 'servis_sil', `Servis kalıcı olarak silindi · sahibi ${r.owner_name} <${r.owner_email}> · ${counts.users} kullanıcı, ${counts.customers} müşteri, ${counts.workOrders} iş emri`)
  })
  res.json({ ok: true })
})

// Platform işlem kaydı
adminRouter.get('/log', (req, res) => {
  res.json({ log: all('SELECT id, at, admin_name, shop_id, shop_name, action, summary, ip FROM admin_log ORDER BY id DESC LIMIT 200') })
})

// ---------- Yedekler ----------
adminRouter.get('/backups', (req, res) => res.json(backupStatus()))

adminRouter.post('/backups', (req, res) => {
  let name
  try {
    name = createBackup('elle')
  } catch (e) {
    console.error('[yedek] alınamadı:', e.message)
    throw new HttpError(500, `Yedek alınamadı: ${e.message}`)
  }
  log(req, req.admin, null, 'yedek', `Elle yedek aldı: ${name}`)
  res.json(backupStatus())
})

// Dosya bütün servislerin verisini içerdiği için yönetici şifresi yeniden istenir
adminRouter.post('/backups/:name/download', (req, res) => {
  confirmAdmin(req)
  const path = backupPath(req.params.name)
  if (!path) throw new HttpError(404, 'Yedek bulunamadı.')
  log(req, req.admin, null, 'yedek_indir', `Yedek indirdi: ${req.params.name}`)
  res.set('Cache-Control', 'no-store')
  res.download(path, req.params.name)
})

// ---------- Tanıtım sayfası içeriği ----------
adminRouter.get('/site', (req, res) => res.json({ content: getSite() }))

adminRouter.put('/site', (req, res) => {
  const next = cleanSite(req.body.content)
  const prev = getSite()
  const changed = Object.keys(next).filter((k) => JSON.stringify(prev[k]) !== JSON.stringify(next[k]))
  for (const id of [next.brand.logo, next.hero.image]) {
    if (id && !get('SELECT 1 FROM site_assets WHERE id = ?', id)) throw new HttpError(400, 'Görsel bulunamadı; yeniden yükleyin.')
  }
  tx(() => {
    saveSite(next)
    pruneAssets(next)
    log(req, req.admin, null, 'site', changed.length ? `Tanıtım sayfası güncellendi: ${changed.map((k) => SITE_SECTIONS[k] || k).join(', ')}` : 'Tanıtım sayfası kaydedildi (değişiklik yok)')
  })
  res.json({ content: next })
})

// Görsel yükleme (logo, ana görsel). Tür ilk baytlardan belirlenir; SVG kabul edilmez.
adminRouter.post('/site/assets', express.raw({ type: () => true, limit: MAX_ASSET }), (req, res) => {
  const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0)
  if (!buf.length) throw new HttpError(400, 'Dosya boş.')
  const mime = sniffImage(buf)
  if (!mime) throw new HttpError(415, 'Görsel PNG, JPEG veya WebP olmalıdır.')
  res.status(201).json({ id: addAsset(mime, buf) })
})

// ---------- Yasal metinler ----------
adminRouter.get('/legal', (req, res) => res.json({ docs: Object.values(getLegal()) }))

adminRouter.put('/legal/:slug', (req, res) => {
  if (!LEGAL_DOCS[req.params.slug]) throw new HttpError(404, 'Metin bulunamadı.')
  const body = String(req.body.body ?? '').replace(/\r\n/g, '\n').trim()
  if (body.length < 50) throw new HttpError(400, 'Metin çok kısa.')
  if (body.length > 60000) throw new HttpError(400, 'Metin çok uzun (en fazla 60.000 karakter).')
  const { changed, doc } = saveLegalDoc(req.params.slug, body)
  if (changed) log(req, req.admin, null, 'yasal', `${doc.title} güncellendi (sürüm ${doc.version})`)
  res.json({ doc })
})

// Fiyat listesi (tanıtım sayfası ve yeni kayıtların deneme süresi buradan okunur)
adminRouter.get('/pricing', (req, res) => res.json({ pricing: getPricing() }))

adminRouter.put('/pricing', (req, res) => {
  let next
  try {
    next = cleanPricing(req.body.pricing)
  } catch (e) {
    throw new HttpError(400, e.message)
  }
  const prev = getPricing()
  const changes = []
  if (prev.trialDays !== next.trialDays) changes.push(`deneme ${prev.trialDays} → ${next.trialDays} gün`)
  for (const k of Object.keys(PERIODS)) {
    const a = prev.periods[k], b = next.periods[k], l = PERIODS[k].label
    if (a.price !== b.price) changes.push(`${l} ${fmtTL(a.price)} → ${fmtTL(b.price)}`)
    if ((a.campaignPrice ?? null) !== b.campaignPrice) changes.push(`${l} kampanya ${b.campaignPrice == null ? 'kaldırıldı' : fmtTL(b.campaignPrice)}`)
    if ((a.enabled !== false) !== b.enabled) changes.push(`${l} ${b.enabled ? 'satışa açıldı' : 'satıştan kaldırıldı'}`)
  }
  if (prev.campaign.label !== next.campaign.label || prev.campaign.endsAt !== next.campaign.endsAt) changes.push(next.campaign.label ? `kampanya: "${next.campaign.label}"${next.campaign.endsAt ? ` (${next.campaign.endsAt}'e kadar)` : ''}` : 'kampanya kapatıldı')
  if (prev.support.phone !== next.support.phone || prev.support.email !== next.support.email) changes.push('destek iletişim bilgisi')
  tx(() => {
    savePricing(next)
    log(req, req.admin, null, 'fiyat', changes.length ? `Fiyatlandırma güncellendi: ${changes.join(', ')}` : 'Fiyatlandırma kaydedildi (değişiklik yok)')
  })
  res.json({ pricing: next, offers: Object.keys(PERIODS).map((k) => periodOffer(next, k)) })
})
