// Servis ayarları: varsayılanlar ve yardımcılar. Sunucu ve arayüz bu dosyayı birlikte kullanır.

// ---------- Durum renkleri (Tailwind sınıfları sabit yazılmalı ki derlemede bulunsun) ----------
export const COLORS = {
  gri: { label: 'Gri', cls: 'bg-zinc-700/40 text-zinc-300 ring-zinc-600/50', dot: 'bg-zinc-500', hex: '#71717a' },
  mavi: { label: 'Mavi', cls: 'bg-sky-500/10 text-sky-400 ring-sky-500/30', dot: 'bg-sky-500', hex: '#0ea5e9' },
  turuncu: { label: 'Turuncu', cls: 'bg-amber-500/10 text-amber-400 ring-amber-500/30', dot: 'bg-amber-500', hex: '#f59e0b' },
  sari: { label: 'Sarı', cls: 'bg-yellow-400/10 text-yellow-300 ring-yellow-400/30', dot: 'bg-yellow-400', hex: '#facc15' },
  yesil: { label: 'Yeşil', cls: 'bg-emerald-500/10 text-emerald-400 ring-emerald-500/30', dot: 'bg-emerald-500', hex: '#10b981' },
  mor: { label: 'Mor', cls: 'bg-violet-500/10 text-violet-400 ring-violet-500/30', dot: 'bg-violet-500', hex: '#8b5cf6' },
  pembe: { label: 'Pembe', cls: 'bg-pink-500/10 text-pink-400 ring-pink-500/30', dot: 'bg-pink-500', hex: '#ec4899' },
  kirmizi: { label: 'Kırmızı', cls: 'bg-red-500/10 text-red-400 ring-red-500/30', dot: 'bg-red-500', hex: '#ef4444' },
}

// Durum rolleri: sistemin durumları nasıl yorumlayacağını belirler
export const STATUS_ROLES = {
  aktif: 'Açık (işlemde)',
  hazir: 'Teslime hazır',
  tamamlandi: 'Tamamlandı (teslim)',
  iptal: 'İptal',
}

// ---------- Varsayılan ayarlar ----------
export const DEFAULTS = {
  muhasebe: {
    kdvRate: 20, // yeni iş emirlerinde kullanılan KDV oranı (%)
    discountEnabled: true, // iş emrinde iskonto alanı
    partMargin: null, // yedek parça kâr marjı (%): alış fiyatından satış fiyatı önerir
  },
  durumlar: [
    { key: 'bekliyor', label: 'Bekliyor', color: 'gri', role: 'aktif', builtin: true, message: '' },
    { key: 'devam', label: 'Devam Ediyor', color: 'turuncu', role: 'aktif', builtin: true, message: '' },
    { key: 'hazir', label: 'Hazır', color: 'yesil', role: 'hazir', builtin: true,
      message: 'Sayın {ad},\n{marka_model} ({plaka}) aracınızın işlemleri tamamlandı, teslim almaya hazır.\nToplam tutar: {tutar}\n{portal}\n{servis}' },
    { key: 'teslim', label: 'Teslim Edildi', color: 'mavi', role: 'tamamlandi', builtin: true,
      message: 'Sayın {ad},\n{plaka} plakalı aracınızı teslim aldığınız için teşekkür ederiz. İyi yolculuklar!\n{servis}' },
  ],
  sablonlar: {
    randevu: 'Sayın {ad},\n{tarih} {saat} için {plaka} plakalı aracınızın randevusu oluşturuldu.\nDeğişiklik için bize ulaşabilirsiniz.\n{servis}',
    durum: 'Sayın {ad},\n{marka_model} ({plaka}) aracınızın servis durumu: {durum}.\n{portal}\n{servis}',
    hatirlatma: 'Sayın {ad},\n{plaka} plakalı aracınızın {hizmet} zamanı {tarih} ({kalan_gun}).\nRandevu için bize ulaşabilirsiniz.\n{servis}',
    kampanya: 'Sayın {ad},\nServisimizdeki güncel kampanyalardan haberdar olmak için bize ulaşabilirsiniz.\n{servis}',
  },
  tutanak: {
    // Araç kabul tutanağında gösterilecek alanlar
    fields: {
      vin: true, engineNo: true, fuel: true, complaint: true, items: true, totals: true,
      serviceNote: true, damage: true, belongings: true, keys: true, intakeSign: true, deliverySign: true,
    },
    customFields: [], // [{ id, label }]
    blocks: [], // [{ id, title, text }]
  },
  ik: {
    leaveRules: [
      { minYears: 0, maxYears: 5, days: 14 },
      { minYears: 5, maxYears: 15, days: 20 },
      { minYears: 15, maxYears: null, days: 26 },
    ],
    absenceDeduction: false, // devamsızlıkta günlük maaş kesintisi
    holidays: [], // [{ date: 'YYYY-MM-DD', name }]
  },
}

export const CONFIG_KEYS = Object.keys(DEFAULTS)

