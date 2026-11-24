import { Router } from 'express'
import { all, get, newId, run, tx } from './db.js'
import { HttpError } from './errors.js'
import { checkPassword, checkRole, cleanEmail, emailTaken, hashPassword, need } from './auth.js'
import { sendVerifyMail } from './accountMail.js'
import { snapshot } from './api.js'
import { audit, describe, diff } from './audit.js'
import { getConfigKey } from './config.js'
import { isClosed, statusMap } from '../src/config.js'

// Personel yönetimi: yalnızca yönetici rolü
export const staffRouter = Router()
staffRouter.use(need('yonetim'))

const list = (shop) =>
  all(`SELECT id, name, email, role, active, created_at AS createdAt, (id = shop_id) AS owner, phone, salary, hire_date AS hireDate, totp_enabled AS twoFactor
       FROM users WHERE shop_id = ? ORDER BY active DESC, name`, shop)
    .map((u) => ({ ...u, active: !!u.active, owner: !!u.owner, twoFactor: !!u.twoFactor }))

// İK alanları: telefon, aylık maaş, işe giriş tarihi
function hrFields(body) {
  const out = {}
  if (body.phone !== undefined) {
    const p = String(body.phone || '').trim()
    if (p.length > 30 || !/^[0-9+()\s-]*$/.test(p)) throw new HttpError(400, 'Geçersiz telefon.')
    out.phone = p || null
  }
  if (body.salary !== undefined) {
    const s = body.salary === '' || body.salary === null ? null : Number(body.salary)
    if (s !== null && (!Number.isFinite(s) || s < 0 || s > 10_000_000)) throw new HttpError(400, 'Geçersiz maaş.')
    out.salary = s
  }
  if (body.hireDate !== undefined) {
    const d = body.hireDate || null
    if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new HttpError(400, 'Geçersiz işe giriş tarihi.')
    out.hire_date = d
  }
  return out
}

// ---------- Puantaj ----------
export const ATTENDANCE = ['geldi', 'gelmedi', 'izin', 'rapor', 'yarim']
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

const respond = (req, res, status = 200) => res.status(status).json({ staff: list(req.shop), data: snapshot(req.shop, req.user.role) })

const cleanName = (v) => {
  const n = String(v || '').trim()
  if (!n || n.length > 100) throw new HttpError(400, 'Ad Soyad zorunludur (en fazla 100 karakter).')
  return n
}

staffRouter.get('/', (req, res) => res.json({ staff: list(req.shop) }))

staffRouter.get('/attendance', (req, res) => {
  const from = String(req.query.from || ''), to = String(req.query.to || '')
  if (!DATE_RE.test(from) || !DATE_RE.test(to)) throw new HttpError(400, 'Tarih aralığı gerekli.')
  res.json({ items: all('SELECT user_id AS userId, date, status FROM attendance WHERE shop_id = ? AND date BETWEEN ? AND ? ORDER BY date', req.shop, from, to) })
})

// Bir günün puantajını ayarlar; status boşsa kayıt silinir
staffRouter.put('/attendance', (req, res) => {
  const { userId, date } = req.body
  const status = req.body.status || null
  if (!DATE_RE.test(String(date || ''))) throw new HttpError(400, 'Geçersiz tarih.')
  if (status && !ATTENDANCE.includes(status)) throw new HttpError(400, 'Geçersiz puantaj durumu.')
  const u = get('SELECT id FROM users WHERE id = ? AND shop_id = ?', String(userId || ''), req.shop)
  if (!u) throw new HttpError(404, 'Personel bulunamadı.')
  if (status) run('INSERT INTO attendance (shop_id, user_id, date, status) VALUES (?,?,?,?) ON CONFLICT(user_id, date) DO UPDATE SET status = excluded.status', req.shop, u.id, date, status)
  else run('DELETE FROM attendance WHERE user_id = ? AND date = ?', u.id, date)
  res.json({ ok: true })
})

staffRouter.post('/', (req, res) => {
  const name = cleanName(req.body.name)
  const email = cleanEmail(req.body.email)
  const role = checkRole(req.body.role)
  const password = checkPassword(req.body.password)
  if (emailTaken(email)) throw new HttpError(409, 'Bu e-posta ile kayıtlı bir hesap var.')
  const hr = hrFields(req.body)
  const id = newId()
  tx(() => {
    run(
      'INSERT INTO users (id, email, name, shop_name, password_hash, role, shop_id, active, phone, salary, hire_date) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)',
      id, email, name, '', hashPassword(password), role, req.shop, hr.phone ?? null, hr.salary ?? null, hr.hire_date ?? null,
    )
    audit({ req, action: 'olustur', entity: 'users', entityId: id, summary: `Personel eklendi: ${describe('users', { name, role })} · ${email}` })
  })
  sendVerifyMail({ id, email, name })
  respond(req, res, 201)
})

