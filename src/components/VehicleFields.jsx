import { useMemo, useRef, useState } from 'react'
import { Camera, FileText, Loader2, ScanLine } from 'lucide-react'
import { Field } from './ui'
import Combobox from './Combobox'
import { useStore } from '../store'
import { BRANDS, BRAND_GROUPS, COLORS, FUELS, GEARS, modelsOf } from '../vehicleCatalog'
import { engineInfo, enginesFor, fuelOk, hasEngines } from '../vehicleEngines'
import { prepareScan } from '../imageResize'

export { FUELS }
export const VEHICLE_KEYS = ['plate', 'brand', 'model', 'variant', 'year', 'km', 'color', 'fuel', 'gear', 'engine', 'vin', 'engineNo', 'note']
export const blankVehicle = Object.fromEntries(VEHICLE_KEYS.map((k) => [k, '']))
export const pickVehicle = (v) => Object.fromEntries(VEHICLE_KEYS.map((k) => [k, v[k] ?? '']))

const THIS_YEAR = new Date().getFullYear()
const YEARS = Array.from({ length: THIS_YEAR + 1 - 1960 + 1 }, (_, i) => THIS_YEAR + 1 - i)
const BRAND_OPTIONS = BRANDS.map((b) => ({ value: b, hint: BRAND_GROUPS[b] === 'Otomobil' ? '' : BRAND_GROUPS[b] }))
const uniq = (arr) => [...new Set(arr.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'))

const SCANS = {
  ruhsat: { label: 'Ruhsat Tara', icon: FileText, busy: 'Ruhsat okunuyor…' },
  plaka: { label: 'Plaka Tara', icon: Camera, busy: 'Plaka okunuyor…' },
}

async function scan(kind, file) {
  const blob = await prepareScan(file)
  const res = await fetch(`/api/scan/${kind}`, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'image/jpeg' }, body: blob })
  const json = await res.json().catch(() => null)
  if (!res.ok) throw new Error(json?.error || `Okuma başarısız (${res.status}).`)
  return json
}

