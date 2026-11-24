import { fmtDate, fmtTL } from './utils.js'
import { woTotals } from './config.js'

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const nl2br = (s) => esc(s).replace(/\r?\n/g, '<br>')

/**
 * Araç kabul tutanağı (A4). Hangi alanların görüneceği Ayarlar > Tutanak alanları'ndan gelir.
 * Boş bırakılan alanlar elle doldurulabilsin diye çizgili boş kutu olarak basılır.
 */
export function buildIntakeHtml({ wo, customer: c, vehicle: v, shop = {}, tutanak, baseUrl = '', autoPrint = true }) {
  const f = tutanak.fields
  const intake = wo.intake || {}
  const t = woTotals(wo)
  const box = (label, value, tall = false) =>
    `<div class="box${tall ? ' tall' : ''}"><div class="lbl">${esc(label)}</div><div class="val">${value ? nl2br(value) : ''}</div></div>`

  const vehicleRows = [
    ['Plaka', v?.plate], ['Marka / Model', [v?.brand, v?.model].filter(Boolean).join(' ')], ['Model yılı', v?.year],
    ['KM', wo.km ? Number(wo.km).toLocaleString('tr-TR') : ''], ['Renk', v?.color],
    f.vin && ['Şasi no', v?.vin], f.engineNo && ['Motor no', v?.engineNo],
  ].filter(Boolean)

  const items = f.items && wo.items.length
    ? `<table><thead><tr><th>İşlem / Parça</th><th class="r">Adet</th>${f.totals ? '<th class="r">Tutar</th>' : ''}</tr></thead><tbody>${wo.items
      .map((i) => `<tr><td>${esc(i.name)}</td><td class="r">${esc(i.qty)}</td>${f.totals ? `<td class="r">${fmtTL(i.qty * i.price)}</td>` : ''}</tr>`).join('')}</tbody></table>
      ${f.totals ? `<div class="tot">Genel toplam (KDV dahil): <b>${fmtTL(t.total)}</b></div>` : ''}`
    : ''

  const logo = shop.logoUrl ? `<img class="logo" src="${esc(baseUrl + shop.logoUrl)}" alt="">` : ''
  const sign = (title) => `<div class="sign"><div class="stitle">${title}</div><div class="sline">Ad Soyad / İmza</div><div class="sline">Tarih</div></div>`

  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${esc(`Araç Kabul ${wo.no} - ${v?.plate || ''}`)}</title>
<style>
  @page { size: A4; margin: 12mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: Arial, Helvetica, sans-serif; color: #111; margin: 0; padding: 20px; font-size: 12px; }
  @media print { body { padding: 0; } }
  .head { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #b91c1c; padding-bottom: 10px; }
  .brand { display: flex; align-items: center; gap: 12px; } .logo { max-height: 52px; max-width: 140px; object-fit: contain; }
  h1 { margin: 0; font-size: 20px; color: #b91c1c; } h2 { font-size: 13px; margin: 16px 0 6px; text-transform: uppercase; letter-spacing: .05em; color: #555; }
  .doc { text-align: right; } .doc b { font-size: 15px; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  .kv { border: 1px solid #ddd; border-radius: 4px; padding: 5px 8px; } .kv span { display: block; font-size: 10px; color: #666; }
  .box { border: 1px solid #ccc; border-radius: 4px; padding: 6px 8px; min-height: 46px; break-inside: avoid; }
  .box.tall { min-height: 80px; } .lbl { font-size: 10px; color: #666; text-transform: uppercase; } .val { margin-top: 3px; }
  table { width: 100%; border-collapse: collapse; } th, td { border-bottom: 1px solid #ddd; padding: 5px 6px; text-align: left; } th { background: #f4f4f5; font-size: 10px; text-transform: uppercase; }
  .r { text-align: right; } .tot { text-align: right; margin-top: 6px; }
  .block { border-left: 3px solid #b91c1c; padding: 4px 10px; margin-top: 8px; break-inside: avoid; } .block b { display: block; margin-bottom: 2px; }
  .signs { display: flex; gap: 16px; margin-top: 18px; break-inside: avoid; } .sign { flex: 1; border: 1px solid #ccc; border-radius: 4px; padding: 8px; }
  .stitle { font-weight: bold; margin-bottom: 26px; } .sline { border-top: 1px solid #999; padding-top: 3px; font-size: 10px; color: #666; margin-top: 18px; }
</style></head><body>
<div class="head">
  <div class="brand">${logo}<div><h1>${esc(shop.name || 'Oto Servis')}</h1><div>${esc([shop.address, shop.city].filter(Boolean).join(', '))}${shop.phone ? ` · Tel: ${esc(shop.phone)}` : ''}</div></div></div>
  <div class="doc"><b>ARAÇ KABUL TUTANAĞI</b><br>İş emri #${esc(wo.no)} · ${fmtDate(wo.createdAt, { day: 'numeric', month: 'long', year: 'numeric' })}</div>
</div>
<h2>Müşteri</h2>
<div class="grid2"><div class="kv"><span>Ad Soyad / Firma</span>${esc(c?.name)}</div><div class="kv"><span>Telefon</span>${esc(c?.phone)}</div></div>
<h2>Araç</h2>
<div class="grid">${vehicleRows.map(([k, val]) => `<div class="kv"><span>${k}</span>${esc(val) || '&nbsp;'}</div>`).join('')}</div>
<h2>Kabul bilgileri</h2>
<div class="grid2">
  ${f.fuel ? box('Yakıt seviyesi', intake.fuel) : ''}
  ${f.keys ? box('Teslim edilen anahtar', intake.keys) : ''}
  ${tutanak.customFields.map((cf) => box(cf.label, intake.custom?.[cf.id])).join('')}
</div>
${f.complaint ? box('Şikâyet / talepler', wo.complaint, true) : ''}
${f.damage ? box('Mevcut hasar / açıklama', intake.damage, true) : ''}
${f.belongings ? box('Araçta bırakılan eşyalar', intake.belongings) : ''}
${f.serviceNote ? box('Servis notu', intake.serviceNote) : ''}
${items ? `<h2>Yapılan işlemler</h2>${items}` : ''}
${tutanak.blocks.map((b) => `<div class="block">${b.title ? `<b>${esc(b.title)}</b>` : ''}${nl2br(b.text)}</div>`).join('')}
${f.intakeSign || f.deliverySign ? `<div class="signs">${f.intakeSign ? sign('Araç kabul onayı') : ''}${f.deliverySign ? sign('Teslim onayı') : ''}</div>` : ''}
${autoPrint ? '<script>window.onload=()=>window.print()</script>' : ''}
</body></html>`
}
