import { get, run } from './db.js'
import { APPT_STATUS, WO_STATUS, fmtTL } from '../src/utils.js'
import { ROLES } from '../src/roles.js'

// Kayıt türleri (entity) ve Türkçe adları
export const ENTITIES = {
  customers: 'Müşteri',
  vehicles: 'Araç',
  stock: 'Stok',
  appointments: 'Randevu',
  cash: 'Kasa',
  work_orders: 'İş Emri',
  users: 'Personel',
  services: 'Hizmet',
  auth: 'Oturum',
  shop: 'Servis',
}

// Sütun -> görünen alan adı
const LABELS = {
  name: 'Ad', phone: 'Telefon', email: 'E-posta',
  customer_id: 'Müşteri', vehicle_id: 'Araç', plate: 'Plaka', brand: 'Marka', model: 'Model', year: 'Yıl', km: 'KM',
  code: 'Kod', qty: 'Miktar', min: 'Min. stok', buy: 'Alış fiyatı', sell: 'Satış fiyatı',
  date: 'Tarih', time: 'Saat', note: 'Not', status: 'Durum',
  type: 'Tür', amount: 'Tutar', desc_text: 'Açıklama',
  complaint: 'Şikâyet', assigned_to: 'Usta', role: 'Rol', active: 'Hesap',
  shop_name: 'Servis adı', whatsapp: 'WhatsApp', address: 'Adres', city: 'Şehir', hours: 'Çalışma saatleri',
  tax_office: 'Vergi dairesi', tax_no: 'Vergi no', footer_note: 'Belge notu',
  vin: 'Şasi no', engine_no: 'Motor no', fuel: 'Yakıt', color: 'Renk',
  variant: 'Varyant', engine: 'Motor', gear: 'Vites',
  interval_days: 'Aralık (gün)', remind_days: 'Hatırlatma (gün önce)', price: 'Fiyat', discount: 'İskonto',
  salary: 'Maaş', hire_date: 'İşe giriş',
  unit: 'Birim', price_mode: 'Satış fiyatı belirleme', margin: 'Kâr marjı (%)', supplier_id: 'Tedarikçi',
  contact: 'Yetkili', method: 'Ödeme türü', category: 'Kategori',
}

const MONEY = new Set(['buy', 'sell', 'amount', 'price', 'discount', 'salary'])

// Değeri okunabilir metne çevirir (kimlikler isimlere dönüştürülür)
export function fmtValue(entity, col, v) {
  if (v === null || v === undefined || v === '') return '—'
  if (MONEY.has(col)) return fmtTL(v)
  if (col === 'status') return (entity === 'appointments' ? APPT_STATUS : WO_STATUS)[v]?.label || v
  if (col === 'role') return ROLES[v]?.label || v
  if (col === 'active') return v ? 'Aktif' : 'Pasif'
  if (col === 'type') return v === 'gelir' ? 'Gelir' : v === 'gider' ? 'Gider' : v
  if (col === 'customer_id') return get('SELECT name FROM customers WHERE id = ?', v)?.name || '(silinmiş)'
  if (col === 'vehicle_id') return get('SELECT plate FROM vehicles WHERE id = ?', v)?.plate || '(silinmiş)'
  if (col === 'assigned_to') return get('SELECT name FROM users WHERE id = ?', v)?.name || '(bilinmiyor)'
  if (col === 'supplier_id') return get('SELECT name FROM suppliers WHERE id = ?', v)?.name || '(silinmiş)'
  if (col === 'price_mode') return v === 'marj' ? 'Kâr marjı' : 'Sabit fiyat'
  if (col === 'method') return { nakit: 'Nakit', kart: 'Kart', havale: 'Havale / EFT' }[v] || v
  if (col === 'km' || col === 'qty' || col === 'min') return Number(v).toLocaleString('tr-TR')
  return String(v)
}

// Kaydın kısa tanımı (özet metinlerinde kullanılır)
export function describe(entity, row) {
  if (!row) return ''
  switch (entity) {
    case 'customers': return row.name
    case 'vehicles': return `${row.plate} (${row.brand} ${row.model})`
    case 'stock': return row.code ? `${row.name} [${row.code}]` : row.name
    case 'appointments': return `${row.date} ${row.time} · ${fmtValue('appointments', 'vehicle_id', row.vehicle_id)}`
    case 'cash': return `${fmtValue('cash', 'type', row.type)} ${fmtTL(row.amount)} · ${row.desc_text}`
    case 'work_orders': return `#${row.no} · ${fmtValue('work_orders', 'vehicle_id', row.vehicle_id)}`
    case 'users': return `${row.name} (${ROLES[row.role]?.label || row.role})`
    case 'services': return row.name
    default: return ''
  }
}

// İki satır arasındaki değişen alanlar
export function diff(entity, before, after, cols = Object.keys(LABELS)) {
  const out = []
  for (const c of cols) {
    if (!(c in after) || !LABELS[c]) continue
    const a = before?.[c] ?? null
    const b = after[c] ?? null
    // null, undefined ve boş metin aynı kabul edilir (boş alan)
    if (String(a ?? '') !== String(b ?? '')) out.push({ field: LABELS[c], from: fmtValue(entity, c, a), to: fmtValue(entity, c, b) })
  }
  return out
}

/**
 * Geçmişe bir kayıt ekler. Çağıran transaction içindeyse onunla birlikte geri alınır.
 * actor: işlemi yapan kullanıcı satırı (users tablosundan); req verilirse req.user kullanılır.
 */
export function audit({ req, actor = req?.user, shopId = req?.shop ?? actor?.shop_id, action, entity, entityId = null, summary, changes = null }) {
  run(
    'INSERT INTO audit_log (shop_id, at, user_id, user_name, user_role, action, entity, entity_id, summary, changes, ip) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
    shopId, new Date().toISOString(), actor?.id ?? null, actor?.name ?? null, actor?.role ?? null,
    action, entity, entityId, summary, changes && changes.length ? JSON.stringify(changes) : null, req?.ip ?? null,
  )
}
