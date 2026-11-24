// Parça siparişleri, teklifler ve cari hesaplar
import { Router } from 'express'
import { all, get, newId, run, tx } from './db.js'
import { HttpError } from './errors.js'
import { need } from './auth.js'
import { audit, fmtValue } from './audit.js'
import { T, localDate, ok, own } from './api.js'
import { getConfigKey } from './config.js'
import { can } from '../src/roles.js'
import { fmtTL } from '../src/utils.js'
import { PAY_METHODS, woTotals } from '../src/config.js'

const round2 = (n) => Math.round(n * 100) / 100
const oneOfMethod = (v) => {
  const m = v || 'nakit'
  if (!PAY_METHODS[m]) throw new HttpError(400, 'Geçersiz ödeme türü.')
  return m
}
const nextNo = (table, shop, start) => (get(`SELECT MAX(no) AS m FROM ${table} WHERE shop_id = ?`, shop).m || start) + 1

// ---------- Okuma ----------
/**
 * Parça siparişlerinin tutarları ve ödeme durumu.
 *  - total: sipariş tutarı, received: teslim alınan parçaların tutarı (borç bu tutar üzerinden doğar)
 *  - paid: siparişten doğrudan yapılan ödemeler + tedarikçiye genel yapılan ödemelerden eskiden yeniye dağıtılan pay
 *  - debt: teslim alınmış ama ödenmemiş tutar
 */
export function poBalances(shopId) {
  const orders = all('SELECT id, supplier_id FROM purchase_orders WHERE shop_id = ? ORDER BY no', shopId)
  const sums = {}
  for (const r of all('SELECT po_id, SUM(qty * cost) AS total, SUM(received * cost) AS rec FROM po_items WHERE shop_id = ? GROUP BY po_id', shopId)) sums[r.po_id] = r
  const direct = {}
  for (const r of all("SELECT po_id, SUM(amount) AS s FROM cash WHERE shop_id = ? AND type = 'gider' AND po_id IS NOT NULL GROUP BY po_id", shopId)) direct[r.po_id] = r.s
  const pool = {}
  for (const r of all("SELECT party_id, SUM(amount) AS s FROM cari_moves WHERE shop_id = ? AND party_type = 'supplier' AND direction = 'debit' AND COALESCE(ref_type, '') != 'purchase_order' GROUP BY party_id", shopId)) pool[r.party_id] = r.s
  const out = {}
  for (const o of orders) {
    const total = round2(sums[o.id]?.total || 0), received = round2(sums[o.id]?.rec || 0)
    let paid = direct[o.id] || 0
    if (o.supplier_id && pool[o.supplier_id] > 0) {
      const take = Math.min(Math.max(0, received - paid), pool[o.supplier_id])
      paid += take
      pool[o.supplier_id] -= take
    }
    paid = round2(paid)
    out[o.id] = { total, received, paid, debt: round2(Math.max(0, received - paid)) }
  }
  return out
}

export function commerceSnapshot(shopId, role) {
  const poItems = all('SELECT id, po_id, stock_id AS stockId, name, part_no AS partNo, qty, cost, received FROM po_items WHERE shop_id = ? ORDER BY rowid', shopId)
  const qItems = all('SELECT id, quote_id, type, stock_id AS stockId, service_id AS serviceId, name, qty, price FROM quote_items WHERE shop_id = ? ORDER BY rowid', shopId)
  const group = (rows, key) => rows.reduce((m, r) => { const { [key]: k, ...rest } = r; (m[k] ||= []).push(rest); return m }, {})
  const poBy = group(poItems, 'po_id'), qBy = group(qItems, 'quote_id')
  const showPO = can(role, 'stok.yaz') || can(role, 'cari')
  const bal = showPO ? poBalances(shopId) : {}
  return {
    purchaseOrders: showPO
      ? all('SELECT id, no, supplier_id AS supplierId, supplier_name AS supplierName, work_order_id AS workOrderId, status, created_at AS createdAt, expected_date AS expectedDate, due_date AS dueDate, received_at AS receivedAt, note FROM purchase_orders WHERE shop_id = ? ORDER BY no', shopId)
        .map((p) => ({ ...p, items: poBy[p.id] || [], ...(bal[p.id] || { total: 0, received: 0, paid: 0, debt: 0 }) }))
      : [],
    quotes: all('SELECT id, no, customer_id AS customerId, vehicle_id AS vehicleId, created_at AS createdAt, valid_until AS validUntil, status, note, kdv_rate AS kdvRate, discount, decided_at AS decidedAt, work_order_id AS workOrderId FROM quotes WHERE shop_id = ? ORDER BY no', shopId)
      .map((q) => ({ ...q, items: qBy[q.id] || [] })),
    cariMoves: can(role, 'cari')
      ? all('SELECT id, party_type AS partyType, party_id AS partyId, date, direction, amount, desc_text AS "desc", ref_type AS refType, ref_id AS refId, cash_id AS cashId FROM cari_moves WHERE shop_id = ? ORDER BY date, rowid', shopId)
      : [],
  }
}

