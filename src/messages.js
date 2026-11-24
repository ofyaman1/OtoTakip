// WhatsApp mesajları: şablon değişkenlerini hazırlar ve wa.me bağlantısı üretir.
import { fillTemplate, woTotals } from './config.js'
import { fmtDate, fmtTL, waNumber } from './utils.js'
import { api } from './api.js'

export const portalUrl = (token) => `${window.location.origin}/portal/${token}`

export const waLink = (phone, text) => `https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(text)}`

// WhatsApp'ı açar ve gönderimi mesaj geçmişine yazar (kayıt hatası gönderimi engellemez)
export function sendWhatsApp({ phone, text, customerId, kind }) {
  window.open(waLink(phone, text), '_blank', 'noopener')
  api('/messages', { method: 'POST', body: { customerId, kind, text } }).catch(() => {})
}

// Müşteri ve araca göre ortak değişkenler
export function baseVars({ customer, vehicle, shop }) {
  return {
    ad: customer?.name || '',
    plaka: vehicle?.plate || '',
    marka_model: [vehicle?.brand, vehicle?.model].filter(Boolean).join(' '),
    servis: shop?.name || '',
    portal: customer?.portalToken ? `Detaylar: ${portalUrl(customer.portalToken)}` : '',
  }
}

// İş emri durum mesajı: durumun kendi mesajı yoksa genel "durum değişikliği" şablonu kullanılır
export function workOrderMessage({ wo, customer, vehicle, shop, config, statuses }) {
  const s = statuses[wo.status]
  const tpl = s?.message?.trim() ? s.message : config.sablonlar.durum
  return fillTemplate(tpl, {
    ...baseVars({ customer, vehicle, shop }),
    durum: s?.label || wo.status,
    tutar: fmtTL(woTotals(wo).total),
  })
}

export function appointmentMessage({ appt, customer, vehicle, shop, config }) {
  return fillTemplate(config.sablonlar.randevu, {
    ...baseVars({ customer, vehicle, shop }),
    tarih: fmtDate(appt.date, { day: 'numeric', month: 'long', weekday: 'long' }),
    saat: appt.time,
  })
}

export function reminderMessage({ reminder, customer, vehicle, shop, config }) {
  const d = reminder.daysLeft
  return fillTemplate(config.sablonlar.hatirlatma, {
    ...baseVars({ customer, vehicle, shop }),
    hizmet: reminder.service.name,
    tarih: fmtDate(reminder.dueDate, { day: 'numeric', month: 'long', year: 'numeric' }),
    kalan_gun: d > 0 ? `${d} gün kaldı` : d === 0 ? 'bugün' : `${-d} gün geçti`,
  })
}
