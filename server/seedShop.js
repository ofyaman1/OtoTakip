import { seed } from '../src/seed.js'
import { newId, run } from './db.js'

const plateKey = (p) => p.toUpperCase().replace(/\s/g, '')

// Demo verisini bir servise yükler. Seed'deki sabit id'ler her servis için yeniden üretilir.
// Çağıran taraf transaction içinde çağırmalıdır.
export function seedShop(shopId) {
  const d = seed()
  const ids = new Map()
  const id = (old) => {
    if (old == null) return null
    if (!ids.has(old)) ids.set(old, newId())
    return ids.get(old)
  }

  for (const c of d.customers) run('INSERT INTO customers (id, shop_id, name, phone, email) VALUES (?,?,?,?,?)', id(c.id), shopId, c.name, c.phone, c.email || null)
  for (const v of d.vehicles)
    run('INSERT INTO vehicles (id, shop_id, customer_id, plate, plate_key, brand, model, year, km) VALUES (?,?,?,?,?,?,?,?,?)',
      id(v.id), shopId, id(v.customerId), v.plate, plateKey(v.plate), v.brand, v.model, v.year, v.km)
  for (const s of d.stock)
    run('INSERT INTO stock (id, shop_id, code, name, qty, min, buy, sell) VALUES (?,?,?,?,?,?,?,?)', id(s.id), shopId, s.code, s.name, s.qty, s.min, s.buy, s.sell)
  for (const w of d.workOrders) {
    run('INSERT INTO work_orders (id, shop_id, no, customer_id, vehicle_id, complaint, km, status, created_at, paid) VALUES (?,?,?,?,?,?,?,?,?,?)',
      id(w.id), shopId, w.no, id(w.customerId), id(w.vehicleId), w.complaint, w.km, w.status, w.createdAt, w.paid ? 1 : 0)
    for (const i of w.items)
      run('INSERT INTO wo_items (id, shop_id, work_order_id, type, stock_id, name, qty, price) VALUES (?,?,?,?,?,?,?,?)',
        newId(), shopId, id(w.id), i.type, id(i.stockId), i.name, i.qty, i.price)
  }
  for (const a of d.appointments)
    run('INSERT INTO appointments (id, shop_id, date, time, customer_id, vehicle_id, note, status) VALUES (?,?,?,?,?,?,?,?)',
      id(a.id), shopId, a.date, a.time, id(a.customerId), id(a.vehicleId), a.note, a.status)
  for (const k of d.cash)
    run('INSERT INTO cash (id, shop_id, date, type, amount, desc_text, work_order_id) VALUES (?,?,?,?,?,?,?)',
      id(k.id), shopId, k.date, k.type, k.amount, k.desc, id(k.workOrderId))
}

// Servisin tüm iş verisini siler (kullanıcı hesabı kalır)
export function clearShop(shopId) {
  for (const t of ['cash', 'wo_items', 'appointments', 'work_orders', 'vehicles', 'stock', 'customers']) run(`DELETE FROM ${t} WHERE shop_id = ?`, shopId)
}