// ---------- Ortak: kalem doğrulama ----------
function poItemsFrom(body, shop) {
  const items = Array.isArray(body.items) ? body.items : []
  if (!items.length || items.length > 100) throw new HttpError(400, 'Siparişte 1–100 parça olmalıdır.')
  return items.map((i) => {
    // Parça stok kartından seçilebilir (teslim alınınca stoğa girer) ya da serbest yazılabilir
    const s = i.stockId ? own('stock', String(i.stockId), shop) : null
    const name = T.str(i.name, 200) || s?.name || ''
    if (!name) throw new HttpError(400, 'Parça adı zorunludur.')
    const qty = T.num(i.qty), cost = T.num(i.cost === '' || i.cost == null ? (s?.buy ?? 0) : i.cost)
    if (qty <= 0) throw new HttpError(400, 'Adet sıfırdan büyük olmalıdır.')
    if (cost < 0) throw new HttpError(400, 'Fiyat negatif olamaz.')
    return { stock_id: s?.id || null, name, part_no: T.str(i.partNo, 60), qty, cost }
  })
}

function quoteItemsFrom(body, shop) {
  const items = Array.isArray(body.items) ? body.items : []
  if (items.length > 100) throw new HttpError(400, 'Teklifte en fazla 100 kalem olabilir.')
  return items.map((i) => {
    const type = i.type === 'parca' ? 'parca' : 'iscilik'
    const qty = T.num(i.qty), price = T.num(i.price)
    if (qty <= 0) throw new HttpError(400, 'Adet sıfırdan büyük olmalıdır.')
    if (price < 0) throw new HttpError(400, 'Fiyat negatif olamaz.')
    if (type === 'parca') {
      const s = own('stock', String(i.stockId || ''), shop)
      return { type, stock_id: s.id, service_id: null, name: s.name, qty, price }
    }
    const name = T.str(i.name, 200)
    if (!name) throw new HttpError(400, 'İşçilik açıklaması zorunludur.')
    const serviceId = i.serviceId ? own('services', String(i.serviceId), shop).id : null
    return { type, stock_id: null, service_id: serviceId, name, qty, price }
  })
}

// =================== Parça siparişleri ===================
// Durumlar: verilecek (tedarikçi henüz seçilmedi / fiyat soruluyor) → siparis (bekleniyor) → kismi → teslim; ya da iptal
export const purchaseRouter = Router()
// Siparişten ödeme kasayı etkiler: kasa yetkisi ister. Diğer işlemler stok yetkisi ister.
purchaseRouter.use((req, res, next) => need(req.path.endsWith('/pay') ? 'kasa.yaz' : 'stok.yaz')(req, res, next))

const poTotal = (items) => round2(items.reduce((a, i) => a + i.qty * i.cost, 0))
const insertPoItems = (shop, poId, items) => {
  for (const i of items) run('INSERT INTO po_items (id, shop_id, po_id, stock_id, name, part_no, qty, cost) VALUES (?,?,?,?,?,?,?,?)', newId(), shop, poId, i.stock_id, i.name, i.part_no, i.qty, i.cost)
}

// Tedarikçi: kayıtlı (supplierId) ya da kayıtsız parçacı (supplierName). İkisi de yoksa sipariş "verilecek" durumunda kalır.
function supplierFrom(body, shop) {
  const supplierId = body.supplierId ? own('suppliers', String(body.supplierId), shop).id : null
  const supplierName = supplierId ? null : T.str(body.supplierName, 120) || null
  return { supplierId, supplierName }
}
const supplierLabel = (po) => (po.supplier_id ? get('SELECT name FROM suppliers WHERE id = ?', po.supplier_id)?.name : po.supplier_name) || 'tedarikçi seçilmedi'
const workOrderOf = (id, shop) => (id ? own('work_orders', String(id), shop).id : null)
const optDate = (v) => (v ? T.date(v) : null)