// Araç bilgileri formu (müşteri ve araç sayfalarında ortak).
// set(yeniAraç, ek) — ek.ownerName ruhsattan okunan sahip adıdır (varsa).
export default function VehicleFields({ v, set, requirePlate = true }) {
  const { data, feature } = useStore()
  const scanOn = feature('scan')
  const req = requirePlate || !!v.plate
  const [busy, setBusy] = useState(null)
  const [msg, setMsg] = useState(null)
  const [filled, setFilled] = useState(() => new Set())
  const fileRef = useRef(null)
  const kindRef = useRef('ruhsat')

  const put = (k, val) => {
    if (filled.has(k)) setFilled((s) => { const n = new Set(s); n.delete(k); return n })
    // Marka değişince eski markanın modeli/varyantı/motoru geçersiz kalır
    if (k === 'brand' && val !== v.brand) return set({ ...v, brand: val, model: modelsOf(val).includes(v.model) ? v.model : '', variant: '', engine: '' })
    // Model değişince, yeni modelin motor listesinde olmayan motor temizlenir
    if (k === 'model' && val !== v.model) return set({ ...v, model: val, variant: '', engine: hasEngines(v.brand, val) && !engineInfo(v.brand, val, v.engine) ? '' : v.engine })
    set({ ...v, [k]: val })
  }

  // Motor seçilince yakıt ve (tek seçenekse) vites kendiliğinden dolar
  const pickEngine = (val) => {
    const info = engineInfo(v.brand, v.model, val, v.year)
    if (!info) return put('engine', val)
    const gear = info.gears.length === 1 ? info.gears[0] : info.gears.includes(v.gear) ? v.gear : ''
    set({ ...v, engine: val, fuel: fuelOk(info.fuel, v.fuel) && v.fuel ? v.fuel : info.fuel, gear })
  }
  const on = (k) => (e) => put(k, e.target.value)
  const hl = (k) => (filled.has(k) ? 'ring-1 ring-emerald-500/70 border-emerald-500/60' : '')

  // Öneriler: katalog + bu serviste daha önce girilmiş değerler
  const models = useMemo(() => uniq([...modelsOf(v.brand), ...data.vehicles.filter((x) => x.brand === v.brand).map((x) => x.model)]), [v.brand, data.vehicles])
  const variants = useMemo(() => uniq(data.vehicles.filter((x) => x.brand === v.brand && x.model === v.model).map((x) => x.variant)), [v.brand, v.model, data.vehicles])
  // Motor: model + yıla (seçiliyse yakıt/vitese) uygun katalog motorları, ardından bu modelde kayıtlı olanlar
  const catalogEngines = hasEngines(v.brand, v.model)
  const engineState = useMemo(() => {
    const { list, relaxed } = enginesFor(v.brand, v.model, { year: v.year, fuel: v.fuel, gear: v.gear })
    const opts = list.map((e) => ({ value: e.value, hint: v.year && !relaxed ? e.fuel : `${e.fuel} · ${e.from}–${e.to ? String(e.to).slice(2) : ''}` }))
    const known = new Set(opts.map((o) => o.value))
    const pool = data.vehicles.filter((x) => x.brand === v.brand && (!catalogEngines || x.model === v.model))
    for (const e of uniq(pool.map((x) => x.engine))) if (!known.has(e)) opts.push({ value: e, hint: 'kayıtlı' })
    return { opts, relaxed }
  }, [v.brand, v.model, v.year, v.fuel, v.gear, catalogEngines, data.vehicles])

  const startScan = (kind) => {
    kindRef.current = kind
    setMsg(null)
    fileRef.current.value = ''
    fileRef.current.click()
  }
  const onFile = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const kind = kindRef.current
    setBusy(kind)
    try {
      const r = await scan(kind, file)
      const got = Object.entries(r.vehicle).filter(([, val]) => val !== '' && val != null)
      if (!got.length) throw new Error('Fotoğraftan bilgi okunamadı. Daha net, düz ve aydınlık bir fotoğraf deneyin.')
      set({ ...v, ...Object.fromEntries(got) }, { ownerName: r.ownerName || '' })
      setFilled(new Set(got.map(([k]) => k)))
      setMsg({ ok: true, text: `${kind === 'ruhsat' ? 'Ruhsattan' : 'Fotoğraftan'} ${got.length} alan dolduruldu${r.ownerName ? ` · Sahibi: ${r.ownerName}` : ''}. Yeşil çerçeveli alanları kontrol edin.` })
    } catch (err) {
      setMsg({ ok: false, text: err.message })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-3">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-zinc-400">
          <ScanLine size={14} /> Hızlı doldurma
          {!scanOn && <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">Geliştiriliyor</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          {Object.entries(SCANS).map(([kind, s]) => (
            <button
              key={kind} type="button" className="btn btn-ghost btn-sm border border-zinc-700 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={!scanOn || !!busy} onClick={() => startScan(kind)}
              title={scanOn ? undefined : 'Bu özellik geliştiriliyor; yakında kullanıma açılacak.'}
            >
              {busy === kind ? <Loader2 size={14} className="animate-spin" /> : <s.icon size={14} />} {busy === kind ? s.busy : s.label}
            </button>
          ))}
        </div>
        {scanOn ? (
          <>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
            {msg && <div className={`mt-2 text-xs ${msg.ok ? 'text-emerald-400' : 'text-red-400'}`} role="status">{msg.text}</div>}
            <div className="mt-2 text-[11px] leading-snug text-zinc-500">Fotoğraf, okunması için yapay zekâ servisine (Anthropic) gönderilir; OtoTakip fotoğrafı saklamaz.</div>
          </>
        ) : (
          <div className="mt-2 text-[11px] leading-snug text-zinc-500">Ruhsat ya da plaka fotoğrafından bilgileri otomatik doldurma yakında kullanıma açılacak. Şimdilik bilgileri aşağıya elle girin.</div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Field label="Plaka" className="col-span-2 sm:col-span-1">
          <input className={`input font-mono uppercase ${hl('plate')}`} value={v.plate} onChange={on('plate')} placeholder="34 ABC 123" required={requirePlate} />
        </Field>
        <Field label="Marka">
          <Combobox value={v.brand} onChange={(x) => put('brand', x)} options={BRAND_OPTIONS} placeholder="Marka ara ya da yaz" required={req} inputClassName={hl('brand')} />
        </Field>
        <Field label="Model">
          <Combobox value={v.model} onChange={(x) => put('model', x)} options={models} placeholder={v.brand ? 'Model ara ya da yaz' : 'Önce marka'} required={req} inputClassName={hl('model')} />
        </Field>
        <Field label="Model yılı" className="col-span-2 sm:col-span-1">
          <select className={`input ${hl('year')}`} value={v.year ?? ''} onChange={on('year')}>
            <option value="">Seçin</option>
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </Field>
        <div className="col-span-2">
          <Field label="Motor">
            <Combobox
              value={v.engine ?? ''}
              onChange={pickEngine}
              options={engineState.opts}
              placeholder={catalogEngines ? (v.year ? 'Motor seçin' : 'Motor seçin (yıl seçerseniz daralır)') : 'ör. 1.6 TDI 110 HP'}
              emptyText="Yazdığınız motor tanımı kaydedilir."
            />
          </Field>
          {engineState.relaxed && <div className="mt-1 text-[11px] text-amber-400/90">{v.year} için kayıtlı motor yok; modelin tüm motorları gösteriliyor.</div>}
          {catalogEngines && !engineState.relaxed && <div className="mt-1 text-[11px] text-zinc-500">Motoru seçince yakıt ve vites kendiliğinden dolar.</div>}
        </div>
        <Field label="Varyant / paket">
          <Combobox value={v.variant ?? ''} onChange={(x) => put('variant', x)} options={variants} placeholder="ör. Comfortline, Allure" emptyText="Yazdığınız varyant kaydedilir." inputClassName={hl('variant')} />
        </Field>
        <Field label="Yakıt">
          <select className={`input ${hl('fuel')}`} value={v.fuel ?? ''} onChange={on('fuel')}>
            <option value="">Seçin</option>
            {[...FUELS, ...(v.fuel && !FUELS.includes(v.fuel) ? [v.fuel] : [])].map((f) => <option key={f}>{f}</option>)}
          </select>
        </Field>
        <Field label="Vites">
          <select className="input" value={v.gear ?? ''} onChange={on('gear')}>
            <option value="">Seçin</option>
            {GEARS.map((g) => <option key={g}>{g}</option>)}
          </select>
        </Field>
        <Field label="Renk">
          <Combobox value={v.color ?? ''} onChange={(x) => put('color', x)} options={COLORS} placeholder="Renk" inputClassName={hl('color')} />
        </Field>
        <Field label="Kilometre"><input type="number" min="0" className="input" value={v.km ?? ''} onChange={on('km')} /></Field>
        <Field label="Şasi no (VIN)"><input className={`input font-mono uppercase ${hl('vin')}`} value={v.vin ?? ''} onChange={on('vin')} maxLength={17} /></Field>
        <Field label="Motor no"><input className={`input font-mono uppercase ${hl('engineNo')}`} value={v.engineNo ?? ''} onChange={on('engineNo')} maxLength={30} /></Field>
        <Field label="Not" className="col-span-2 sm:col-span-3">
          <textarea className="input min-h-16" value={v.note ?? ''} onChange={on('note')} maxLength={1000} placeholder="Araçla ilgili hatırlatmak istediğiniz bir şey" />
        </Field>
      </div>
    </div>
  )
}
