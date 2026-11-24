import { Plus, Trash2 } from 'lucide-react'
import { TUTANAK_FIELDS } from '../../config'
import { Field } from '../../components/ui'
import { SaveBar, SectionTitle, Toggle, useConfigDraft } from './common'

const newId = () => Math.random().toString(36).slice(2, 8)

export default function IntakeSettings() {
  const { draft, update, save, dirty, busy, saved, reset } = useConfigDraft('tutanak')
  const setField = (k, v) => update({ ...draft, fields: { ...draft.fields, [k]: v } })
  const setList = (key, i, patch) => update({ ...draft, [key]: draft[key].map((x, j) => (j === i ? { ...x, ...patch } : x)) })
  const removeAt = (key, i) => update({ ...draft, [key]: draft[key].filter((_, j) => j !== i) })

  return (
    <>
      <SectionTitle title="Tutanak alanları" desc="Araç kabul tutanağında hangi bilgilerin yer alacağını seçin. Tutanak, iş emri penceresindeki “Araç Kabul Tutanağı” butonundan doldurulup yazdırılır." />

      <div className="card grid gap-x-6 gap-y-1 p-5 sm:grid-cols-2 lg:grid-cols-3">
        {Object.entries(TUTANAK_FIELDS).map(([k, label]) => (
          <label key={k} className="flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 hover:bg-zinc-800/50">
            <span className="text-sm">{label}</span>
            <Toggle checked={draft.fields[k]} onChange={(v) => setField(k, v)} label={label} />
          </label>
        ))}
      </div>

      <div className="mt-6 flex items-center justify-between">
        <div>
          <div className="font-semibold">Özel alanlar</div>
          <div className="text-xs text-zinc-500">Tutanakta ek doldurulacak alanlar (ör. “Lastik diş derinliği”, “Radyo kodu”)</div>
        </div>
        <button className="btn btn-ghost btn-sm" disabled={draft.customFields.length >= 20} onClick={() => update({ ...draft, customFields: [...draft.customFields, { id: newId(), label: '' }] })}><Plus size={14} /> Alan ekle</button>
      </div>
      <div className="card mt-2 space-y-2 p-4">
        {draft.customFields.length === 0 && <div className="py-2 text-sm text-zinc-500">Henüz özel alan yok.</div>}
        {draft.customFields.map((f, i) => (
          <div key={f.id} className="flex gap-2">
            <input className="input" value={f.label} maxLength={60} placeholder="Alan adı" onChange={(e) => setList('customFields', i, { label: e.target.value })} />
            <button className="rounded p-2 text-zinc-500 hover:text-red-400" onClick={() => removeAt('customFields', i)} aria-label="Sil"><Trash2 size={16} /></button>
          </div>
        ))}
      </div>

      <div className="mt-6 flex items-center justify-between">
        <div>
          <div className="font-semibold">Sabit metin blokları</div>
          <div className="text-xs text-zinc-500">Her tutanağa basılan metinler (ör. garanti koşulları, otopark ücreti, sorumluluk beyanı)</div>
        </div>
        <button className="btn btn-ghost btn-sm" disabled={draft.blocks.length >= 10} onClick={() => update({ ...draft, blocks: [...draft.blocks, { id: newId(), title: '', text: '' }] })}><Plus size={14} /> Blok ekle</button>
      </div>
      <div className="card mt-2 space-y-4 p-4">
        {draft.blocks.length === 0 && <div className="py-2 text-sm text-zinc-500">Henüz metin bloğu yok.</div>}
        {draft.blocks.map((b, i) => (
          <div key={b.id} className="grid gap-2">
            <div className="flex gap-2">
              <input className="input" value={b.title} maxLength={80} placeholder="Başlık" onChange={(e) => setList('blocks', i, { title: e.target.value })} />
              <button className="rounded p-2 text-zinc-500 hover:text-red-400" onClick={() => removeAt('blocks', i)} aria-label="Sil"><Trash2 size={16} /></button>
            </div>
            <Field label="Metin"><textarea className="input min-h-20" maxLength={2000} value={b.text} onChange={(e) => setList('blocks', i, { text: e.target.value })} /></Field>
          </div>
        ))}
      </div>
      <SaveBar dirty={dirty} busy={busy} saved={saved} onSave={save} onReset={reset} />
    </>
  )
}