export const TUTANAK_FIELDS = {
  vin: 'Şasi no',
  engineNo: 'Motor no',
  fuel: 'Yakıt seviyesi',
  complaint: 'Şikâyet / talepler',
  items: 'Yapılan işlemler ve parçalar',
  totals: 'Fiyat / toplamlar',
  serviceNote: 'Servis notu',
  damage: 'Mevcut hasar / açıklama',
  belongings: 'Araçta bırakılan eşyalar',
  keys: 'Teslim edilen anahtar',
  intakeSign: 'Araç kabul onayı (imza)',
  deliverySign: 'Teslim onayı (imza)',
}

// Ayarı varsayılanlarla birleştirir (eksik alanlar varsayılandan gelir)
export function withDefaults(key, value) {
  const d = DEFAULTS[key]
  if (value == null) return structuredClone(d)
  if (Array.isArray(d)) return Array.isArray(value) ? value : structuredClone(d)
  const out = { ...structuredClone(d), ...value }
  if (key === 'tutanak') out.fields = { ...d.fields, ...(value.fields || {}) }
  return out
}

// ---------- Durum yardımcıları ----------
export const statusMap = (durumlar) =>
  Object.fromEntries((durumlar || DEFAULTS.durumlar).map((s) => [s.key, { ...s, cls: COLORS[s.color]?.cls || COLORS.gri.cls }]))

export const statusRole = (map, key) => map[key]?.role || 'aktif'
export const isClosed = (map, key) => ['tamamlandi', 'iptal'].includes(statusRole(map, key))
export const isReady = (map, key) => statusRole(map, key) === 'hazir'
export const isDone = (map, key) => statusRole(map, key) === 'tamamlandi'

// ---------- Gelir / gider kategorileri ----------
// Sistem kendi oluşturduğu kayıtlara (tahsilat, maaş, tedarikçi ödemesi) bu kategorileri verir
export const CASH_CATEGORIES = {
  gelir: ['Servis tahsilatı', 'Cari tahsilat', 'Parça satışı', 'Diğer gelir'],
  gider: ['Parça alımı', 'Tedarikçi ödemesi', 'Maaş', 'Kira', 'Elektrik / su / doğalgaz', 'Vergi / SGK', 'Yakıt', 'Ekipman', 'Diğer gider'],
}

export const QUOTE_STATUS = {
  taslak: { label: 'Taslak', cls: 'bg-zinc-700/40 text-zinc-300 ring-zinc-600/50' },
  gonderildi: { label: 'Gönderildi', cls: 'bg-sky-500/10 text-sky-400 ring-sky-500/30' },
  onaylandi: { label: 'Onaylandı', cls: 'bg-emerald-500/10 text-emerald-400 ring-emerald-500/30' },
  reddedildi: { label: 'Reddedildi', cls: 'bg-red-500/10 text-red-400 ring-red-500/30' },
  donusturuldu: { label: 'İş emrine çevrildi', cls: 'bg-violet-500/10 text-violet-400 ring-violet-500/30' },
}

// Parça siparişi: tedarikçi seçilmediyse "sipariş verilecek" (fiyat soruluyor), seçildiyse "bekleniyor"
export const PO_STATUS = {
  verilecek: { label: 'Sipariş verilecek', cls: 'bg-zinc-700/40 text-zinc-300 ring-zinc-600/50' },
  siparis: { label: 'Bekleniyor', cls: 'bg-amber-500/10 text-amber-400 ring-amber-500/30' },
  kismi: { label: 'Kısmi geldi', cls: 'bg-sky-500/10 text-sky-400 ring-sky-500/30' },
  teslim: { label: 'Teslim alındı', cls: 'bg-emerald-500/10 text-emerald-400 ring-emerald-500/30' },
  iptal: { label: 'İptal', cls: 'bg-zinc-700/40 text-zinc-500 ring-zinc-600/50' },
}

// Ödeme türleri (tahsilat ve ödemelerde)
export const PAY_METHODS = { nakit: 'Nakit', kart: 'Kart', havale: 'Havale / EFT' }

export const STOCK_UNITS = ['Adet', 'Takım', 'Litre', 'Kg', 'Metre', 'Paket']

// ---------- Mesaj şablonu ----------
export const TEMPLATE_VARS = {
  ad: 'Müşteri adı',
  plaka: 'Plaka',
  marka_model: 'Marka ve model',
  tarih: 'Tarih',
  saat: 'Saat',
  durum: 'İş emri durumu',
  tutar: 'Toplam tutar',
  hizmet: 'Hizmet adı',
  kalan_gun: 'Kalan gün',
  portal: 'Portal bağlantısı',
  servis: 'Servis adı',
}

// {degisken} yerlerini doldurur; boş kalan satırları temizler
export function fillTemplate(tpl, vars = {}) {
  return String(tpl || '')
    .replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : ''))
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l, i, arr) => l !== '' || (i > 0 && arr[i - 1] !== ''))
    .join('\n')
    .trim()
}

// ---------- Tutarlar ----------
// İş emrinin kendi KDV oranı ve iskontosu kullanılır (eski kayıtlar ayar değişince bozulmaz)
export function woTotals(wo) {
  const sub = (wo.items || []).reduce((a, i) => a + Number(i.qty) * Number(i.price), 0)
  const discount = Math.min(Math.max(Number(wo.discount) || 0, 0), sub)
  const rate = wo.kdvRate ?? 20
  const base = sub - discount
  const kdv = (base * rate) / 100
  return { sub, discount, base, rate, kdv, total: base + kdv }
}
