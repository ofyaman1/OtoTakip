import { RotateCcw } from 'lucide-react'
import { DEFAULTS, TEMPLATE_VARS, fillTemplate } from '../../config'
import { useStore } from '../../store'
import { SaveBar, SectionTitle, useConfigDraft } from './common'

const TEMPLATES = [
  ['randevu', 'Yeni randevu bildirimi', 'Randevular sayfasındaki WhatsApp butonunda kullanılır.'],
  ['durum', 'İş emri durum değişikliği', 'Durumun kendi mesajı yoksa “WhatsApp ile Bildir” bu şablonu kullanır.'],
  ['hatirlatma', 'Hizmet hatırlatması', 'Periyodik bakım zamanı yaklaşan araçlar için (Mesajlar > Hatırlatmalar).'],
  ['kampanya', 'Kampanya / toplu mesaj', 'Mesajlar > Toplu gönderim için başlangıç metni.'],
]

export default function Templates() {
  const { data } = useStore()
  const { draft, update, save, dirty, busy, saved, reset } = useConfigDraft('sablonlar')
  const sample = {
    ad: 'Kerem Aydın', plaka: '34 KRM 214', marka_model: 'Volkswagen Passat', tarih: '25 Kasım Salı', saat: '10:30',
    durum: 'Devam Ediyor', tutar: '₺3.840', hizmet: 'Periyodik bakım', kalan_gun: '5 gün kaldı',
    portal: 'Detaylar: https://…/portal/…', servis: data.shop.name || 'Servisiniz',
  }

  return (
    <>
      <SectionTitle title="Mesaj şablonları" desc="WhatsApp mesajlarının metni. Süslü parantez içindeki değişkenler gönderirken müşterinin bilgileriyle doldurulur; boş kalan satırlar otomatik silinir." />
      <div className="mb-4 flex flex-wrap gap-1.5 text-xs">
        {Object.entries(TEMPLATE_VARS).map(([k, l]) => (
          <span key={k} className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1"><code className="text-red-300">{`{${k}}`}</code> <span className="text-zinc-500">{l}</span></span>
        ))}
      </div>
      <div className="space-y-4">
        {TEMPLATES.map(([k, title, desc]) => (
          <div key={k} className="card p-5">
            <div className="mb-2 flex items-start justify-between gap-3">
              <div>
                <div className="font-semibold">{title}</div>
                <div className="text-xs text-zinc-500">{desc}</div>
              </div>
              {draft[k] !== DEFAULTS.sablonlar[k] && (
                <button className="inline-flex cursor-pointer items-center gap-1 text-xs text-red-400 hover:underline" onClick={() => update({ ...draft, [k]: DEFAULTS.sablonlar[k] })}><RotateCcw size={12} /> Varsayılana dön</button>
              )}
            </div>
            <div className="grid gap-3 lg:grid-cols-2">
              <textarea className="input min-h-32 font-mono text-xs" maxLength={1000} value={draft[k]} onChange={(e) => update({ ...draft, [k]: e.target.value })} />
              <div className="whitespace-pre-wrap rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3 text-xs text-zinc-300">
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-400">Önizleme</div>
                {fillTemplate(draft[k], sample)}
              </div>
            </div>
          </div>
        ))}
      </div>
      <SaveBar dirty={dirty} busy={busy} saved={saved} onSave={save} onReset={reset} label="Şablonları kaydet" />
    </>
  )
}
