import { DEFAULTS, statusMap } from './config.js'

export const uid = () => Math.random().toString(36).slice(2, 10)

const tl = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 })
export const fmtTL = (n) => tl.format(Number(n) || 0)

// Yerel saat dilimine göre YYYY-MM-DD
export const dateStr = (offsetDays = 0, base = new Date()) => {
  const d = new Date(base)
  d.setDate(d.getDate() + offsetDays)
  const p = (x) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
export const today = () => dateStr(0)
export const fmtDate = (s, opts = { day: 'numeric', month: 'short' }) =>
  s ? new Date(s + 'T00:00:00').toLocaleDateString('tr-TR', opts) : '-'

// Tutar hesabı iş emrinin kendi KDV oranı ve iskontosuyla yapılır (config.js)
export { woTotals } from './config.js'

// Varsayılan durumlar; servisin özelleştirdiği durumlar için useStatuses() kullanılır
export const WO_STATUS = statusMap(DEFAULTS.durumlar)

export const APPT_STATUS = {
  bekliyor: { label: 'Bekleniyor', cls: 'bg-zinc-700/40 text-zinc-300 ring-zinc-600/50' },
  geldi: { label: 'Geldi', cls: 'bg-amber-500/10 text-amber-400 ring-amber-500/30' },
  tamam: { label: 'Tamamlandı', cls: 'bg-emerald-500/10 text-emerald-400 ring-emerald-500/30' },
  iptal: { label: 'İptal', cls: 'bg-red-500/10 text-red-400 ring-red-500/30' },
}

// Türkiye numarasını wa.me biçimine çevirir (0532... -> 90532...)
export const waNumber = (phone = '') => {
  const d = String(phone).replace(/\D/g, '')
  if (d.startsWith('90')) return d
  return '90' + d.replace(/^0/, '')
}

// Telefonu karşılaştırma için tek biçime getirir: "0532 000 00 00", "+90 532…" → "5320000000"
export const phoneKey = (phone = '') => {
  let d = String(phone).replace(/\D/g, '')
  if (d.length === 12 && d.startsWith('90')) d = d.slice(2)
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1)
  return d
}

export const telHref = (phone = '') => `tel:${String(phone).replace(/[^\d+]/g, '')}`

export const normalizePlate = (p) => p.toUpperCase().replace(/\s+/g, ' ').trim()
