import { randomBytes } from 'node:crypto'
import { Router } from 'express'
import { all, get, newId, run, tx } from './db.js'
import { HttpError } from './errors.js'
import { clearShop, seedShop } from './seedShop.js'
import { hashPassword, need } from './auth.js'
import { can } from '../src/roles.js'
import { fmtTL, phoneKey } from '../src/utils.js'
import { shopCodeOf } from './portal.js'
import { ENTITIES, audit, describe, diff, fmtValue } from './audit.js'
import { shopInfo } from './shopInfo.js'
import { getConfig, getConfigKey } from './config.js'
import { commerceSnapshot } from './commerce.js'
import { PAY_METHODS, STOCK_UNITS, statusMap, woTotals } from '../src/config.js'
const plateKey = (p) => p.toUpperCase().replace(/\s/g, '')
const normalizePlate = (p) => p.toUpperCase().replace(/\s+/g, ' ').trim()
export const localDate = () => {
  const d = new Date()
  const p = (x) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

// ---------- Okuma: servisin tüm verisi, frontend'in beklediği biçimde ----------
// Kasa hareketleri yalnızca kasayı görme yetkisi olan rollere gönderilir.
export function snapshot(shopId, role) {
  const items = all('SELECT * FROM wo_items WHERE shop_id = ? ORDER BY rowid', shopId)
  const byWo = {}
  for (const i of items) (byWo[i.work_order_id] ||= []).push({ id: i.id, type: i.type, stockId: i.stock_id, serviceId: i.service_id, name: i.name, qty: i.qty, price: i.price })
  return {
    // Portal anahtarı yalnızca müşteri düzenleyebilen rollere gönderilir
    customers: all('SELECT id, name, phone, email, address, tax_no AS taxNo, note, portal_token, portal_password_set_at FROM customers WHERE shop_id = ? ORDER BY rowid', shopId).map(({ portal_token, portal_password_set_at, ...c }) =>
      can(role, 'musteri.yaz') ? { ...c, portalToken: portal_token, portalLogin: portal_password_set_at || null } : c,
    ),
    vehicles: all('SELECT id, customer_id AS customerId, plate, brand, model, year, km, vin, engine_no AS engineNo, fuel, color, variant, engine, gear, note FROM vehicles WHERE shop_id = ? ORDER BY rowid', shopId),
    stock: all('SELECT id, code, name, brand, unit, qty, min, buy, sell, price_mode AS priceMode, margin, supplier_id AS supplierId, note FROM stock WHERE shop_id = ? ORDER BY rowid', shopId),
    services: all('SELECT id, name, interval_days AS intervalDays, remind_days AS remindDays, price, active FROM services WHERE shop_id = ? ORDER BY name', shopId).map((s) => ({ ...s, active: !!s.active })),
    workOrders: all(
      'SELECT id, no, customer_id AS customerId, vehicle_id AS vehicleId, complaint, km, status, created_at AS createdAt, paid, assigned_to AS assignedTo, approved_at AS approvedAt, kdv_rate AS kdvRate, discount, intake, on_account AS onAccount FROM work_orders WHERE shop_id = ? ORDER BY no',
      shopId,
    ).map((w) => ({ ...w, paid: !!w.paid, onAccount: !!w.onAccount, intake: w.intake ? JSON.parse(w.intake) : {}, items: byWo[w.id] || [] })),
    config: getConfig(shopId),
    suppliers: all('SELECT id, name, contact, phone, email, address, tax_no AS taxNo, note FROM suppliers WHERE shop_id = ? ORDER BY name', shopId),
    ...commerceSnapshot(shopId, role),
    appointments: all('SELECT id, date, time, customer_id AS customerId, vehicle_id AS vehicleId, note, status FROM appointments WHERE shop_id = ? ORDER BY date, time', shopId),
    cash: can(role, 'kasa.gor')
      ? all('SELECT id, date, type, amount, desc_text AS "desc", category, method, work_order_id AS workOrderId, po_id AS poId FROM cash WHERE shop_id = ? ORDER BY date', shopId)
      : [],
    // Servis kodu: müşteri portalına telefonla girişte (aynı numara birden çok serviste kayıtlıysa) istenir
    shop: { ...shopInfo(shopId), portalCode: can(role, 'musteri.yaz') ? shopCodeOf(shopId) : undefined },
    // Atama listeleri için personelin yalnızca adı ve rolü (e-posta vb. personel sayfasında)
    staff: all('SELECT id, name, role, active FROM users WHERE shop_id = ? ORDER BY name', shopId).map((s) => ({ ...s, active: !!s.active })),
  }
}

// ---------- Doğrulama ----------
export const T = {
  str: (v, max = 200) => {
    const s = String(v ?? '').trim()
    if (s.length > max) throw new HttpError(400, `Metin en fazla ${max} karakter olabilir.`)
    return s
  },
  num: (v) => {
    const n = Number(v)
    if (!Number.isFinite(n)) throw new HttpError(400, 'Geçersiz sayı.')
    return n
  },
  int: (v) => (v === '' || v == null ? null : Math.trunc(T.num(v))),
  bool: (v) => (v ? 1 : 0),
  numOrNull: (v) => (v === '' || v == null ? null : T.num(v)),
  taxNo: (v) => {
    const s = String(v ?? '').trim()
    if (s && !/^\d{10,11}$/.test(s)) throw new HttpError(400, 'Vergi/TC kimlik no 10 veya 11 haneli olmalıdır.')
    return s
  },
  date: (v) => {
    // Biçim doğru olsa da takvimde olmayan günler (ör. 30 Şubat) reddedilir
    const d = /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00Z`) : null
    if (!d || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) throw new HttpError(400, 'Geçersiz tarih.')
    return v
  },
  time: (v) => {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) throw new HttpError(400, 'Geçersiz saat.')
    return v
  },
}

export const oneOf = (list) => (v) => {
  if (!list.includes(v)) throw new HttpError(400, 'Geçersiz değer.')
  return v
}

// field: [sütun, tip, zorunlu]
const RESOURCES = {
  customers: {
    name: ['name', T.str, true],
    phone: ['phone', (v) => T.str(v, 30), true],
    email: ['email', T.str, false],
    address: ['address', (v) => T.str(v, 300), false],
    taxNo: ['tax_no', T.taxNo, false],
    note: ['note', (v) => T.str(v, 1000), false],
  },
  vehicles: {
    customerId: ['customer_id', T.str, true],
    plate: ['plate', (v) => normalizePlate(T.str(v, 15)), true],
    brand: ['brand', T.str, true],
    model: ['model', T.str, true],
    year: ['year', T.int, false],
    km: ['km', T.int, false],
    vin: ['vin', (v) => T.str(v, 17).toUpperCase(), false],
    engineNo: ['engine_no', (v) => T.str(v, 30).toUpperCase(), false],
    fuel: ['fuel', (v) => T.str(v, 40), false],
    color: ['color', (v) => T.str(v, 30), false],
    variant: ['variant', (v) => T.str(v, 80), false],
    engine: ['engine', (v) => T.str(v, 40), false],
    gear: ['gear', (v) => T.str(v, 40), false],
    note: ['note', (v) => T.str(v, 1000), false],
  },
  services: {
    name: ['name', (v) => T.str(v, 80), true],
    intervalDays: ['interval_days', T.int, false],
    remindDays: ['remind_days', T.int, false],
    price: ['price', T.numOrNull, false],
    active: ['active', T.bool, false],
  },
  stock: {
    code: ['code', (v) => T.str(v, 40).toUpperCase(), false],
    name: ['name', T.str, true],
    brand: ['brand', (v) => T.str(v, 60), false],
    unit: ['unit', oneOf(STOCK_UNITS), false],
    qty: ['qty', T.num, true],
    min: ['min', T.num, true],
    buy: ['buy', T.num, true],
    sell: ['sell', T.num, true],
    priceMode: ['price_mode', oneOf(['sabit', 'marj']), false],
    margin: ['margin', T.numOrNull, false],
    supplierId: ['supplier_id', (v) => T.str(v, 40) || null, false],
    note: ['note', (v) => T.str(v, 1000), false],
  },
  appointments: {
    date: ['date', T.date, true],
    time: ['time', T.time, true],
    customerId: ['customer_id', T.str, true],
    vehicleId: ['vehicle_id', T.str, true],
    note: ['note', (v) => T.str(v, 500), false],
    status: ['status', oneOf(['bekliyor', 'geldi', 'tamam', 'iptal']), false],
  },
  cash: {
    date: ['date', T.date, true],
    type: ['type', oneOf(['gelir', 'gider']), true],
    amount: ['amount', T.num, true],
    desc: ['desc_text', T.str, true],
    category: ['category', (v) => T.str(v, 40), false],
    method: ['method', oneOf(Object.keys(PAY_METHODS)), false],
  },
  suppliers: {
    name: ['name', (v) => T.str(v, 120), true],
    contact: ['contact', (v) => T.str(v, 80), false],
    phone: ['phone', (v) => T.str(v, 30), false],
    email: ['email', (v) => T.str(v, 120), false],
    address: ['address', (v) => T.str(v, 300), false],
    taxNo: ['tax_no', T.taxNo, false],
    note: ['note', (v) => T.str(v, 1000), false],
  },
}

function validate(spec, body, partial) {
  const out = {}
  for (const [field, [col, conv, required]] of Object.entries(spec)) {
    const v = body[field]
    const missing = v === undefined || v === null || v === ''
    if (missing) {
      if (required && !partial) throw new HttpError(400, `"${field}" alanı zorunludur.`)
      if (v === undefined) continue
    }
    out[col] = conv(v)
    if (required && (out[col] === '' || out[col] == null)) throw new HttpError(400, `"${field}" alanı zorunludur.`)
  }
  return out
}

export const own = (table, id, shopId) => {
  const row = id && get(`SELECT * FROM ${table} WHERE id = ? AND shop_id = ?`, id, shopId)
  if (!row) throw new HttpError(404, 'Kayıt bulunamadı.')
  return row
}

// Kaynağa özgü iş kuralları
function checkRefs(name, row, shopId, existing = {}) {
  const r = { ...existing, ...row }
  if (name === 'vehicles') {
    own('customers', r.customer_id, shopId)
    if (row.plate) {
      row.plate_key = plateKey(row.plate)
      const dup = get('SELECT id FROM vehicles WHERE shop_id = ? AND plate_key = ? AND id != ?', shopId, row.plate_key, existing.id || '')
      if (dup) throw new HttpError(409, 'Bu plaka zaten kayıtlı.')
    }
  }
  if (name === 'appointments') {
    own('customers', r.customer_id, shopId)
    const v = own('vehicles', r.vehicle_id, shopId)
    if (v.customer_id !== r.customer_id) throw new HttpError(400, 'Araç bu müşteriye ait değil.')
  }
  if (name === 'cash' && r.amount <= 0) throw new HttpError(400, 'Tutar sıfırdan büyük olmalıdır.')
  if (name === 'stock') {
    if (!existing.id && row.code === undefined) row.code = ''
    if (row.supplier_id) own('suppliers', row.supplier_id, shopId)
    if (r.buy < 0 || r.sell < 0) throw new HttpError(400, 'Fiyat negatif olamaz.')
    // Kâr marjı seçildiyse satış fiyatı alış fiyatından hesaplanır
    if (r.price_mode === 'marj') {
      if (r.margin == null || r.margin < 0 || r.margin > 1000) throw new HttpError(400, 'Kâr marjı %0–1000 arasında olmalıdır.')
      if ('buy' in row || 'margin' in row || 'price_mode' in row) row.sell = Math.round(r.buy * (1 + r.margin / 100) * 100) / 100
    }
  }
  if (name === 'services') {
    if (r.interval_days != null && (r.interval_days < 1 || r.interval_days > 3650)) throw new HttpError(400, 'Aralık 1–3650 gün olmalıdır.')
    if (r.remind_days != null && (r.remind_days < 0 || r.remind_days > 365)) throw new HttpError(400, 'Hatırlatma 0–365 gün önce olmalıdır.')
    if (r.price != null && r.price < 0) throw new HttpError(400, 'Fiyat negatif olamaz.')
    if (row.remind_days === null) row.remind_days = 7
  }
}

function insert(table, shopId, row) {
  const id = newId()
  const cols = ['id', 'shop_id', ...Object.keys(row)]
  run(`INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, id, shopId, ...Object.values(row))
  return id
}

function canDelete(name, id, shopId) {
  const used = (sql) => get(sql, id, shopId)
  if (name === 'customers' && used('SELECT 1 FROM work_orders WHERE customer_id = ? AND shop_id = ?')) throw new HttpError(409, 'İş emri kaydı olan müşteri silinemez.')
  if (name === 'vehicles' && used('SELECT 1 FROM work_orders WHERE vehicle_id = ? AND shop_id = ?')) throw new HttpError(409, 'İş emri kaydı olan araç silinemez.')
  if (name === 'customers' && used('SELECT 1 FROM work_orders w JOIN vehicles v ON v.id = w.vehicle_id WHERE v.customer_id = ? AND w.shop_id = ?')) throw new HttpError(409, 'Aracının iş emri kaydı olan müşteri silinemez.')
  if (name === 'customers' && used('SELECT 1 FROM quotes q JOIN vehicles v ON v.id = q.vehicle_id WHERE v.customer_id = ? AND q.shop_id = ?')) throw new HttpError(409, 'Aracının teklifi olan müşteri silinemez.')
  if (name === 'vehicles' && used('SELECT 1 FROM quotes WHERE vehicle_id = ? AND shop_id = ?')) throw new HttpError(409, 'Teklifi olan araç silinemez.')
  if (name === 'stock' && used('SELECT 1 FROM wo_items WHERE stock_id = ? AND shop_id = ?')) throw new HttpError(409, 'Bu ürün iş emirlerinde kullanıldığı için silinemez.')
  if (name === 'stock' && used('SELECT 1 FROM po_items WHERE stock_id = ? AND shop_id = ?')) throw new HttpError(409, 'Bu ürün parça siparişlerinde kullanıldığı için silinemez.')
  if (name === 'customers' && used("SELECT 1 FROM cari_moves WHERE party_id = ? AND shop_id = ? AND party_type = 'customer'")) throw new HttpError(409, 'Cari hareketi olan müşteri silinemez.')
  if (name === 'customers' && used('SELECT 1 FROM quotes WHERE customer_id = ? AND shop_id = ?')) throw new HttpError(409, 'Teklifi olan müşteri silinemez.')
  if (name === 'suppliers' && used('SELECT 1 FROM purchase_orders WHERE supplier_id = ? AND shop_id = ?')) throw new HttpError(409, 'Siparişi olan tedarikçi silinemez.')
  if (name === 'suppliers' && used("SELECT 1 FROM cari_moves WHERE party_id = ? AND shop_id = ? AND party_type = 'supplier'")) throw new HttpError(409, 'Cari hareketi olan tedarikçi silinemez.')
  if (name === 'cash') {
    const c = own('cash', id, shopId)
    if (c.work_order_id) throw new HttpError(409, 'İş emri tahsilatı kasadan silinemez.')
    if (get('SELECT 1 FROM cari_moves WHERE cash_id = ?', c.id)) throw new HttpError(409, 'Cari tahsilat/ödeme kaydı kasadan silinemez; Cari Hesaplar’dan düzeltme kaydı girin.')
  }
}

// ---------- Router ----------
export const apiRouter = Router()
export const ok = (req, res, status = 200, extra = {}) => res.status(status).json({ ...extra, data: snapshot(req.shop, req.user.role) })

apiRouter.get('/data', (req, res) => ok(req, res))

apiRouter.post('/demo/reset', need('yonetim'), (req, res) => {
  tx(() => {
    clearShop(req.shop)
    seedShop(req.shop)
    audit({ req, action: 'sifirla', entity: 'shop', summary: 'Tüm servis kayıtları silindi, örnek veriler yüklendi' })
  })
  ok(req, res)
})

// ---------- İşlem geçmişi ----------
const auditRow = (r, withIp) => ({
  id: r.id, at: r.at, userId: r.user_id, userName: r.user_name, userRole: r.user_role,
  action: r.action, entity: r.entity, entityId: r.entity_id, summary: r.summary,
  changes: r.changes ? JSON.parse(r.changes) : [],
  ...(withIp ? { ip: r.ip } : {}),
})

// Filtreler: userId, entity, from/to (ISO), q (özet içinde arama), before (sayfalama imleci)
apiRouter.get('/audit', need('gecmis.gor'), (req, res) => {
  const where = ['shop_id = ?']
  const params = [req.shop]
  const q = req.query
  if (q.userId) { where.push('user_id = ?'); params.push(String(q.userId)) }
  if (q.entity) { where.push('entity = ?'); params.push(String(q.entity)) }
  if (q.action) { where.push('action = ?'); params.push(String(q.action)) }
  if (q.from) { where.push('at >= ?'); params.push(String(q.from)) }
  if (q.to) { where.push('at < ?'); params.push(String(q.to)) }
  if (q.q) { where.push("summary LIKE ? ESCAPE '\\'"); params.push(`%${String(q.q).slice(0, 100).replace(/[\\%_]/g, (c) => '\\' + c)}%`) }
  if (q.before) { where.push('id < ?'); params.push(Number(q.before) || 0) }
  const limit = Math.min(Math.max(Number(q.limit) || 50, 1), 200)
  const rows = all(`SELECT * FROM audit_log WHERE ${where.join(' AND ')} ORDER BY id DESC LIMIT ?`, ...params, limit + 1)
  res.json({ items: rows.slice(0, limit).map((r) => auditRow(r, true)), hasMore: rows.length > limit })
})

// Tek bir iş emrinin zaman çizelgesi: iş emrini görebilen herkes görebilir
apiRouter.get('/work-orders/:id/history', (req, res) => {
  const rows = all("SELECT * FROM audit_log WHERE shop_id = ? AND entity = 'work_orders' AND entity_id = ? ORDER BY id DESC LIMIT 200", req.shop, req.params.id)
  res.json({ items: rows.map((r) => auditRow(r, false)) })
})

const WRITE_PERM = { customers: 'musteri.yaz', vehicles: 'musteri.yaz', stock: 'stok.yaz', appointments: 'randevu.yaz', cash: 'kasa.yaz', services: 'yonetim', suppliers: 'stok.yaz' }

// Genel CRUD: /customers, /vehicles, /stock, /appointments, /cash
for (const [name, spec] of Object.entries(RESOURCES)) {
  apiRouter.use(`/${name}`, (req, res, next) => (req.method === 'GET' ? next() : need(WRITE_PERM[name])(req, res, next)))

  apiRouter.post(`/${name}`, (req, res) => {
    const shop = req.shop
    tx(() => {
      const row = validate(spec, req.body, false)
      if (name === 'appointments') row.status ||= 'bekliyor'
      checkRefs(name, row, shop)
      const id = insert(name, shop, row)
      audit({ req, action: 'olustur', entity: name, entityId: id, summary: `${ENTITIES[name]} eklendi: ${describe(name, row)}`, changes: diff(name, {}, row) })
      // Her müşterinin cari hesabı vardır (Cari ekranında listelenir). Önceki borcu varsa açılış borcu olarak yazılır.
      const opening = name === 'customers' ? Math.round(T.num(req.body.openingDebt || 0) * 100) / 100 : 0
      if (opening < 0) throw new HttpError(400, 'Açılış borcu negatif olamaz.')
      if (opening > 0) {
        if (!can(req.user.role, 'cari')) throw new HttpError(403, 'Cari hesaba borç yazma yetkiniz yok.')
        run("INSERT INTO cari_moves (id, shop_id, party_type, party_id, date, direction, amount, desc_text, ref_type) VALUES (?,?,'customer',?,?,'debit',?,'Açılış borcu','manual')", newId(), shop, id, localDate(), opening)
        audit({ req, action: 'olustur', entity: 'customers', entityId: id, summary: `Cari: ${row.name} · açılış borcu yazıldı · ${fmtTL(opening)}` })
      }
      // Yeni müşteriyle birlikte ilk araç da eklenebilir
      if (name === 'customers' && req.body.vehicle?.plate) {
        const v = validate(RESOURCES.vehicles, { ...req.body.vehicle, customerId: id }, false)
        checkRefs('vehicles', v, shop)
        const vid = insert('vehicles', shop, v)
        audit({ req, action: 'olustur', entity: 'vehicles', entityId: vid, summary: `Araç eklendi: ${describe('vehicles', v)} → ${row.name}` })
      }
    })
    ok(req, res, 201)
  })

  apiRouter.patch(`/${name}/:id`, (req, res) => {
    const shop = req.shop
    tx(() => {
      const existing = own(name, req.params.id, shop)
      if (name === 'cash' && existing.work_order_id) throw new HttpError(409, 'İş emri tahsilatı düzenlenemez.')
      if (name === 'cash' && get('SELECT 1 FROM cari_moves WHERE cash_id = ?', existing.id)) throw new HttpError(409, 'Cari tahsilat/ödeme kaydı düzenlenemez.')
      const row = validate(spec, req.body, true)
      if (!Object.keys(row).length) return
      checkRefs(name, row, shop, existing)
      const changes = diff(name, existing, row)
      if (!changes.length) return
      run(`UPDATE ${name} SET ${Object.keys(row).map((c) => `${c} = ?`).join(', ')} WHERE id = ? AND shop_id = ?`, ...Object.values(row), req.params.id, shop)
      audit({ req, action: 'guncelle', entity: name, entityId: existing.id, summary: `${ENTITIES[name]} güncellendi: ${describe(name, { ...existing, ...row })}`, changes })
    })
    ok(req, res)
  })

  apiRouter.delete(`/${name}/:id`, (req, res) => {
    const shop = req.shop
    tx(() => {
      const existing = own(name, req.params.id, shop)
      canDelete(name, req.params.id, shop)
      // Özet, silmeden önce hazırlanır (isimler hâlâ okunabilirken)
      let summary = `${ENTITIES[name]} silindi: ${describe(name, existing)}`
      if (name === 'customers') {
        const n = get('SELECT COUNT(*) AS n FROM vehicles WHERE customer_id = ?', existing.id).n
        if (n) summary += ` (${n} aracıyla birlikte)`
        run('DELETE FROM appointments WHERE customer_id = ? AND shop_id = ?', req.params.id, shop)
        run('DELETE FROM vehicles WHERE customer_id = ? AND shop_id = ?', req.params.id, shop)
      }
      if (name === 'vehicles') run('DELETE FROM appointments WHERE vehicle_id = ? AND shop_id = ?', req.params.id, shop)
      // Silinen hizmet geçmiş iş emri kalemlerinden ayrılır (kalemler kalır)
      if (name === 'services') run('UPDATE wo_items SET service_id = NULL WHERE service_id = ? AND shop_id = ?', req.params.id, shop)
      if (name === 'suppliers') run('UPDATE stock SET supplier_id = NULL WHERE supplier_id = ? AND shop_id = ?', req.params.id, shop)
      run(`DELETE FROM ${name} WHERE id = ? AND shop_id = ?`, req.params.id, shop)
      audit({ req, action: 'sil', entity: name, entityId: existing.id, summary })
    })
    ok(req, res)
  })
}

// ---------- KVKK: veri erişim talebi ve silme (anonimleştirme) ----------
// Müşteriye ait tüm kişisel veriyi tek dosyada verir (KVKK md. 11 bilgi talebi)
apiRouter.get('/customers/:id/export', need('musteri.yaz'), (req, res) => {
  const c = own('customers', req.params.id, req.shop)
  const vehicles = all('SELECT plate, brand, model, variant, year, km, color, fuel, gear, engine, vin, engine_no AS engineNo, note FROM vehicles WHERE customer_id = ?', c.id)
  const wos = all('SELECT id, no, created_at AS createdAt, complaint, km, status, paid, kdv_rate AS kdvRate, discount FROM work_orders WHERE customer_id = ? ORDER BY no', c.id)
  const workOrders = wos.map(({ id, ...w }) => ({ ...w, paid: !!w.paid, items: all('SELECT type, name, qty, price FROM wo_items WHERE work_order_id = ?', id) }))
  audit({ req, action: 'guncelle', entity: 'customers', entityId: c.id, summary: `Müşteri verisi dışa aktarıldı (KVKK): ${c.name}` })
  res.set('Cache-Control', 'no-store').json({
    olusturma: new Date().toISOString(),
    servis: shopInfo(req.shop).name,
    musteri: { ad: c.name, telefon: c.phone, eposta: c.email, adres: c.address, vergiNo: c.tax_no, portalAcik: !!c.portal_token },
    araclar: vehicles,
    isEmirleri: workOrders,
    randevular: all('SELECT date, time, note, status FROM appointments WHERE customer_id = ? ORDER BY date', c.id),
    mesajlar: all('SELECT at, kind, text FROM message_log WHERE customer_id = ? ORDER BY id', c.id),
  })
})

// Kişisel veriler silinir; iş emirleri ve tutarlar muhasebe kaydı olarak kalır
apiRouter.post('/customers/:id/anonymize', need('yonetim'), (req, res) => {
  tx(() => {
    const c = own('customers', req.params.id, req.shop)
    const tag = c.id.slice(0, 6).toUpperCase()
    const vs = all('SELECT id, plate, vin, engine_no FROM vehicles WHERE customer_id = ?', c.id)
    // Geçmiş kayıtlarında da maskelenecek değerler (değiştirmeden önce toplanır)
    const secrets = [c.name, c.phone, c.email, c.tax_no, c.address, ...vs.flatMap((v) => [v.plate, v.vin, v.engine_no])]
      // Çok kısa değerler (ör. "Ali") başka kayıtları da bozabileceği için maskelenmez
      .filter((s) => s && String(s).trim().length >= 5)
      .sort((a, b) => String(b).length - String(a).length) // uzun değerler önce (ör. ad soyad, adın kendisinden önce)

    run('UPDATE customers SET name = ?, phone = ?, email = NULL, address = NULL, tax_no = NULL, note = NULL, portal_token = NULL, portal_password_hash = NULL, portal_password_set_at = NULL WHERE id = ?', `Anonim müşteri ${tag}`, '-', c.id)
    run('DELETE FROM portal_sessions WHERE customer_id = ?', c.id)
    vs.forEach((v, i) => {
      const plate = `ANONIM-${tag}-${i + 1}`
      run('UPDATE vehicles SET plate = ?, plate_key = ?, vin = NULL, engine_no = NULL WHERE id = ?', plate, plateKey(plate), v.id)
    })
    run('UPDATE appointments SET note = NULL WHERE customer_id = ?', c.id)
    run("UPDATE message_log SET text = '[KVKK talebiyle silindi]' WHERE customer_id = ?", c.id)
    // Araç kabul notları kişisel veri içerebilir
    run('UPDATE work_orders SET intake = NULL WHERE customer_id = ?', c.id)
    // İşlem geçmişi normalde değiştirilmez; yasal silme talebinde yalnızca bu kişiye ait değerler maskelenir
    for (const s of secrets) {
      // Cari tahsilatın kasa açıklamasında müşteri adı geçer
      run('UPDATE cash SET desc_text = REPLACE(desc_text, ?, ?) WHERE shop_id = ? AND id IN (SELECT cash_id FROM cari_moves WHERE party_id = ?)', s, `[anonim ${tag}]`, req.shop, c.id)
      run('UPDATE cari_moves SET desc_text = REPLACE(desc_text, ?, ?) WHERE shop_id = ? AND party_id = ?', s, `[anonim ${tag}]`, req.shop, c.id)
      run('UPDATE audit_log SET summary = REPLACE(summary, ?, ?), changes = REPLACE(changes, ?, ?) WHERE shop_id = ?', s, `[anonim ${tag}]`, s, `[anonim ${tag}]`, req.shop)
      run('UPDATE audit_log SET user_name = REPLACE(user_name, ?, ?) WHERE shop_id = ? AND user_id IS NULL', s, `[anonim ${tag}]`, req.shop) // müşterinin portal işlemleri
    }
    audit({ req, action: 'sil', entity: 'customers', entityId: c.id, summary: `Müşteri kişisel verileri silindi / anonimleştirildi (KVKK) · ${vs.length} araç` })
  })
  ok(req, res)
})

// ---------- Müşteri portalı bağlantısı ----------
// Oluşturur veya yeniler (yenileyince eski bağlantı geçersiz olur). Yetki: musteri.yaz (yukarıdaki /customers koruması)
apiRouter.post('/customers/:id/portal', (req, res) => {
  tx(() => {
    const c = own('customers', req.params.id, req.shop)
    run('UPDATE customers SET portal_token = ? WHERE id = ?', randomBytes(24).toString('base64url'), c.id)
    audit({
      req, action: c.portal_token ? 'guncelle' : 'olustur', entity: 'customers', entityId: c.id,
      summary: c.portal_token ? `Portal bağlantısı yenilendi (eskisi iptal edildi): ${c.name}` : `Portal bağlantısı oluşturuldu: ${c.name}`,
    })
  })
  ok(req, res)
})

apiRouter.delete('/customers/:id/portal', (req, res) => {
  tx(() => {
    const c = own('customers', req.params.id, req.shop)
    if (!c.portal_token) return
    run('UPDATE customers SET portal_token = NULL WHERE id = ?', c.id)
    audit({ req, action: 'sil', entity: 'customers', entityId: c.id, summary: `Portal bağlantısı iptal edildi: ${c.name}` })
  })
  ok(req, res)
})

// ---------- Müşteri portalına telefon + şifreyle giriş ----------
// Servis müşteriye şifre oluşturur (bir kez gösterilir). Müşteri sonra portalda kendisi değiştirebilir.
const PW_CHARS = 'abcdefghjkmnpqrstuvwxyz23456789' // okunması kolay: l/1, o/0 yok
apiRouter.post('/customers/:id/portal-password', (req, res) => {
  let password
  tx(() => {
    const c = own('customers', req.params.id, req.shop)
    if (phoneKey(c.phone).length < 10) throw new HttpError(400, 'Müşterinin telefon numarası eksik ya da hatalı; önce telefonu düzeltin.')
    password = Array.from(randomBytes(8), (b) => PW_CHARS[b % PW_CHARS.length]).join('')
    run("UPDATE customers SET portal_password_hash = ?, portal_password_set_at = datetime('now') WHERE id = ?", hashPassword(password), c.id)
    run('DELETE FROM portal_sessions WHERE customer_id = ?', c.id)
    audit({ req, action: c.portal_password_hash ? 'guncelle' : 'olustur', entity: 'customers', entityId: c.id, summary: `${c.portal_password_hash ? 'Portal şifresi sıfırlandı' : 'Portala telefonla giriş açıldı'}: ${c.name}` })
  })
  res.json({ password, shopCode: shopCodeOf(req.shop), data: snapshot(req.shop, req.user.role) })
})

apiRouter.delete('/customers/:id/portal-password', (req, res) => {
  tx(() => {
    const c = own('customers', req.params.id, req.shop)
    if (!c.portal_password_hash) return
    run('UPDATE customers SET portal_password_hash = NULL, portal_password_set_at = NULL WHERE id = ?', c.id)
    run('DELETE FROM portal_sessions WHERE customer_id = ?', c.id)
    audit({ req, action: 'sil', entity: 'customers', entityId: c.id, summary: `Portala telefonla giriş kapatıldı: ${c.name}` })
  })
  ok(req, res)
})

// ---------- İş emirleri ----------
const unpaidWO = (id, shop) => {
  const wo = own('work_orders', id, shop)
  if (wo.paid) throw new HttpError(409, 'Tahsil edilmiş iş emri değiştirilemez.')
  return wo
}

// Kalemler değişince tutar değişir: müşteri onayı geçersiz olur
const resetApproval = (wo) => {
  if (!wo.approved_at) return ''
  run('UPDATE work_orders SET approved_at = NULL WHERE id = ?', wo.id)
  return ' · müşteri onayı kaldırıldı (tutar değişti)'
}

// Atanacak personel: aynı serviste ve aktif olmalı (boş değer = atama yok)
const assignee = (v, shop) => {
  if (v === null || v === '' || v === undefined) return null
  const u = get('SELECT id FROM users WHERE id = ? AND shop_id = ? AND active = 1', String(v), shop)
  if (!u) throw new HttpError(400, 'Atanacak personel bulunamadı.')
  return u.id
}

apiRouter.post('/work-orders', need('isemri.ac'), (req, res) => {
  const shop = req.shop
  let id
  tx(() => {
    const customerId = T.str(req.body.customerId)
    const vehicleId = T.str(req.body.vehicleId)
    const complaint = T.str(req.body.complaint, 1000)
    const km = T.int(req.body.km)
    const assignedTo = assignee(req.body.assignedTo, shop)
    if (!complaint) throw new HttpError(400, 'Şikâyet / yapılacak iş zorunludur.')
    own('customers', customerId, shop)
    const v = own('vehicles', vehicleId, shop)
    if (v.customer_id !== customerId) throw new HttpError(400, 'Araç bu müşteriye ait değil.')
    const no = (get('SELECT MAX(no) AS m FROM work_orders WHERE shop_id = ?', shop).m || 1000) + 1
    id = newId()
    // KDV oranı açılış anındaki ayardan alınır ve iş emrinde saklanır
    const { kdvRate } = getConfigKey(shop, 'muhasebe')
    run('INSERT INTO work_orders (id, shop_id, no, customer_id, vehicle_id, complaint, km, status, created_at, paid, assigned_to, kdv_rate) VALUES (?,?,?,?,?,?,?,?,?,0,?,?)',
      id, shop, no, customerId, vehicleId, complaint, km, 'bekliyor', localDate(), assignedTo, kdvRate)
    if (km != null) run('UPDATE vehicles SET km = ? WHERE id = ?', km, vehicleId)
    const row = { no, customer_id: customerId, vehicle_id: vehicleId, complaint, km, assigned_to: assignedTo }
    audit({ req, action: 'olustur', entity: 'work_orders', entityId: id, summary: `İş emri açıldı: ${describe('work_orders', row)} · ${fmtValue('work_orders', 'customer_id', customerId)}`, changes: diff('work_orders', {}, row) })
  })
  ok(req, res, 201, { id })
})

apiRouter.patch('/work-orders/:id', (req, res) => {
  const shop = req.shop
  const role = req.user.role
  tx(() => {
    const wo = own('work_orders', req.params.id, shop)
    const row = {}
    const statuses = statusMap(getConfigKey(shop, 'durumlar'))
    if (req.body.status !== undefined) {
      if (!can(role, 'isemri.durum')) throw new HttpError(403, 'İş emri durumunu değiştirme yetkiniz yok.')
      row.status = oneOf(Object.keys(statuses))(req.body.status)
    }
    if (req.body.discount !== undefined) {
      if (!can(role, 'isemri.ac')) throw new HttpError(403, 'İskonto uygulama yetkiniz yok.')
      if (!getConfigKey(shop, 'muhasebe').discountEnabled) throw new HttpError(400, 'İskonto ayarlardan kapatılmış.')
      unpaidWO(req.params.id, shop)
      const d = T.num(req.body.discount || 0)
      const { sub } = get('SELECT COALESCE(SUM(qty * price), 0) AS sub FROM wo_items WHERE work_order_id = ?', wo.id)
      if (d < 0 || d > sub) throw new HttpError(400, 'İskonto 0 ile ara toplam arasında olmalıdır.')
      row.discount = Math.round(d * 100) / 100
    }
    // Araç kabul tutanağı bilgileri (yakıt, hasar, eşyalar, anahtar, özel alanlar)
    let intakeChanged = false
    if (req.body.intake !== undefined) {
      if (!can(role, 'isemri.durum')) throw new HttpError(403, 'Araç kabul bilgilerini düzenleme yetkiniz yok.')
      const src = req.body.intake || {}
      const intake = {}
      for (const k of ['fuel', 'damage', 'belongings', 'keys', 'serviceNote']) intake[k] = T.str(src[k], 1000)
      intake.custom = {}
      for (const [k, v] of Object.entries(src.custom || {}).slice(0, 20)) if (/^[a-z0-9]{4,10}$/.test(k)) intake.custom[k] = T.str(v, 500)
      const json = JSON.stringify(intake)
      if (json !== (wo.intake || '')) {
        run('UPDATE work_orders SET intake = ? WHERE id = ?', json, wo.id)
        intakeChanged = true
      }
    }
    if (req.body.assignedTo !== undefined) {
      if (!can(role, 'isemri.ac')) throw new HttpError(403, 'Usta atama yetkiniz yok.')
      row.assigned_to = assignee(req.body.assignedTo, shop)
    }
    if (req.body.complaint !== undefined) {
      if (!can(role, 'isemri.ac')) throw new HttpError(403, 'İş emrini düzenleme yetkiniz yok.')
      unpaidWO(req.params.id, shop)
      row.complaint = T.str(req.body.complaint, 1000)
    }
    // Durum adları servisin ayarından gösterilir
    const changes = diff('work_orders', wo, row).map((c) =>
      c.field === 'Durum' ? { ...c, from: statuses[wo.status]?.label || wo.status, to: statuses[row.status]?.label || row.status } : c,
    )
    if (intakeChanged) audit({ req, action: 'guncelle', entity: 'work_orders', entityId: wo.id, summary: `İş emri ${describe('work_orders', wo)} · araç kabul bilgileri güncellendi` })
    if (!changes.length) return
    run(`UPDATE work_orders SET ${Object.keys(row).map((c) => `${c} = ?`).join(', ')} WHERE id = ?`, ...Object.values(row), wo.id)
    const what = (changes.length === 1 ? `${changes[0].field}: ${changes[0].from} → ${changes[0].to}` : 'güncellendi')
      + (row.discount !== undefined && row.discount !== wo.discount ? resetApproval(wo) : '')
    audit({ req, action: 'guncelle', entity: 'work_orders', entityId: wo.id, summary: `İş emri ${describe('work_orders', wo)} · ${what}`, changes })
  })
  ok(req, res)
})

apiRouter.delete('/work-orders/:id', need('isemri.ac'), (req, res) => {
  const shop = req.shop
  tx(() => {
    const wo = unpaidWO(req.params.id, shop)
    const summary = `İş emri silindi: ${describe('work_orders', wo)} · ${fmtValue('work_orders', 'customer_id', wo.customer_id)}`
    // Parçaları stoğa iade et
    const parts = all('SELECT stock_id, qty FROM wo_items WHERE work_order_id = ? AND stock_id IS NOT NULL', req.params.id)
    for (const i of parts) run('UPDATE stock SET qty = qty + ? WHERE id = ? AND shop_id = ?', i.qty, i.stock_id, shop)
    run('UPDATE purchase_orders SET work_order_id = NULL WHERE work_order_id = ? AND shop_id = ?', wo.id, shop)
    run('DELETE FROM work_orders WHERE id = ?', req.params.id)
    audit({ req, action: 'sil', entity: 'work_orders', entityId: wo.id, summary: parts.length ? `${summary} (${parts.length} parça stoğa iade edildi)` : summary })
  })
  ok(req, res)
})

apiRouter.post('/work-orders/:id/items', need('isemri.kalem'), (req, res) => {
  const shop = req.shop
  tx(() => {
    const wo = unpaidWO(req.params.id, shop)
    const type = oneOf(['parca', 'iscilik'])(req.body.type)
    const qty = T.num(req.body.qty)
    const price = T.num(req.body.price)
    if (qty <= 0) throw new HttpError(400, 'Adet sıfırdan büyük olmalıdır.')
    if (price < 0) throw new HttpError(400, 'Fiyat negatif olamaz.')
    let name = T.str(req.body.name)
    let stockId = null
    let stockNote = ''
    // İşçilik kalemi hizmet kataloğundan seçilebilir (bakım hatırlatmaları buna göre hesaplanır)
    const serviceId = type === 'iscilik' && req.body.serviceId ? own('services', String(req.body.serviceId), shop).id : null
    if (type === 'parca') {
      const s = own('stock', req.body.stockId, shop)
      stockId = s.id
      name = s.name
      run('UPDATE stock SET qty = qty - ? WHERE id = ?', qty, s.id)
      stockNote = ` · stok ${fmtValue('stock', 'qty', s.qty)} → ${fmtValue('stock', 'qty', s.qty - qty)}`
    } else if (!name) throw new HttpError(400, 'Açıklama zorunludur.')
    run('INSERT INTO wo_items (id, shop_id, work_order_id, type, stock_id, service_id, name, qty, price) VALUES (?,?,?,?,?,?,?,?,?)',
      newId(), shop, req.params.id, type, stockId, serviceId, name, qty, price)
    audit({
      req, action: 'olustur', entity: 'work_orders', entityId: wo.id,
      summary: `İş emri #${wo.no}: ${type === 'parca' ? 'parça' : 'işçilik'} eklendi · ${name} ×${qty} (${fmtTL(qty * price)})${stockNote}${resetApproval(wo)}`,
    })
  })
  ok(req, res, 201)
})

apiRouter.delete('/work-orders/:id/items/:itemId', need('isemri.kalem'), (req, res) => {
  const shop = req.shop
  tx(() => {
    const wo = unpaidWO(req.params.id, shop)
    const it = get('SELECT * FROM wo_items WHERE id = ? AND work_order_id = ? AND shop_id = ?', req.params.itemId, req.params.id, shop)
    if (!it) throw new HttpError(404, 'Kalem bulunamadı.')
    if (it.stock_id) run('UPDATE stock SET qty = qty + ? WHERE id = ?', it.qty, it.stock_id)
    run('DELETE FROM wo_items WHERE id = ?', it.id)
    audit({
      req, action: 'sil', entity: 'work_orders', entityId: wo.id,
      summary: `İş emri #${wo.no}: ${it.type === 'parca' ? 'parça' : 'işçilik'} çıkarıldı · ${it.name} ×${it.qty} (${fmtTL(it.qty * it.price)})${it.stock_id ? ' · stoğa iade edildi' : ''}${resetApproval(wo)}`,
    })
  })
  ok(req, res)
})

// Veresiye: tutar kasaya değil müşterinin cari hesabına borç olarak yazılır; iş emri kapanır
apiRouter.post('/work-orders/:id/charge', need('tahsilat'), (req, res) => {
  const shop = req.shop
  tx(() => {
    const wo = unpaidWO(req.params.id, shop)
    const items = all('SELECT qty, price FROM wo_items WHERE work_order_id = ?', wo.id)
    const t = woTotals({ items, discount: wo.discount, kdvRate: wo.kdv_rate })
    if (t.sub <= 0) throw new HttpError(400, 'Kalemi olmayan iş emri cariye işlenemez.')
    const total = Math.round(t.total * 100) / 100
    run('UPDATE work_orders SET paid = 1, on_account = 1 WHERE id = ?', wo.id)
    run("INSERT INTO cari_moves (id, shop_id, party_type, party_id, date, direction, amount, desc_text, ref_type, ref_id) VALUES (?,?,'customer',?,?,'debit',?,?,'work_order',?)",
      newId(), shop, wo.customer_id, localDate(), total, `İş emri #${wo.no} (veresiye)`, wo.id)
    audit({ req, action: 'tahsilat', entity: 'work_orders', entityId: wo.id, summary: `İş emri ${describe('work_orders', wo)} müşterinin cari hesabına işlendi · ${fmtTL(total)} (veresiye)` })
  })
  ok(req, res)
})

apiRouter.post('/work-orders/:id/collect', need('tahsilat'), (req, res) => {
  const shop = req.shop
  tx(() => {
    const wo = unpaidWO(req.params.id, shop)
    const items = all('SELECT qty, price FROM wo_items WHERE work_order_id = ?', wo.id)
    const t = woTotals({ items, discount: wo.discount, kdvRate: wo.kdv_rate })
    if (t.sub <= 0) throw new HttpError(400, 'Kalemi olmayan iş emri tahsil edilemez.')
    const total = Math.round(t.total * 100) / 100
    const method = oneOf(Object.keys(PAY_METHODS))(req.body?.method || 'nakit')
    run('UPDATE work_orders SET paid = 1 WHERE id = ?', wo.id)
    run('INSERT INTO cash (id, shop_id, date, type, amount, desc_text, work_order_id, category, method) VALUES (?,?,?,?,?,?,?,?,?)',
      newId(), shop, localDate(), 'gelir', total, `İş emri #${wo.no} tahsilat`, wo.id, 'Servis tahsilatı', method)
    audit({ req, action: 'tahsilat', entity: 'work_orders', entityId: wo.id, summary: `İş emri ${describe('work_orders', wo)} tahsil edildi · ${fmtTL(total)} (KDV dahil) · ${PAY_METHODS[method]}` })
  })
  ok(req, res)
})
