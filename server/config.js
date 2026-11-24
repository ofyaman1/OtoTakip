import { Router } from 'express'
import { all, get, run, tx } from './db.js'
import { HttpError } from './errors.js'
import { need } from './auth.js'
import { audit } from './audit.js'
import { snapshot } from './api.js'
import { COLORS, CONFIG_KEYS, DEFAULTS, STATUS_ROLES, TUTANAK_FIELDS, withDefaults } from '../src/config.js'

// Servisin tüm ayarları (varsayılanlarla birleştirilmiş)
export function getConfig(shopId) {
  const rows = all('SELECT key, value FROM shop_config WHERE shop_id = ?', shopId)
  const saved = Object.fromEntries(rows.map((r) => [r.key, JSON.parse(r.value)]))
  return Object.fromEntries(CONFIG_KEYS.map((k) => [k, withDefaults(k, saved[k])]))
}

export const getConfigKey = (shopId, key) => {
  const r = get('SELECT value FROM shop_config WHERE shop_id = ? AND key = ?', shopId, key)
  return withDefaults(key, r ? JSON.parse(r.value) : null)
}

// ---------- Doğrulayıcılar ----------
const str = (v, max, label) => {
  const s = String(v ?? '').trim()
  if (s.length > max) throw new HttpError(400, `${label} en fazla ${max} karakter olabilir.`)
  return s
}
const num = (v, min, max, label, nullable = false) => {
  if (nullable && (v === null || v === '' || v === undefined)) return null
  const n = Number(v)
  if (!Number.isFinite(n) || n < min || n > max) throw new HttpError(400, `${label} ${min}–${max} arasında olmalıdır.`)
  return n
}
const bool = (v) => !!v
const shortId = () => Math.random().toString(36).slice(2, 8)

const VALIDATE = {
  muhasebe(v) {
    return {
      kdvRate: num(v.kdvRate, 0, 100, 'KDV oranı'),
      discountEnabled: bool(v.discountEnabled),
      partMargin: num(v.partMargin, 0, 1000, 'Kâr marjı', true),
    }
  },

  durumlar(list, shopId) {
    if (!Array.isArray(list) || !list.length || list.length > 15) throw new HttpError(400, 'Durum listesi 1–15 kayıt olmalıdır.')
    const builtins = Object.fromEntries(DEFAULTS.durumlar.map((d) => [d.key, d]))
    const seen = new Set()
    const out = list.map((s) => {
      const isBuiltin = !!builtins[s.key]
      const key = isBuiltin ? s.key : /^d_[a-z0-9]{4,10}$/.test(s.key || '') ? s.key : `d_${shortId()}`
      if (seen.has(key)) throw new HttpError(400, 'Aynı durum iki kez eklenemez.')
      seen.add(key)
      const label = str(s.label, 30, 'Durum adı')
      if (!label) throw new HttpError(400, 'Durum adı boş olamaz.')
      if (!COLORS[s.color]) throw new HttpError(400, 'Geçersiz renk.')
      // Yerleşik durumların rolü sabittir; eklenenler yalnızca "açık" veya "iptal" olabilir
      const role = isBuiltin ? builtins[key].role : s.role
      if (!isBuiltin && !['aktif', 'iptal'].includes(role)) throw new HttpError(400, 'Eklenen durumlar yalnızca "Açık" veya "İptal" rolünde olabilir.')
      return { key, label, color: s.color, role, builtin: isBuiltin, message: str(s.message, 1000, 'Mesaj') }
    })
    for (const k of Object.keys(builtins)) if (!seen.has(k)) throw new HttpError(400, 'Yerleşik durumlar silinemez.')
    if (new Set(out.map((s) => s.label.toLocaleLowerCase('tr'))).size !== out.length) throw new HttpError(400, 'Durum adları farklı olmalıdır.')
    // Kullanımdaki bir durum silinemez
    const removed = all('SELECT DISTINCT status FROM work_orders WHERE shop_id = ?', shopId).map((r) => r.status).filter((k) => !seen.has(k))
    if (removed.length) throw new HttpError(409, 'Kullanımdaki bir durum silinemez. Önce o durumdaki iş emirlerini başka duruma alın.')
    return out
  },

  sablonlar(v) {
    const out = {}
    for (const k of Object.keys(DEFAULTS.sablonlar)) out[k] = str(v[k] ?? DEFAULTS.sablonlar[k], 1000, 'Şablon')
    return out
  },

  tutanak(v) {
    const fields = {}
    for (const k of Object.keys(TUTANAK_FIELDS)) fields[k] = v.fields?.[k] !== undefined ? bool(v.fields[k]) : true
    const customFields = (Array.isArray(v.customFields) ? v.customFields : []).slice(0, 20).map((f) => ({
      id: /^[a-z0-9]{4,10}$/.test(f.id || '') ? f.id : shortId(),
      label: str(f.label, 60, 'Alan adı'),
    })).filter((f) => f.label)
    const blocks = (Array.isArray(v.blocks) ? v.blocks : []).slice(0, 10).map((b) => ({
      id: /^[a-z0-9]{4,10}$/.test(b.id || '') ? b.id : shortId(),
      title: str(b.title, 80, 'Başlık'),
      text: str(b.text, 2000, 'Metin'),
    })).filter((b) => b.title || b.text)
    return { fields, customFields, blocks }
  },

  ik(v) {
    const leaveRules = (Array.isArray(v.leaveRules) ? v.leaveRules : []).slice(0, 10).map((r) => ({
      minYears: num(r.minYears, 0, 60, 'Kıdem'),
      maxYears: num(r.maxYears, 0, 60, 'Kıdem', true),
      days: num(r.days, 0, 60, 'İzin günü'),
    }))
    const holidays = (Array.isArray(v.holidays) ? v.holidays : []).slice(0, 200).map((h) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(h.date || '')) throw new HttpError(400, 'Geçersiz tatil tarihi.')
      return { date: h.date, name: str(h.name, 60, 'Tatil adı') || 'Tatil' }
    })
    const uniq = [...new Map(holidays.map((h) => [h.date, h])).values()].sort((a, b) => a.date.localeCompare(b.date))
    return { leaveRules, absenceDeduction: bool(v.absenceDeduction), holidays: uniq }
  },
}

const TITLES = { muhasebe: 'Muhasebe ayarları', durumlar: 'İş emri durumları', sablonlar: 'Mesaj şablonları', tutanak: 'Tutanak alanları', ik: 'İK ayarları' }

export const configRouter = Router()

configRouter.put('/:key', need('yonetim'), (req, res) => {
  const key = req.params.key
  if (!VALIDATE[key]) throw new HttpError(404, 'Bilinmeyen ayar.')
  tx(() => {
    const value = VALIDATE[key](req.body ?? {}, req.shop)
    const before = get('SELECT value FROM shop_config WHERE shop_id = ? AND key = ?', req.shop, key)?.value
    const json = JSON.stringify(value)
    if (before === json) return
    run('INSERT INTO shop_config (shop_id, key, value) VALUES (?, ?, ?) ON CONFLICT(shop_id, key) DO UPDATE SET value = excluded.value', req.shop, key, json)
    audit({ req, action: 'guncelle', entity: 'shop', entityId: req.shop, summary: `${TITLES[key]} güncellendi` })
  })
  res.json({ data: snapshot(req.shop, req.user.role) })
})

export { STATUS_ROLES }
