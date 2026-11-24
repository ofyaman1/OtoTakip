import { useState } from 'react'
import { Printer, Save } from 'lucide-react'
import { useStore } from '../store'
import { Field, Modal } from '../components/ui'
import { useWorkOrderActions } from './woActions'
import { buildIntakeHtml } from '../printIntake'

const FUEL = ['Boş', '1/4', '1/2', '3/4', 'Dolu']

// Araç kabul bilgileri: gösterilecek alanlar Ayarlar > Tutanak alanları'ndan gelir
export default function IntakeModal({ wo, onClose }) {
  const { data, maps, can } = useStore()
  const { setIntake } = useWorkOrderActions()
  const t = data.config.tutanak
  const f = t.fields
  const [form, setForm] = useState(() => ({ fuel: '', damage: '', belongings: '', keys: '', serviceNote: '', custom: {}, ...wo.intake, custom: { ...(wo.intake?.custom || {}) } }))
  const [saved, setSaved] = useState(false)
  const editable = can('isemri.durum')
  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); setSaved(false) }
  const setCustom = (id) => (e) => { setForm({ ...form, custom: { ...form.custom, [id]: e.target.value } }); setSaved(false) }

  const save = async () => {
    const r = await setIntake(wo.id, form)
    if (r) setSaved(true)
    return r
  }

  const print = async () => {
    // Kaydedilmemiş değişiklik varsa önce kaydet ki çıktı ile kayıt aynı olsun
    if (editable && !saved && !(await save())) return
    const w = window.open('', '_blank', 'width=820,height=1000')
    if (!w) return alert('Yazdırma penceresi açılamadı. Açılır pencere engelleyicisini kontrol edin.')
    w.document.write(buildIntakeHtml({
      wo: { ...wo, intake: form }, customer: maps.customer[wo.customerId], vehicle: maps.vehicle[wo.vehicleId],
      shop: data.shop, tutanak: t, baseUrl: window.location.origin,
    }))
    w.document.close()
  }

  const v = maps.vehicle[wo.vehicleId]
  return (
    <Modal open onClose={onClose} title={`Araç Kabul Tutanağı · #${wo.no}`} wide>
      <div className="mb-4 grid gap-2 rounded-xl border border-zinc-800 bg-zinc-950/50 p-3 text-sm sm:grid-cols-4">
        <div><span className="text-zinc-500">Plaka</span><div className="font-semibold">{v?.plate}</div></div>
        <div><span className="text-zinc-500">Araç</span><div>{v?.brand} {v?.model}</div></div>
        {f.vin && <div><span className="text-zinc-500">Şasi no</span><div className="font-mono text-xs">{v?.vin || '—'}</div></div>}
        {f.engineNo && <div><span className="text-zinc-500">Motor no</span><div className="font-mono text-xs">{v?.engineNo || '—'}</div></div>}
      </div>

      <fieldset disabled={!editable} className="grid gap-3 sm:grid-cols-2">
        {f.fuel && (
          <Field label="Yakıt seviyesi">
            <div className="flex gap-1">
              {FUEL.map((x) => (
                <button type="button" key={x} onClick={() => { setForm({ ...form, fuel: x }); setSaved(false) }}
                  className={`flex-1 cursor-pointer rounded-lg border px-1 py-2 text-xs font-semibold ${form.fuel === x ? 'border-red-500 bg-red-600 text-white' : 'border-zinc-700 text-zinc-400 hover:text-white'}`}>{x}</button>
              ))}
            </div>
          </Field>
        )}
        {f.keys && <Field label="Teslim edilen anahtar"><input className="input" value={form.keys} onChange={set('keys')} placeholder="ör. 2 adet anahtar + kumanda" /></Field>}
        {t.customFields.map((cf) => (
          <Field key={cf.id} label={cf.label}><input className="input" value={form.custom[cf.id] || ''} onChange={setCustom(cf.id)} /></Field>
        ))}
        {f.damage && <Field label="Mevcut hasar / açıklama" className="sm:col-span-2"><textarea className="input min-h-20" value={form.damage} onChange={set('damage')} placeholder="ör. Sağ ön çamurlukta çizik, arka tampon göçük" /></Field>}
        {f.belongings && <Field label="Araçta bırakılan eşyalar" className="sm:col-span-2"><textarea className="input min-h-16" value={form.belongings} onChange={set('belongings')} /></Field>}
        {f.serviceNote && <Field label="Servis notu" className="sm:col-span-2"><textarea className="input min-h-16" value={form.serviceNote} onChange={set('serviceNote')} /></Field>}
      </fieldset>

      {(f.vin || f.engineNo) && (!v?.vin || !v?.engineNo) && (
        <p className="mt-3 text-xs text-zinc-500">Şasi ve motor numarası araç kaydından gelir; Araçlar sayfasından ekleyebilirsiniz.</p>
      )}

      <div className="mt-5 flex flex-wrap justify-end gap-2">
        {saved && <span className="self-center text-sm text-emerald-400">Kaydedildi</span>}
        {editable && <button className="btn btn-ghost" onClick={save}><Save size={16} /> Kaydet</button>}
        <button className="btn btn-primary" onClick={print}><Printer size={16} /> Kaydet ve Yazdır</button>
      </div>
    </Modal>
  )
}
