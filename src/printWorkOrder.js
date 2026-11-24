import { WO_STATUS, fmtDate, fmtTL, woTotals } from './utils.js'

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const nl2br = (s) => esc(s).replace(/\r?\n/g, '<br>')
const join = (parts, sep) => parts.filter(Boolean).join(sep)

// Etiket–değer satırı; değer boşsa satır hiç yazılmaz
const row = (label, value) => (value ? `<div><b>${label}:</b> ${value}</div>` : '')

/**
 * Yazdırılabilir iş emri belgesi (A4). Saf fonksiyon: yalnızca HTML metni üretir.
 * Tüm kullanıcı verileri HTML'e kaçışlanarak eklenir.
 */
/**
 * doc: belge türü ayarları. Teklif için { title: 'FİYAT TEKLİFİ', meta: 'Geçerlilik: …', quote: true }
 */
export function buildWorkOrderHtml({ wo, customer: c, vehicle: v, shop = {}, assigneeName = '', autoPrint = true, baseUrl = '', statusLabel = '', doc = {} }) {
  const t = woTotals(wo)
  // Yazdırma penceresi boş bir sayfa olarak açıldığı için logo adresi tam (mutlak) verilir
  const logo = shop.logoUrl ? `<img class="logo" src="${esc(baseUrl + shop.logoUrl)}" alt="">` : ''

  const shopLines = [
    join([shop.address, shop.city], ', '),
    join([shop.phone && `Tel: ${shop.phone}`, shop.email], ' · '),
    join([shop.taxOffice && `V.D.: ${shop.taxOffice}`, shop.taxNo && `V.No: ${shop.taxNo}`], ' · '),
  ].filter(Boolean).map(esc).join('<br>')

  const vehicleText = join([v?.brand, v?.model], ' ') + (v?.year ? ` (${v.year})` : '')
  const approved = wo.approvedAt
    ? `Müşteri onayladı · ${new Date(wo.approvedAt).toLocaleString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`
    : ''

  const rows = wo.items
    .map((i) => `<tr><td>${esc(i.name)}</td><td>${i.type === 'parca' ? 'Parça' : 'İşçilik'}</td><td class="r">${esc(i.qty)}</td><td class="r">${fmtTL(i.price)}</td><td class="r">${fmtTL(i.qty * i.price)}</td></tr>`)
    .join('')

  // PDF olarak kaydederken dosya adı olarak kullanılır
  const title = join([`${doc.quote ? 'Teklif' : 'İş Emri'} ${wo.no}`, v?.plate, doc.quote ? c?.name : null], ' - ')

  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: Arial, Helvetica, sans-serif; color: #111; margin: 0; padding: 24px; font-size: 13px; }
  @media print { body { padding: 0; } }
  h1 { margin: 0; color: #b91c1c; font-size: 24px; }
  .head { display: flex; justify-content: space-between; gap: 24px; border-bottom: 3px solid #b91c1c; padding-bottom: 12px; }
  .shop { font-size: 11px; color: #444; margin-top: 4px; line-height: 1.5; }
  .brand { display: flex; align-items: center; gap: 14px; }
  .logo { max-height: 64px; max-width: 160px; object-fit: contain; }
  .doc { text-align: right; white-space: nowrap; line-height: 1.5; }
  .doc b { font-size: 15px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 24px; margin-top: 16px; }
  .wide { grid-column: 1 / -1; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; }
  th { background: #f4f4f5; font-size: 11px; text-transform: uppercase; letter-spacing: .04em; color: #555; }
  td, th { border-bottom: 1px solid #ddd; padding: 7px 8px; text-align: left; }
  .r { text-align: right; white-space: nowrap; }
  .tot { margin-left: auto; width: 260px; margin-top: 12px; break-inside: avoid; }
  .tot div { display: flex; justify-content: space-between; padding: 4px 0; }
  .big { font-weight: bold; font-size: 17px; border-top: 2px solid #111; }
  .badges { margin-top: 10px; display: flex; gap: 8px; flex-wrap: wrap; }
  .badge { border: 1px solid #ccc; border-radius: 4px; padding: 3px 8px; font-size: 11px; }
  .paid { border-color: #16a34a; color: #15803d; }
  .note { margin-top: 20px; padding: 10px 12px; border: 1px solid #ddd; border-radius: 6px; font-size: 11px; color: #444; break-inside: avoid; }
  .sign { display: flex; justify-content: space-between; margin-top: 56px; font-size: 12px; break-inside: avoid; }
  .sign div { width: 40%; border-top: 1px solid #999; padding-top: 6px; text-align: center; }
</style></head><body>
<div class="head">
  <div class="brand">${logo}<div><h1>${esc(shop.name || 'Oto Servis')}</h1>${shopLines ? `<div class="shop">${shopLines}</div>` : ''}</div></div>
  <div class="doc"><b>${esc(doc.title || 'İŞ EMRİ')} #${esc(wo.no)}</b><br>${fmtDate(wo.createdAt, { day: 'numeric', month: 'long', year: 'numeric' })}<br>${doc.meta ? esc(doc.meta) : `Durum: ${esc(statusLabel || WO_STATUS[wo.status]?.label || wo.status)}`}</div>
</div>
<div class="grid">
  ${row('Müşteri', esc(c?.name))}${row('Plaka', esc(v?.plate))}
  ${row('Telefon', esc(c?.phone))}${row('Araç', esc(vehicleText))}
  ${row('KM', wo.km ? Number(wo.km).toLocaleString('tr-TR') : '')}${row('Sorumlu usta', esc(assigneeName))}
  ${wo.complaint ? `<div class="wide"><b>${doc.quote ? 'Açıklama' : 'Şikâyet / talep'}:</b> ${nl2br(wo.complaint)}</div>` : ''}
</div>
<table><thead><tr><th>Kalem</th><th>Tür</th><th class="r">Adet</th><th class="r">Birim</th><th class="r">Tutar</th></tr></thead>
<tbody>${rows || '<tr><td colspan="5">Kalem yok</td></tr>'}</tbody></table>
<div class="tot">
  <div><span>Ara toplam</span><span>${fmtTL(t.sub)}</span></div>
  ${t.discount > 0 ? `<div><span>İskonto</span><span>−${fmtTL(t.discount)}</span></div>` : ''}
  <div><span>KDV (%${esc(t.rate)})</span><span>${fmtTL(t.kdv)}</span></div>
  <div class="big"><span>Genel toplam</span><span>${fmtTL(t.total)}</span></div>
</div>
${doc.quote ? '' : `<div class="badges">
  <span class="badge ${wo.paid ? 'paid' : ''}">${wo.onAccount ? 'Cari hesaba işlendi' : wo.paid ? 'Ödeme alındı' : 'Ödeme bekleniyor'}</span>
  ${approved ? `<span class="badge">${esc(approved)}</span>` : ''}
</div>`}
${shop.footerNote ? `<div class="note">${nl2br(shop.footerNote)}</div>` : ''}
<div class="sign">${doc.quote ? '<div>Hazırlayan (Servis)</div><div>Müşteri onayı</div>' : '<div>Teslim eden (Servis)</div><div>Teslim alan (Müşteri)</div>'}</div>
${autoPrint ? '<script>window.onload=()=>window.print()</script>' : ''}
</body></html>`
}
