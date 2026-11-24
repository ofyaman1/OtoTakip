// Abonelik modeli (sunucu ve arayüz ortak kullanır).
// Tek paket: tüm modüller dahil, kullanıcı başına ücret yok. Servis deneme süresiyle başlar,
// sonra aylık / yıllık / 2 yıllık dönemle devam eder. Fiyatlar veritabanında tutulur ve
// platform yönetiminden (/yonetim › Fiyatlandırma) değiştirilir; aşağıdakiler yalnızca ilk değerlerdir.

export const PLAN_LABEL = { deneme: 'Deneme', tam: 'Tam Paket' }

export const PERIODS = {
  aylik: { label: 'Aylık', months: 1, per: '/ ay' },
  yillik: { label: 'Yıllık', months: 12, per: '/ yıl' },
  iki_yillik: { label: '2 Yıllık', months: 24, per: '/ 2 yıl' },
}

export const DEFAULT_PRICING = {
  trialDays: 30,
  periods: {
    aylik: { price: 1500, campaignPrice: null, enabled: true },
    yillik: { price: 15000, campaignPrice: null, enabled: true, featured: true },
    iki_yillik: { price: 20000, campaignPrice: null, enabled: true },
  },
  campaign: { label: '', endsAt: '' }, // etiket boşsa kampanya yok; bitiş boşsa süresiz
  support: { phone: '', email: '' }, // abonelik uyarılarında gösterilir
}

// Durum: askida (yönetici dondurdu) · deneme · aktif · bitti (süre doldu; salt okunur)
export const STATUS = {
  deneme: { label: 'Deneme', tone: 'sky' },
  aktif: { label: 'Aktif', tone: 'emerald' },
  bitti: { label: 'Süresi doldu', tone: 'amber' },
  askida: { label: 'Askıda', tone: 'red' },
}

const today = () => new Date().toISOString().slice(0, 10)
const dayDiff = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5)

// billing: { plan, ends_at (YYYY-MM-DD, o gün dahil), suspended }
export function billingState(b) {
  if (!b) return { plan: 'deneme', status: 'bitti', endsAt: null, daysLeft: 0 }
  const daysLeft = b.ends_at ? dayDiff(b.ends_at, today()) : 0
  const status = b.suspended ? 'askida' : daysLeft < 0 ? 'bitti' : b.plan === 'deneme' ? 'deneme' : 'aktif'
  return { plan: b.plan, status, endsAt: b.ends_at, daysLeft }
}

export const campaignActive = (pricing) => !!pricing?.campaign?.label && (!pricing.campaign.endsAt || pricing.campaign.endsAt >= today())

// Bir dönemin satış fiyatı (kampanya varsa kampanya fiyatı) ve aylığa göre tasarruf yüzdesi
export function periodOffer(pricing, key) {
  const p = pricing.periods[key]
  const list = Number(p.price) || 0
  const sale = campaignActive(pricing) && p.campaignPrice ? Number(p.campaignPrice) : list
  const monthly = Number(pricing.periods.aylik?.price) || 0
  const months = PERIODS[key].months
  const savings = months > 1 && monthly ? Math.round((1 - sale / (monthly * months)) * 100) : 0
  return { key, ...PERIODS[key], list, sale, discounted: sale < list, savings: savings > 0 ? savings : 0, perMonth: sale / months, enabled: p.enabled !== false, featured: !!p.featured }
}

// Arka uçtan gelen ham değerleri temizler (yönetimden kaydederken)
export function cleanPricing(input) {
  const num = (v, max) => {
    if (v === '' || v == null) return null
    const n = Math.round(Number(v))
    if (!Number.isFinite(n) || n < 0 || n > max) throw new Error('Fiyatlar 0 ile 10.000.000 arasında olmalı.')
    return n
  }
  const trialDays = Math.round(Number(input?.trialDays))
  if (!Number.isFinite(trialDays) || trialDays < 0 || trialDays > 365) throw new Error('Deneme süresi 0–365 gün olmalı.')
  const periods = {}
  let featured = false
  for (const k of Object.keys(PERIODS)) {
    const p = input?.periods?.[k] || {}
    const price = num(p.price, 1e7)
    if (price == null || price === 0) throw new Error(`${PERIODS[k].label} fiyatı girilmeli.`)
    const campaignPrice = num(p.campaignPrice, 1e7)
    if (campaignPrice != null && campaignPrice >= price) throw new Error(`${PERIODS[k].label} kampanya fiyatı normal fiyattan düşük olmalı.`)
    const isFeatured = !!p.featured && !featured
    featured ||= isFeatured
    periods[k] = { price, campaignPrice, enabled: p.enabled !== false, featured: isFeatured }
  }
  if (!Object.values(periods).some((p) => p.enabled)) throw new Error('En az bir dönem satışta olmalı.')
  const label = String(input?.campaign?.label || '').trim().slice(0, 80)
  const endsAt = String(input?.campaign?.endsAt || '').trim()
  if (endsAt && !/^\d{4}-\d{2}-\d{2}$/.test(endsAt)) throw new Error('Kampanya bitiş tarihi geçersiz.')
  const phone = String(input?.support?.phone || '').trim().slice(0, 40)
  const email = String(input?.support?.email || '').trim().slice(0, 120)
  return { trialDays, periods, campaign: { label, endsAt }, support: { phone, email } }
}
