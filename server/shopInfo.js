import { get } from './db.js'

// Logo adresi; sürüm parametresi değişince tarayıcı önbelleği yenilenir
export function logoUrl(shopId) {
  const l = get('SELECT updated_at FROM shop_logos WHERE shop_id = ?', shopId)
  return l ? `/api/shop/logo/${shopId}?v=${l.updated_at}` : ''
}

// Servisin bilgileri (servis adı sahibin kaydından gelir)
export function shopInfo(shopId) {
  const owner = get('SELECT shop_name FROM users WHERE id = ?', shopId)
  const s = get('SELECT * FROM shop_settings WHERE shop_id = ?', shopId) || {}
  return {
    name: owner?.shop_name || '',
    phone: s.phone || '', whatsapp: s.whatsapp || '', email: s.email || '',
    address: s.address || '', city: s.city || '', hours: s.hours || '',
    taxOffice: s.tax_office || '', taxNo: s.tax_no || '', footerNote: s.footer_note || '',
    logoUrl: logoUrl(shopId),
  }
}

// Müşteri portalında gösterilebilecek alanlar (vergi bilgisi ve iç notlar hariç)
export const publicShopInfo = (shopId) => {
  const { name, phone, whatsapp, email, address, city, hours, logoUrl } = shopInfo(shopId)
  return { name: name || 'Servis', phone, whatsapp, email, address, city, hours, logoUrl }
}
