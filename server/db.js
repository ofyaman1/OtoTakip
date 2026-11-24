import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { randomBytes } from 'node:crypto'

export const DB_PATH = resolve(process.env.DB_PATH || 'data/ototakip.db')
mkdirSync(dirname(DB_PATH), { recursive: true })

export const db = new DatabaseSync(DB_PATH)
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;')

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT
);
CREATE TABLE IF NOT EXISTS vehicles (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customers(id),
  plate TEXT NOT NULL,
  plate_key TEXT NOT NULL,
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  year INTEGER,
  km INTEGER,
  UNIQUE (shop_id, plate_key)
);
CREATE TABLE IF NOT EXISTS stock (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  qty REAL NOT NULL DEFAULT 0,
  min REAL NOT NULL DEFAULT 0,
  buy REAL NOT NULL DEFAULT 0,
  sell REAL NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS work_orders (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  no INTEGER NOT NULL,
  customer_id TEXT NOT NULL REFERENCES customers(id),
  vehicle_id TEXT NOT NULL REFERENCES vehicles(id),
  complaint TEXT NOT NULL,
  km INTEGER,
  status TEXT NOT NULL DEFAULT 'bekliyor',
  created_at TEXT NOT NULL,
  paid INTEGER NOT NULL DEFAULT 0,
  UNIQUE (shop_id, no)
);
CREATE TABLE IF NOT EXISTS wo_items (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  work_order_id TEXT NOT NULL REFERENCES work_orders(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  stock_id TEXT REFERENCES stock(id),
  name TEXT NOT NULL,
  qty REAL NOT NULL,
  price REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS appointments (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  customer_id TEXT NOT NULL REFERENCES customers(id),
  vehicle_id TEXT NOT NULL REFERENCES vehicles(id),
  note TEXT,
  status TEXT NOT NULL DEFAULT 'bekliyor'
);
CREATE TABLE IF NOT EXISTS cash (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  type TEXT NOT NULL,
  amount REAL NOT NULL,
  desc_text TEXT NOT NULL,
  work_order_id TEXT REFERENCES work_orders(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_customers_shop ON customers(shop_id);
CREATE INDEX IF NOT EXISTS idx_vehicles_shop ON vehicles(shop_id);
CREATE INDEX IF NOT EXISTS idx_stock_shop ON stock(shop_id);
CREATE INDEX IF NOT EXISTS idx_wo_shop ON work_orders(shop_id);
CREATE INDEX IF NOT EXISTS idx_items_wo ON wo_items(work_order_id);
CREATE INDEX IF NOT EXISTS idx_appt_shop_date ON appointments(shop_id, date);
CREATE INDEX IF NOT EXISTS idx_cash_shop_date ON cash(shop_id, date);
`)

// ---- Göçler (mevcut veritabanlarını yeni şemaya taşır) ----
const hasCol = (table, col) => db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === col)

// v2: personel ve roller. Servis kimliği (shop_id) = servisi açan yöneticinin kullanıcı id'si.
if (!hasCol('users', 'role')) {
  db.exec(`
    ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'yonetici';
    ALTER TABLE users ADD COLUMN shop_id TEXT;
    ALTER TABLE users ADD COLUMN active INTEGER NOT NULL DEFAULT 1;
    UPDATE users SET shop_id = id WHERE shop_id IS NULL;
    CREATE INDEX IF NOT EXISTS idx_users_shop ON users(shop_id);
  `)
}
if (!hasCol('work_orders', 'assigned_to')) {
  db.exec('ALTER TABLE work_orders ADD COLUMN assigned_to TEXT REFERENCES users(id)')
}

// v3: işlem geçmişi. Kayıtlar yalnızca eklenir; güncelleme/silme yolu yoktur.
// Kullanıcı adı ve rolü o anki haliyle saklanır (sonradan değişse de geçmiş doğru kalır).
db.exec(`
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  at TEXT NOT NULL,
  user_id TEXT,
  user_name TEXT,
  user_role TEXT,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT,
  summary TEXT NOT NULL,
  changes TEXT,
  ip TEXT
);
CREATE INDEX IF NOT EXISTS idx_audit_shop ON audit_log(shop_id, id);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_log(shop_id, entity, entity_id);
`)

// v4: müşteri portalı. Her müşteriye tahmin edilemez, iptal edilebilir bir bağlantı anahtarı verilir.
if (!hasCol('customers', 'portal_token')) {
  db.exec(`
    ALTER TABLE customers ADD COLUMN portal_token TEXT;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_portal ON customers(portal_token) WHERE portal_token IS NOT NULL;
  `)
}
if (!hasCol('work_orders', 'approved_at')) {
  db.exec('ALTER TABLE work_orders ADD COLUMN approved_at TEXT')
}

// v5: servis bilgileri (iletişim, adres, vergi bilgisi, belge notu). Servis adı users.shop_name'de kalır.
db.exec(`
CREATE TABLE IF NOT EXISTS shop_settings (
  shop_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  phone TEXT, whatsapp TEXT, email TEXT,
  address TEXT, city TEXT, hours TEXT,
  tax_office TEXT, tax_no TEXT, footer_note TEXT
);
`)

// v6: servis logosu. Veritabanında saklanır (yedeklemede tek dosya yeterli olsun diye).
db.exec(`
CREATE TABLE IF NOT EXISTS shop_logos (
  shop_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  mime TEXT NOT NULL,
  data BLOB NOT NULL,
  updated_at INTEGER NOT NULL
);
`)

// v7: ayarlar merkezi, hizmet kataloğu, mesaj geçmişi, İK, araç kabul tutanağı, iki adımlı doğrulama
const addCol = (table, col, def) => { if (!hasCol(table, col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`) }
db.exec(`
CREATE TABLE IF NOT EXISTS shop_config (
  shop_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  PRIMARY KEY (shop_id, key)
);
CREATE TABLE IF NOT EXISTS services (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  interval_days INTEGER,
  remind_days INTEGER NOT NULL DEFAULT 7,
  price REAL,
  active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS message_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  at TEXT NOT NULL,
  user_id TEXT,
  customer_id TEXT,
  kind TEXT NOT NULL,
  text TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS attendance (
  shop_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  status TEXT NOT NULL,
  PRIMARY KEY (user_id, date)
);
CREATE INDEX IF NOT EXISTS idx_services_shop ON services(shop_id);
CREATE INDEX IF NOT EXISTS idx_msglog_shop ON message_log(shop_id, id);
CREATE INDEX IF NOT EXISTS idx_att_shop ON attendance(shop_id, date);
`)
addCol('work_orders', 'kdv_rate', 'REAL NOT NULL DEFAULT 20')
addCol('work_orders', 'discount', 'REAL NOT NULL DEFAULT 0')
addCol('work_orders', 'intake', 'TEXT')
addCol('wo_items', 'service_id', 'TEXT')
addCol('customers', 'address', 'TEXT')
addCol('customers', 'tax_no', 'TEXT')
addCol('customers', 'note', 'TEXT')
addCol('vehicles', 'vin', 'TEXT')
addCol('vehicles', 'engine_no', 'TEXT')
addCol('vehicles', 'fuel', 'TEXT')
addCol('vehicles', 'color', 'TEXT')
addCol('vehicles', 'variant', 'TEXT') // ör. "1.6 TDI Comfortline"
addCol('vehicles', 'engine', 'TEXT') // motor tanımı, ör. "1.6 TDI" (motor seri no'su engine_no'dadır)
addCol('vehicles', 'gear', 'TEXT') // vites tipi
addCol('vehicles', 'note', 'TEXT')
addCol('users', 'phone', 'TEXT')
addCol('users', 'salary', 'REAL')
addCol('users', 'hire_date', 'TEXT')
addCol('users', 'totp_secret', 'TEXT')
addCol('users', 'totp_enabled', 'INTEGER NOT NULL DEFAULT 0')
addCol('users', 'recovery_codes', 'TEXT')
addCol('users', 'totp_last_step', 'INTEGER') // aynı kodun ikinci kez kullanılmasını engeller

// v8: tedarikçiler, parça siparişleri, teklifler, cari hesap hareketleri, gelir/gider kategorisi
db.exec(`
CREATE TABLE IF NOT EXISTS suppliers (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL, phone TEXT, email TEXT, address TEXT, tax_no TEXT, note TEXT
);
CREATE TABLE IF NOT EXISTS purchase_orders (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  no INTEGER NOT NULL,
  supplier_id TEXT REFERENCES suppliers(id),
  status TEXT NOT NULL DEFAULT 'siparis',
  created_at TEXT NOT NULL,
  expected_date TEXT,
  received_at TEXT,
  note TEXT,
  UNIQUE (shop_id, no)
);
CREATE TABLE IF NOT EXISTS po_items (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  po_id TEXT NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  stock_id TEXT REFERENCES stock(id),
  name TEXT NOT NULL,
  qty REAL NOT NULL,
  cost REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS quotes (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  no INTEGER NOT NULL,
  customer_id TEXT NOT NULL REFERENCES customers(id),
  vehicle_id TEXT REFERENCES vehicles(id),
  created_at TEXT NOT NULL,
  valid_until TEXT,
  status TEXT NOT NULL DEFAULT 'taslak',
  note TEXT,
  kdv_rate REAL NOT NULL DEFAULT 20,
  discount REAL NOT NULL DEFAULT 0,
  decided_at TEXT,
  work_order_id TEXT,
  UNIQUE (shop_id, no)
);
CREATE TABLE IF NOT EXISTS quote_items (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  quote_id TEXT NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  stock_id TEXT,
  service_id TEXT,
  name TEXT NOT NULL,
  qty REAL NOT NULL,
  price REAL NOT NULL
);
-- Cari: debit = karşı taraf bize borçlanır, credit = alacaklanır. Bakiye = debit − credit
-- (>0 karşı taraf bize borçlu, <0 biz ona borçluyuz)
CREATE TABLE IF NOT EXISTS cari_moves (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  party_type TEXT NOT NULL,
  party_id TEXT NOT NULL,
  date TEXT NOT NULL,
  direction TEXT NOT NULL,
  amount REAL NOT NULL,
  desc_text TEXT NOT NULL,
  ref_type TEXT,
  ref_id TEXT,
  cash_id TEXT
);
CREATE INDEX IF NOT EXISTS idx_po_shop ON purchase_orders(shop_id);
CREATE INDEX IF NOT EXISTS idx_quotes_shop ON quotes(shop_id);
CREATE INDEX IF NOT EXISTS idx_cari_party ON cari_moves(shop_id, party_type, party_id);
`)
addCol('cash', 'category', 'TEXT')
addCol('work_orders', 'on_account', 'INTEGER NOT NULL DEFAULT 0')

// v9: platform yönetimi. Platform yöneticileri servis kullanıcılarından tamamen ayrıdır
// (ayrı tablo, ayrı oturum çerezi). Her servisin bir abonelik kaydı vardır.
db.exec(`
CREATE TABLE IF NOT EXISTS platform_admins (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash TEXT PRIMARY KEY,
  admin_id TEXT NOT NULL REFERENCES platform_admins(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS shop_billing (
  shop_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  plan TEXT NOT NULL DEFAULT 'deneme',
  ends_at TEXT NOT NULL,
  suspended INTEGER NOT NULL DEFAULT 0,
  suspend_reason TEXT,
  note TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS admin_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  admin_id TEXT,
  admin_name TEXT,
  shop_id TEXT,
  shop_name TEXT,
  action TEXT NOT NULL,
  summary TEXT NOT NULL,
  ip TEXT
);
`)
// v10: tek paket + dönem (aylık/yıllık/2 yıllık). price: servisle anlaşılan dönem fiyatı (boşsa liste fiyatı).
// Fiyat listesi platform_settings'te (key = 'pricing') JSON olarak tutulur.
db.exec('CREATE TABLE IF NOT EXISTS platform_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)')
addCol('shop_billing', 'period', 'TEXT')
addCol('shop_billing', 'price', 'REAL')
db.exec("UPDATE shop_billing SET plan = 'tam', period = COALESCE(period, 'aylik') WHERE plan IN ('baslangic', 'profesyonel', 'kurumsal')")

// v11: e-posta doğrulama ve şifre sıfırlama. Bağlantı anahtarının kendisi saklanmaz, yalnızca sha256 özeti.
db.exec(`
CREATE TABLE IF NOT EXISTS auth_tokens (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,           -- 'reset' | 'verify'
  email TEXT NOT NULL,          -- gönderildiği adres (doğrulama, adres değişince geçersiz kalır)
  expires_at INTEGER NOT NULL,
  used_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_auth_tokens_user ON auth_tokens(user_id, kind);
`)
if (!hasCol('users', 'email_verified_at')) {
  // Mevcut hesaplar doğrulanmış sayılır (sonradan uyarı göstermemek için); yeni hesaplar doğrulama ister
  db.exec("ALTER TABLE users ADD COLUMN email_verified_at TEXT; UPDATE users SET email_verified_at = datetime('now');")
}
addCol('shop_billing', 'trial_reminded_at', 'TEXT')

// v12: tanıtım sayfası içeriği (platform_settings 'site'), yasal metinler ('legal'), site görselleri ve sözleşme onayı
db.exec(`
CREATE TABLE IF NOT EXISTS site_assets (
  id TEXT PRIMARY KEY,
  mime TEXT NOT NULL,
  data BLOB NOT NULL,
  created_at INTEGER NOT NULL
);
`)
addCol('users', 'terms_accepted_at', 'TEXT') // kayıtta Kullanım Koşulları + Mesafeli Satış onayı
addCol('users', 'terms_version', 'TEXT') // onaylanan metin sürümleri, ör. "kosullar:v1,mesafeli:v1,kvkk:v1"

// v13: müşteri portalına telefon + şifreyle giriş. Portal oturumları servis kullanıcılarınınkinden ayrıdır.
addCol('customers', 'portal_password_hash', 'TEXT')
addCol('customers', 'portal_password_set_at', 'TEXT')
addCol('users', 'shop_code', 'TEXT') // servis kodu (yalnızca servis sahibinin satırında); aynı telefon birden çok serviste kayıtlıysa girişte istenir
db.exec(`
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_shop_code ON users(shop_code) WHERE shop_code IS NOT NULL;
CREATE TABLE IF NOT EXISTS portal_sessions (
  token_hash TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  shop_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_portal_sessions_customer ON portal_sessions(customer_id);
`)

// v14: sade stok ve finans.
//  - Kasa kayıtlarında ödeme türü (nakit / kart / havale) ve ilgili parça siparişi
//  - Parça kartında marka, birim, tedarikçi, not, satış fiyatı belirleme (sabit / kâr marjı)
//  - Tedarikçide yetkili kişi
//  - Parça siparişinde iş emri bağlantısı, kayıtsız parçacı adı, ödeme vadesi, parça no, kısmi teslim
addCol('cash', 'method', 'TEXT')
addCol('cash', 'po_id', 'TEXT')
db.exec("UPDATE cash SET method = 'nakit' WHERE method IS NULL AND type = 'gelir'")
addCol('stock', 'brand', 'TEXT')
addCol('stock', 'unit', "TEXT NOT NULL DEFAULT 'Adet'")
addCol('stock', 'supplier_id', 'TEXT')
addCol('stock', 'note', 'TEXT')
addCol('stock', 'price_mode', "TEXT NOT NULL DEFAULT 'sabit'")
addCol('stock', 'margin', 'REAL')
addCol('suppliers', 'contact', 'TEXT')
addCol('purchase_orders', 'work_order_id', 'TEXT')
addCol('purchase_orders', 'supplier_name', 'TEXT')
addCol('purchase_orders', 'due_date', 'TEXT')
addCol('po_items', 'part_no', 'TEXT')
if (!hasCol('po_items', 'received')) {
  db.exec('ALTER TABLE po_items ADD COLUMN received REAL NOT NULL DEFAULT 0')
  db.exec("UPDATE po_items SET received = qty WHERE po_id IN (SELECT id FROM purchase_orders WHERE status = 'teslim')")
}

// v15: platform yöneticisinde iki adımlı doğrulama
addCol('platform_admins', 'totp_secret', 'TEXT')
addCol('platform_admins', 'totp_enabled', 'INTEGER NOT NULL DEFAULT 0')
addCol('platform_admins', 'totp_last_step', 'INTEGER')
addCol('platform_admins', 'recovery_codes', 'TEXT')

// v16: servise özel özellikler (yalnızca varsayılandan farklı olanlar)
db.exec(`CREATE TABLE IF NOT EXISTS shop_features (
  shop_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  enabled INTEGER NOT NULL,
  PRIMARY KEY (shop_id, key)
)`)

// Abonelik kaydı olmayan mevcut servislere deneme süresi tanımlanır
db.exec(`INSERT INTO shop_billing (shop_id, plan, ends_at)
  SELECT id, 'deneme', date('now', '+14 days') FROM users WHERE id = shop_id AND id NOT IN (SELECT shop_id FROM shop_billing)`)

export const newId = () => randomBytes(9).toString('base64url')

// Hata fırlatılırsa geri alınan işlem (transaction)
export function tx(fn) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const r = fn()
    db.exec('COMMIT')
    return r
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}

export const all = (sql, ...p) => db.prepare(sql).all(...p)
export const get = (sql, ...p) => db.prepare(sql).get(...p)
export const run = (sql, ...p) => db.prepare(sql).run(...p)
