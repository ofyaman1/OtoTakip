// Periyodik hizmet hatırlatmaları: her araç için, hizmetin en son yapıldığı tarihe aralık eklenir.
import { isClosed } from './config.js'
import { dateStr, today } from './utils.js'

const dayDiff = (a, b) => Math.round((new Date(a + 'T00:00:00') - new Date(b + 'T00:00:00')) / 864e5)

/**
 * Yaklaşan ve geciken hizmetler.
 * Bir hizmet, araç için kapanmış (teslim edilmiş) veya tahsil edilmiş bir iş emrinde
 * katalogdan seçilerek eklenmişse "yapılmış" sayılır.
 */
export function computeReminders(data, statuses, { includeAll = false } = {}) {
  const services = (data.services || []).filter((s) => s.active && s.intervalDays)
  if (!services.length) return []
  const t = today()
  const last = {} // `${vehicleId}|${serviceId}` -> en son tarih
  for (const w of data.workOrders) {
    if (!w.paid && !isClosed(statuses, w.status)) continue
    for (const i of w.items) {
      if (!i.serviceId) continue
      const k = `${w.vehicleId}|${i.serviceId}`
      if (!last[k] || w.createdAt > last[k]) last[k] = w.createdAt
    }
  }
  const vehicles = Object.fromEntries(data.vehicles.map((v) => [v.id, v]))
  const out = []
  for (const [k, lastDate] of Object.entries(last)) {
    const [vehicleId, serviceId] = k.split('|')
    const service = services.find((s) => s.id === serviceId)
    const vehicle = vehicles[vehicleId]
    if (!service || !vehicle) continue
    const dueDate = dateStr(service.intervalDays, new Date(lastDate + 'T00:00:00'))
    const daysLeft = dayDiff(dueDate, t)
    if (includeAll || daysLeft <= (service.remindDays ?? 7)) {
      out.push({ key: k, vehicle, customerId: vehicle.customerId, service, lastDate, dueDate, daysLeft })
    }
  }
  return out.sort((a, b) => a.daysLeft - b.daysLeft)
}