staffRouter.patch('/:id', (req, res) => {
  let reverify = null // e-postası değişen kullanıcıya yeni adres için doğrulama gönderilir
  tx(() => {
    const u = get('SELECT * FROM users WHERE id = ? AND shop_id = ?', req.params.id, req.shop)
    if (!u) throw new HttpError(404, 'Personel bulunamadı.')
    const self = u.id === req.user.id
    const owner = u.id === u.shop_id
    const sets = {}

    if (req.body.name !== undefined) sets.name = cleanName(req.body.name)
    if (req.body.email !== undefined) {
      const email = cleanEmail(req.body.email)
      if (emailTaken(email, u.id)) throw new HttpError(409, 'Bu e-posta ile kayıtlı bir hesap var.')
      sets.email = email
      if (email !== u.email) {
        sets.email_verified_at = null
        reverify = { id: u.id, email, name: sets.name || u.name }
      }
    }
    if (req.body.role !== undefined) {
      const role = checkRole(req.body.role)
      if ((self || owner) && role !== u.role) throw new HttpError(400, self ? 'Kendi rolünüzü değiştiremezsiniz.' : 'Servis sahibinin rolü değiştirilemez.')
      sets.role = role
    }
    if (req.body.active !== undefined) {
      const active = req.body.active ? 1 : 0
      if ((self || owner) && !active) throw new HttpError(400, self ? 'Kendi hesabınızı pasifleştiremezsiniz.' : 'Servis sahibi pasifleştirilemez.')
      sets.active = active
    }
    if (req.body.password !== undefined) {
      if (owner && !self) throw new HttpError(400, 'Servis sahibinin şifresini yalnızca kendisi değiştirebilir.')
      sets.password_hash = hashPassword(checkPassword(req.body.password))
    }
    Object.assign(sets, hrFields(req.body))
    // Telefonunu kaybeden personelin iki adımlı doğrulamasını yönetici sıfırlayabilir
    let reset2fa = false
    if (req.body.reset2fa) {
      if (self) throw new HttpError(400, 'Kendi iki adımlı doğrulamanızı Ayarlar > Güvenlik’ten kapatın.')
      if (owner) throw new HttpError(400, 'Servis sahibinin iki adımlı doğrulaması başkası tarafından sıfırlanamaz.')
      if (u.totp_enabled) {
        Object.assign(sets, { totp_enabled: 0, totp_secret: null, recovery_codes: null })
        reset2fa = true
      }
    }
    const { password_hash, totp_enabled, totp_secret, recovery_codes, email_verified_at, ...visible } = sets
    void totp_enabled; void totp_secret; void recovery_codes; void email_verified_at
    const changes = diff('users', u, visible)
    if (password_hash) changes.push({ field: 'Şifre', from: '••••', to: 'yeniden belirlendi' })
    if (reset2fa) changes.push({ field: 'İki adımlı doğrulama', from: 'Açık', to: 'sıfırlandı' })
    if (!changes.length) return

    run(`UPDATE users SET ${Object.keys(sets).map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, ...Object.values(sets), u.id)

    const what = sets.active === 0 ? 'pasifleştirildi' : sets.active === 1 && !u.active ? 'yeniden aktif edildi' : password_hash && changes.length === 1 ? 'şifresi sıfırlandı' : 'güncellendi'
    audit({ req, action: 'guncelle', entity: 'users', entityId: u.id, summary: `Personel ${what}: ${describe('users', { ...u, ...visible })}`, changes })

    // Pasifleştirilen veya şifresi sıfırlanan personelin açık oturumları kapatılır
    if ((sets.active === 0 || sets.password_hash) && !self) run('DELETE FROM sessions WHERE user_id = ?', u.id)
    // Pasif personele atanmış ve henüz teslim edilmemiş işler boşa alınır
    if (sets.active === 0) {
      const statuses = statusMap(getConfigKey(req.shop, 'durumlar'))
      const closed = Object.keys(statuses).filter((k) => isClosed(statuses, k))
      run(`UPDATE work_orders SET assigned_to = NULL WHERE assigned_to = ? AND status NOT IN (${closed.map(() => '?').join(',')})`, u.id, ...closed)
    }
  })
  if (reverify) sendVerifyMail(reverify)
  respond(req, res)
})