const getPO = (id, shop) => {
  const po = own('purchase_orders', id, shop)
  if (po.status === 'iptal') throw new HttpError(409, 'İptal edilmiş sipariş değiştirilemez.')
  return po
}

purchaseRouter.post('/', (req, res) => {
  const shop = req.shop
  let id
  tx(() => {
    const items = poItemsFrom(req.body, shop)
    const { supplierId, supplierName } = supplierFrom(req.body, shop)
    const no = nextNo('purchase_orders', shop, 0)
    id = newId()
    const status = supplierId || supplierName ? 'siparis' : 'verilecek'
    run('INSERT INTO purchase_orders (id, shop_id, no, supplier_id, supplier_name, work_order_id, status, created_at, expected_date, due_date, note) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
      id, shop, no, supplierId, supplierName, workOrderOf(req.body.workOrderId, shop), status, localDate(), optDate(req.body.expectedDate), optDate(req.body.dueDate), T.str(req.body.note, 500))
    insertPoItems(shop, id, items)
    audit({ req, action: 'olustur', entity: 'stock', entityId: id, summary: `Parça siparişi #${no} · ${supplierLabel({ supplier_id: supplierId, supplier_name: supplierName })} · ${items.length} parça · ${fmtTL(poTotal(items))}` })
  })
  ok(req, res, 201, { id })
})

