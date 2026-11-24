import { Link } from 'react-router-dom'
import { Row, SaveBar, SectionTitle, Toggle, useConfigDraft } from './common'

export default function Accounting() {
  const { draft, update, save, dirty, busy, saved, reset } = useConfigDraft('muhasebe')
  const set = (k, v) => update({ ...draft, [k]: v })

  return (
    <>
      <SectionTitle title="Muhasebe ayarları" desc="Fiyatlandırma ve vergi ayarları. KDV oranı değişikliği yalnızca yeni açılan iş emirlerine uygulanır; mevcut iş emirlerinin tutarı değişmez." />
      <div className="card">
        <Row label="Varsayılan KDV oranı" hint="Yeni iş emirlerinde kullanılır">
          <div className="flex items-center gap-2">
            <span className="text-sm text-zinc-500">%</span>
            <input type="number" min="0" max="100" step="1" className="input !w-24 text-right" value={draft.kdvRate} onChange={(e) => set('kdvRate', e.target.value === '' ? '' : Number(e.target.value))} />
          </div>
        </Row>
        <Row label="İskonto alanını göster" hint="İş emrinde ara toplamdan düşülen tutar (₺) girilebilir">
          <Toggle checked={draft.discountEnabled} onChange={(v) => set('discountEnabled', v)} label="İskonto" />
        </Row>
        <Row label="Yedek parça kâr marjı" hint="Stokta alış fiyatı girildiğinde satış fiyatı bu oranla önerilir. Boş bırakılırsa öneri yapılmaz.">
          <div className="flex items-center gap-2">
            <span className="text-sm text-zinc-500">%</span>
            <input type="number" min="0" max="1000" step="1" placeholder="Boş" className="input !w-24 text-right" value={draft.partMargin ?? ''} onChange={(e) => set('partMargin', e.target.value === '' ? null : Number(e.target.value))} />
          </div>
        </Row>
      </div>
      <p className="mt-4 text-xs text-zinc-500">
        Yazdırılan belgelerin alt notu <Link to="/panel/ayarlar/profil" className="text-red-400 hover:underline">Servis profili</Link> sayfasından düzenlenir.
      </p>
      <SaveBar dirty={dirty} busy={busy} saved={saved} onSave={save} onReset={reset} />
    </>
  )
}
