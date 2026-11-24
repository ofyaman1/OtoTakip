// Fiyat listesi: platform yönetiminden değiştirilir, tanıtım sayfası ve abonelik hesapları buradan okur.
import { Router } from 'express'
import { get, run } from './db.js'
import { DEFAULT_PRICING, PERIODS, campaignActive, periodOffer } from '../src/plans.js'

export function getPricing() {
  const row = get("SELECT value FROM platform_settings WHERE key = 'pricing'")
  if (!row) return structuredClone(DEFAULT_PRICING)
  const saved = JSON.parse(row.value)
  // Kayıtlı değerler varsayılanların üstüne yazılır (yeni alan eklenirse eksik kalmasın)
  return {
    ...DEFAULT_PRICING, ...saved,
    periods: Object.fromEntries(Object.keys(PERIODS).map((k) => [k, { ...DEFAULT_PRICING.periods[k], ...saved.periods?.[k] }])),
    campaign: { ...DEFAULT_PRICING.campaign, ...saved.campaign },
    support: { ...DEFAULT_PRICING.support, ...saved.support },
  }
}

export function savePricing(p) {
  run("INSERT INTO platform_settings (key, value) VALUES ('pricing', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(p))
}

export const trialEnd = () => new Date(Date.now() + getPricing().trialDays * 864e5).toISOString().slice(0, 10)

// Servisin aylık gelire katkısı: anlaşılan fiyat (yoksa güncel liste fiyatı) / dönem ayı
export function monthlyValue(pricing, b) {
  if (b.plan !== 'tam') return 0
  const key = PERIODS[b.period] ? b.period : 'aylik'
  const price = b.price ?? pricing.periods[key].price
  return price / PERIODS[key].months
}

// Herkese açık: tanıtım sayfası için satıştaki dönemler
export const pricingRouter = Router()
pricingRouter.get('/', (req, res) => {
  const p = getPricing()
  res.json({
    trialDays: p.trialDays,
    campaign: campaignActive(p) ? p.campaign : null,
    offers: Object.keys(PERIODS).map((k) => periodOffer(p, k)).filter((o) => o.enabled),
  })
})