purchaseRouter.patch('/:id', (req, res) => {
  const shop = req.shop
  tx(() => {
    const po = getPO(req.params.id, shop)
    const fresh = ['verilecek', 'siparis'].includes(po.status) // henüz parça gelmedi
    const b = req.body
    const sets = {}
    if (b.supplierId !== undefined || b.supplierName !== undefined) {
      const s = supplierFrom(b, shop)
      if (s.supplierId !== po.supplier_id || s.supplierName !== po.supplier_name) {
        if (!fresh) throw new HttpError(409, 'Parçası gelmiş siparişin tedarikçisi değiştirilemez.')
        if (get('SELECT 1 FROM cash WHERE po_id = ?', po.id)) throw new HttpError(409, 'Ödeme yapılmış siparişin tedarikçisi değiştirilemez.')
        sets.supplier_id = s.supplierId
        sets.supplier_name = s.supplierName
        sets.status = s.supplierId || s.supplierName ? 'siparis' : 'verilecek'
      }
    }
    if (b.workOrderId !== undefined) sets.work_order_id = workOrderOf(b.workOrderId, shop)
    if (b.expectedDate !== undefined) sets.expected_date = optDate(b.expectedDate)
    if (b.dueDate !== undefined) sets.due_date = optDate(b.dueDate)
    if (b.note !== undefined) sets.note = T.str(b.note, 500)
    if (Object.keys(sets).length) run(`UPDATE purchase_orders SET ${Object.keys(sets).map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, ...Object.values(sets), po.id)
    if (b.items !== undefined) {
      if (!fresh) throw new HttpError(409, 'Parçası gelmiş siparişin kalemleri değiştirilemez.')
      const items = poItemsFrom(b, shop)
      const { paid } = poBalances(shop)[po.id]
      if (poTotal(items) < paid - 0.005) throw new HttpError(409, `Sipariş tutarı, ödenen ${fmtTL(paid)} tutarının altına düşürülemez.`)
      run('DELETE FROM po_items WHERE po_id = ?', po.id)
      insertPoItems(shop, po.id, items)
    }
    audit({ req, action: 'guncelle', entity: 'stock', entityId: po.id, summary: `Parça siparişi #${po.no} güncellendi` })
  })
  ok(req, res)
})

/**
 * Teslim alma (tamamı ya da bir kısmı). body.items: { [kalemId]: gelen adet }; verilmezse kalan her şey gelir.
 * Stok kartına bağlı parçalar stoğa girer; gelen tutar tedarikçinin hesabına borç yazılır.
 */
purchaseRouter.post('/:id/receive', (req, res) => {
  const shop = req.shop
  tx(() => {
    const po = getPO(req.params.id, shop)
    if (po.status === 'verilecek') throw new HttpError(409, 'Önce tedarikçiyi seçin.')
    if (po.status === 'teslim') throw new HttpError(409, 'Bu siparişin tüm parçaları zaten teslim alındı.')
    const items = all('SELECT id, stock_id, name, qty, cost, received FROM po_items WHERE po_id = ?', po.id)
    const want = req.body.items && typeof req.body.items === 'object' ? req.body.items : null
    let value = 0, count = 0
    for (const i of items) {
      const left = round2(i.qty - i.received)
      const n = want ? Math.min(left, Math.max(0, T.num(want[i.id] ?? 0))) : left
      if (!(n > 0)) continue
      run('UPDATE po_items SET received = received + ? WHERE id = ?', n, i.id)
      if (i.stock_id) {
        run('UPDATE stock SET qty = qty + ? WHERE id = ? AND shop_id = ?', n, i.stock_id, shop)
        if (req.body.updateCost && i.cost > 0) run("UPDATE stock SET buy = ?, sell = CASE WHEN price_mode = 'marj' AND margin IS NOT NULL THEN ROUND(? * (1 + margin / 100.0), 2) ELSE sell END WHERE id = ? AND shop_id = ?", i.cost, i.cost, i.stock_id, shop)
      }
      value += n * i.cost
      count++
    }
    if (!count) throw new HttpError(400, 'Teslim alınacak adet girin.')
    value = round2(value)
    const done = !get('SELECT 1 FROM po_items WHERE po_id = ? AND received < qty - 0.0001', po.id)
    run('UPDATE purchase_orders SET status = ?, received_at = ? WHERE id = ?', done ? 'teslim' : 'kismi', localDate(), po.id)
    if (po.supplier_id && value > 0) {
      run("INSERT INTO cari_moves (id, shop_id, party_type, party_id, date, direction, amount, desc_text, ref_type, ref_id) VALUES (?,?,'supplier',?,?,'credit',?,?,'purchase_order',?)",
        newId(), shop, po.supplier_id, localDate(), value, `Parça siparişi #${po.no}${done ? '' : ' (kısmi teslim)'}`, po.id)
    }
    audit({ req, action: 'guncelle', entity: 'stock', entityId: po.id, summary: `Parça siparişi #${po.no} ${done ? 'teslim alındı' : 'kısmen teslim alındı'} · ${count} parça · ${fmtTL(value)} · ${supplierLabel(po)}` })
  })
  ok(req, res)
})

// Siparişe ödeme: kasadan çıkar, tedarikçinin borcu düşer
purchaseRouter.post('/:id/pay', (req, res) => {
  const shop = req.shop
  tx(() => {
    const po = getPO(req.params.id, shop)
    if (po.status === 'verilecek') throw new HttpError(409, 'Önce tedarikçiyi seçin.')
    const amount = round2(T.num(req.body.amount))
    if (!(amount > 0)) throw new HttpError(400, 'Tutar sıfırdan büyük olmalıdır.')
    const b = poBalances(shop)[po.id]
    if (amount > round2(b.total - b.paid) + 0.005) throw new HttpError(400, `Bu sipariş için en fazla ${fmtTL(Math.max(0, b.total - b.paid))} ödenebilir.`)
    const method = oneOfMethod(req.body.method)
    const date = req.body.date ? T.date(req.body.date) : localDate()
    const who = supplierLabel(po)
    const cashId = newId()
    run("INSERT INTO cash (id, shop_id, date, type, amount, desc_text, category, method, po_id) VALUES (?,?,?,'gider',?,?,'Tedarikçi ödemesi',?,?)",
      cashId, shop, date, amount, `Parça siparişi #${po.no} ödemesi · ${who}`, method, po.id)
    if (po.supplier_id) {
      run("INSERT INTO cari_moves (id, shop_id, party_type, party_id, date, direction, amount, desc_text, ref_type, ref_id, cash_id) VALUES (?,?,'supplier',?,?,'debit',?,?,'purchase_order',?,?)",
        newId(), shop, po.supplier_id, date, amount, `Ödeme · sipariş #${po.no}`, po.id, cashId)
    }
    audit({ req, action: 'olustur', entity: 'stock', entityId: po.id, summary: `Parça siparişi #${po.no} için ödeme · ${who} · ${fmtTL(amount)} · ${PAY_METHODS[method]}` })
  })
  ok(req, res)
})

purchaseRouter.post('/:id/cancel', (req, res) => {
  tx(() => {
    const po = getPO(req.params.id, req.shop)
    if (!['verilecek', 'siparis'].includes(po.status)) throw new HttpError(409, 'Parçası gelmiş sipariş iptal edilemez.')
    if (get('SELECT 1 FROM cash WHERE po_id = ?', po.id)) throw new HttpError(409, 'Ödeme yapılmış sipariş iptal edilemez.')
    run("UPDATE purchase_orders SET status = 'iptal' WHERE id = ?", po.id)
    audit({ req, action: 'sil', entity: 'stock', entityId: po.id, summary: `Parça siparişi #${po.no} iptal edildi` })
  })
  ok(req, res)
})

// =================== Teklifler ===================
export const quotesRouter = Router()
quotesRouter.use(need('isemri.ac'))

const QSTATUS = ['taslak', 'gonderildi', 'onaylandi', 'reddedildi']
const editableQuote = (id, shop) => {
  const q = own('quotes', id, shop)
  if (q.status === 'donusturuldu') throw new HttpError(409, 'İş emrine çevrilmiş teklif değiştirilemez.')
  return q
}
const insertQuoteItems = (shop, quoteId, items) => {
  for (const i of items) run('INSERT INTO quote_items (id, shop_id, quote_id, type, stock_id, service_id, name, qty, price) VALUES (?,?,?,?,?,?,?,?,?)', newId(), shop, quoteId, i.type, i.stock_id, i.service_id, i.name, i.qty, i.price)
}
const quoteTotal = (q, items) => woTotals({ items, discount: q.discount, kdvRate: q.kdv_rate }).total

function checkVehicle(customerId, vehicleId, shop) {
  if (!vehicleId) return null
  const v = own('vehicles', String(vehicleId), shop)
  if (v.customer_id !== customerId) throw new HttpError(400, 'Araç bu müşteriye ait değil.')
  return v.id
}

quotesRouter.post('/', (req, res) => {
  const shop = req.shop
  let id
  tx(() => {
    const c = own('customers', String(req.body.customerId || ''), shop)
    const vehicleId = checkVehicle(c.id, req.body.vehicleId, shop)
    const items = quoteItemsFrom(req.body, shop)
    const no = nextNo('quotes', shop, 0)
    const { kdvRate } = getConfigKey(shop, 'muhasebe')
    const discount = Math.max(0, T.num(req.body.discount || 0))
    if (discount > items.reduce((a, i) => a + i.qty * i.price, 0)) throw new HttpError(400, 'İskonto ara toplamı aşamaz.')
    id = newId()
    run('INSERT INTO quotes (id, shop_id, no, customer_id, vehicle_id, created_at, valid_until, status, note, kdv_rate, discount) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
      id, shop, no, c.id, vehicleId, localDate(), req.body.validUntil ? T.date(req.body.validUntil) : null, 'taslak', T.str(req.body.note, 1000), kdvRate, discount)
    insertQuoteItems(shop, id, items)
    audit({ req, action: 'olustur', entity: 'customers', entityId: c.id, summary: `Teklif #${no} hazırlandı · ${c.name} · ${fmtTL(quoteTotal({ discount, kdv_rate: kdvRate }, items))}` })
  })
  ok(req, res, 201, { id })
})

quotesRouter.patch('/:id', (req, res) => {
  const shop = req.shop
  tx(() => {
    const q = editableQuote(req.params.id, shop)
    const sets = {}
    if (req.body.vehicleId !== undefined) sets.vehicle_id = checkVehicle(q.customer_id, req.body.vehicleId, shop)
    if (req.body.validUntil !== undefined) sets.valid_until = req.body.validUntil ? T.date(req.body.validUntil) : null
    if (req.body.note !== undefined) sets.note = T.str(req.body.note, 1000)
    if (req.body.discount !== undefined) sets.discount = Math.max(0, T.num(req.body.discount || 0))
    if (req.body.status !== undefined) {
      if (!QSTATUS.includes(req.body.status)) throw new HttpError(400, 'Geçersiz teklif durumu.')
      sets.status = req.body.status
      if (['onaylandi', 'reddedildi'].includes(req.body.status)) sets.decided_at = new Date().toISOString()
    }
    if (Object.keys(sets).length) run(`UPDATE quotes SET ${Object.keys(sets).map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, ...Object.values(sets), q.id)
    if (req.body.items !== undefined) {
      const items = quoteItemsFrom(req.body, shop)
      run('DELETE FROM quote_items WHERE quote_id = ?', q.id)
      insertQuoteItems(shop, q.id, items)
    }
    const items = all('SELECT qty, price FROM quote_items WHERE quote_id = ?', q.id)
    const d = get('SELECT discount, kdv_rate FROM quotes WHERE id = ?', q.id)
    if (d.discount > items.reduce((a, i) => a + i.qty * i.price, 0)) throw new HttpError(400, 'İskonto ara toplamı aşamaz.')
    const what = sets.status ? `durumu: ${sets.status}` : 'güncellendi'
    audit({ req, action: 'guncelle', entity: 'customers', entityId: q.customer_id, summary: `Teklif #${q.no} ${what}` })
  })
  ok(req, res)
})

quotesRouter.delete('/:id', (req, res) => {
  tx(() => {
    const q = editableQuote(req.params.id, req.shop)
    run('DELETE FROM quotes WHERE id = ?', q.id)
    audit({ req, action: 'sil', entity: 'customers', entityId: q.customer_id, summary: `Teklif #${q.no} silindi` })
  })
  ok(req, res)
})

// Teklifi iş emrine çevirir: kalemler aktarılır, parçalar şimdi stoktan düşer
quotesRouter.post('/:id/convert', (req, res) => {
  const shop = req.shop
  let woId
  tx(() => {
    const q = editableQuote(req.params.id, shop)
    if (q.status === 'reddedildi') throw new HttpError(409, 'Reddedilmiş teklif iş emrine çevrilemez.')
    if (!q.vehicle_id) throw new HttpError(400, 'İş emri için teklife araç seçilmelidir.')
    const items = all('SELECT * FROM quote_items WHERE quote_id = ? ORDER BY rowid', q.id)
    if (!items.length) throw new HttpError(400, 'Kalemi olmayan teklif iş emrine çevrilemez.')
    const v = get('SELECT km FROM vehicles WHERE id = ?', q.vehicle_id)
    const no = (get('SELECT MAX(no) AS m FROM work_orders WHERE shop_id = ?', shop).m || 1000) + 1
    woId = newId()
    const complaint = `Teklif #${q.no}${q.note ? ` · ${q.note}` : ''}`.slice(0, 1000)
    run('INSERT INTO work_orders (id, shop_id, no, customer_id, vehicle_id, complaint, km, status, created_at, paid, kdv_rate, discount, approved_at) VALUES (?,?,?,?,?,?,?,?,?,0,?,?,?)',
      woId, shop, no, q.customer_id, q.vehicle_id, complaint, v?.km ?? null, 'bekliyor', localDate(), q.kdv_rate, q.discount, q.status === 'onaylandi' ? q.decided_at : null)
    for (const i of items) {
      // Parça stokta yoksa (silinmiş) işçilik gibi aktarılır
      const stockOk = i.stock_id && get('SELECT 1 FROM stock WHERE id = ? AND shop_id = ?', i.stock_id, shop)
      if (stockOk) run('UPDATE stock SET qty = qty - ? WHERE id = ?', i.qty, i.stock_id)
      run('INSERT INTO wo_items (id, shop_id, work_order_id, type, stock_id, service_id, name, qty, price) VALUES (?,?,?,?,?,?,?,?,?)',
        newId(), shop, woId, stockOk ? 'parca' : i.type === 'parca' ? 'iscilik' : i.type, stockOk ? i.stock_id : null, i.service_id, i.name, i.qty, i.price)
    }
    run("UPDATE quotes SET status = 'donusturuldu', work_order_id = ? WHERE id = ?", woId, q.id)
    audit({ req, action: 'olustur', entity: 'work_orders', entityId: woId, summary: `İş emri açıldı: #${no} · ${fmtValue('work_orders', 'vehicle_id', q.vehicle_id)} · kaynak: teklif #${q.no}${q.status === 'onaylandi' ? ' (müşteri onaylı)' : ''}` })
  })
  ok(req, res, 201, { id: woId })
})

// =================== Cari ===================
export const cariRouter = Router()
cariRouter.use(need('cari'))

const party = (type, id, shop) => {
  if (type === 'customer') return own('customers', String(id || ''), shop)
  if (type === 'supplier') return own('suppliers', String(id || ''), shop)
  throw new HttpError(400, 'Geçersiz cari türü.')
}

/**
 * Cari hareket. Bakiye = debit − credit (müşteride >0: bize borçlu; tedarikçide <0: biz borçluyuz).
 *  Müşteri:    tahsilat → müşteriden para alındı (credit), kasaya gelir girer
 *              borc     → müşteriye borç yazıldı (debit), kasaya dokunmaz (veresiye, açılış borcu)
 *  Tedarikçi:  odeme    → tedarikçiye para ödendi (debit), kasadan gider çıkar
 *              borc     → tedarikçiye borçlandık (credit), kasaya dokunmaz (açılış borcu)
 */
const KINDS = {
  customer: {
    tahsilat: { direction: 'credit', cash: 'gelir', category: 'Cari tahsilat', label: 'tahsilat alındı' },
    borc: { direction: 'debit', label: 'borç yazıldı' },
  },
  supplier: {
    odeme: { direction: 'debit', cash: 'gider', category: 'Tedarikçi ödemesi', label: 'ödeme yapıldı' },
    borc: { direction: 'credit', label: 'borç eklendi' },
  },
}

cariRouter.post('/moves', (req, res) => {
  const shop = req.shop
  tx(() => {
    const type = req.body.partyType
    const p = party(type, req.body.partyId, shop)
    const k = KINDS[type][req.body.kind]
    if (!k) throw new HttpError(400, 'Geçersiz hareket türü.')
    if (k.cash && !can(req.user.role, 'kasa.yaz')) throw new HttpError(403, 'Kasaya işlem yapma yetkiniz yok.')
    const amount = round2(T.num(req.body.amount))
    if (!(amount > 0)) throw new HttpError(400, 'Tutar sıfırdan büyük olmalıdır.')
    const date = req.body.date ? T.date(req.body.date) : localDate()
    const desc = T.str(req.body.desc, 200) || (k.cash ? (type === 'customer' ? 'Tahsilat' : 'Ödeme') : 'Borç')
    let cashId = null, method = null
    if (k.cash) {
      method = oneOfMethod(req.body.method)
      cashId = newId()
      run('INSERT INTO cash (id, shop_id, date, type, amount, desc_text, category, method) VALUES (?,?,?,?,?,?,?,?)', cashId, shop, date, k.cash, amount, `${desc} · ${p.name}`, k.category, method)
    }
    run('INSERT INTO cari_moves (id, shop_id, party_type, party_id, date, direction, amount, desc_text, ref_type, cash_id) VALUES (?,?,?,?,?,?,?,?,?,?)',
      newId(), shop, type, p.id, date, k.direction, amount, desc, 'manual', cashId)
    audit({ req, action: req.body.kind === 'tahsilat' ? 'tahsilat' : 'olustur', entity: type === 'customer' ? 'customers' : 'shop', entityId: p.id, summary: `Cari: ${p.name} · ${k.label} · ${fmtTL(amount)}${method ? ` · ${PAY_METHODS[method]}` : ''}` })
  })
  ok(req, res, 201)
})

// Elle girilen hatalı hareket silinebilir (bağlı kasa kaydıyla birlikte). İş emri ve sipariş kayıtları silinemez.
cariRouter.delete('/moves/:id', (req, res) => {
  const shop = req.shop
  tx(() => {
    const m = own('cari_moves', req.params.id, shop)
    if (m.ref_type !== 'manual') throw new HttpError(409, 'İş emri veya sipariş kaynaklı hareket buradan silinemez.')
    if (m.cash_id && !can(req.user.role, 'kasa.yaz')) throw new HttpError(403, 'Kasaya işlem yapma yetkiniz yok.')
    const p = party(m.party_type, m.party_id, shop)
    run('DELETE FROM cari_moves WHERE id = ?', m.id)
    if (m.cash_id) run('DELETE FROM cash WHERE id = ? AND shop_id = ?', m.cash_id, shop)
    audit({ req, action: 'sil', entity: m.party_type === 'customer' ? 'customers' : 'shop', entityId: p.id, summary: `Cari: ${p.name} · hareket silindi · ${m.desc_text} · ${fmtTL(m.amount)}${m.cash_id ? ' (kasa kaydı da silindi)' : ''}` })
  })
  ok(req, res)
})
