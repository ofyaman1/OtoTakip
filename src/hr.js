// İK hesapları: kıdem, yıllık izin hakkı, aylık puantaj özeti ve bordro.

export const ATT = {
  geldi: { label: 'Geldi', short: '✓', cls: 'bg-emerald-500/20 text-emerald-300' },
  gelmedi: { label: 'Gelmedi', short: '✕', cls: 'bg-red-500/25 text-red-300' },
  izin: { label: 'Yıllık izin', short: 'İ', cls: 'bg-sky-500/20 text-sky-300' },
  rapor: { label: 'Rapor', short: 'R', cls: 'bg-violet-500/20 text-violet-300' },
  yarim: { label: 'Yarım gün', short: '½', cls: 'bg-amber-500/20 text-amber-300' },
}
export const ATT_CYCLE = ['', 'geldi', 'gelmedi', 'izin', 'rapor', 'yarim']

// Tam yıl olarak kıdem
export function seniorityYears(hireDate, on = new Date()) {
  if (!hireDate) return null
  const h = new Date(hireDate + 'T00:00:00')
  let y = on.getFullYear() - h.getFullYear()
  if (on.getMonth() < h.getMonth() || (on.getMonth() === h.getMonth() && on.getDate() < h.getDate())) y--
  return Math.max(0, y)
}

// Kıdeme göre yıllık izin günü (Ayarlar > İK ayarları kuralları)
export function leaveEntitlement(rules, years) {
  if (years == null || years < 1) return 0 // Türkiye'de yıllık izin hakkı 1 yıl çalıştıktan sonra doğar
  const r = rules.find((x) => years >= x.minYears && (x.maxYears == null || years < x.maxYears))
  return r ? r.days : 0
}

export function monthDays(month) {
  const [y, m] = month.split('-').map(Number)
  const n = new Date(y, m, 0).getDate()
  return Array.from({ length: n }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)
}

export function summarize(records) {
  const s = { geldi: 0, gelmedi: 0, izin: 0, rapor: 0, yarim: 0 }
  for (const r of records) if (s[r.status] !== undefined) s[r.status]++
  return s
}

// Bordro: brüt aylık ücret üzerinden; devamsızlık kesintisi açıksa her gelmediği gün için ücret/30, yarım gün için yarısı
export function payroll({ salary, summary, absenceDeduction }) {
  const gross = Number(salary) || 0
  const daily = gross / 30
  const deduction = absenceDeduction ? Math.round((summary.gelmedi + summary.yarim * 0.5) * daily * 100) / 100 : 0
  return { gross, deduction, net: Math.max(0, gross - deduction) }
}
