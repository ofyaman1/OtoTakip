import { ArrowDown, ArrowUp, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { COLORS, DEFAULTS, STATUS_ROLES, TEMPLATE_VARS } from '../../config'
import { useStore } from '../../store'
import { Badge, Field } from '../../components/ui'
import { SaveBar, SectionTitle, useConfigDraft } from './common'

const defaultMsg = Object.fromEntries(DEFAULTS.durumlar.map((d) => [d.key, d.message]))

export default function Statuses() {
  const { data } = useStore()
  const { draft, update, save, dirty, busy, saved, reset } = useConfigDraft('durumlar')
  const used = new Set(data.workOrders.map((w) => w.status))

  const set = (i, patch) => update(draft.map((s, j) => (j === i ? { ...s, ...patch } : s)))
  const move = (i, d) => {
    const a = [...draft]
    ;[a[i], a[i + d]] = [a[i + d], a[i]]
    update(a)
  }
  const removeAt = (i) => update(draft.filter((_, j) => j !== i))
  const add = () => update([...draft, { key: '', label: 'Yeni durum', color: 'mor', role: 'aktif', builtin: false, message: '' }])

  return (
    <>
      <SectionTitle
        title="İş emri durumları"
        desc="Durumların adını, rengini ve müşteriye gidecek WhatsApp mesajını belirleyin. Örneğin “Parça bekleniyor” gibi ara durumlar ekleyebilirsiniz. Mesaj boşsa genel “Durum değişikliği” şablonu kullanılır."
      >
        <button className="btn btn-ghost" onClick={add} disabled={draft.length >= 15}><Plus size={16} /> Durum ekle</button>
      </SectionTitle>

      <div className="space-y-4">
        {draft.map((s, i) => (
          <div key={s.key || `yeni-${i}`} className="card p-5">
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <span className="font-mono text-xs text-zinc-500">{i + 1}.</span>
              <Badge map={{ x: { label: s.label || '—', cls: COLORS[s.color]?.cls } }} value="x" />
              <span className="text-xs text-zinc-500">{STATUS_ROLES[s.role]}{s.builtin ? ' · yerleşik' : ''}</span>
              <div className="ml-auto flex gap-1">
                <button className="rounded p-1.5 text-zinc-500 hover:text-white disabled:opacity-30" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Yukarı"><ArrowUp size={15} /></button>
                <button className="rounded p-1.5 text-zinc-500 hover:text-white disabled:opacity-30" disabled={i === draft.length - 1} onClick={() => move(i, 1)} aria-label="Aşağı"><ArrowDown size={15} /></button>
                {!s.builtin && (
                  <button
                    className="rounded p-1.5 text-zinc-500 hover:text-red-400 disabled:opacity-30" disabled={used.has(s.key)}
                    title={used.has(s.key) ? 'Bu durumda iş emri var; silinemez' : 'Sil'} onClick={() => removeAt(i)} aria-label="Sil"
                  ><Trash2 size={15} /></button>
                )}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Durum adı"><input className="input" value={s.label} maxLength={30} onChange={(e) => set(i, { label: e.target.value })} /></Field>
              <Field label="Renk">
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {Object.entries(COLORS).map(([k, c]) => (
                    <button key={k} type="button" title={c.label} onClick={() => set(i, { color: k })}
                      className={`h-7 w-7 cursor-pointer rounded-full ${c.dot} ${s.color === k ? 'ring-2 ring-white ring-offset-2 ring-offset-zinc-900' : 'opacity-70 hover:opacity-100'}`} />
                  ))}
                </div>
              </Field>
              <Field label="Rol">
                {s.builtin ? (
                  <div className="input !bg-zinc-900 text-zinc-400">{STATUS_ROLES[s.role]}</div>
                ) : (
                  <select className="input" value={s.role} onChange={(e) => set(i, { role: e.target.value })}>
                    <option value="aktif">{STATUS_ROLES.aktif}</option>
                    <option value="iptal">{STATUS_ROLES.iptal}</option>
                  </select>
                )}
              </Field>
            </div>
            <Field label="WhatsApp mesajı" className="mt-3">
              <textarea className="input min-h-20 font-mono text-xs" value={s.message} maxLength={1000} placeholder="Boş bırakılırsa genel “Durum değişikliği” şablonu kullanılır" onChange={(e) => set(i, { message: e.target.value })} />
            </Field>
            {s.builtin && s.message !== defaultMsg[s.key] && (
              <button className="mt-1 inline-flex cursor-pointer items-center gap-1 text-xs text-red-400 hover:underline" onClick={() => set(i, { message: defaultMsg[s.key] })}><RotateCcw size={12} /> Varsayılana dön</button>
            )}
          </div>
        ))}
      </div>

      <p className="mt-4 text-xs text-zinc-500">
        Kullanılabilecek değişkenler: {Object.entries(TEMPLATE_VARS).map(([k, l]) => <code key={k} className="mr-1.5 rounded bg-zinc-800 px-1 py-0.5 text-zinc-300" title={l}>{`{${k}}`}</code>)}
      </p>
      <p className="mt-2 text-xs text-zinc-500">
        Rol, sistemin durumu nasıl yorumlayacağını belirler: “Teslime hazır” durumlar tahsilat listesine düşer; “Tamamlandı” ve “İptal” durumlar açık işlerden çıkar.
        Müşteri portalı bu durumları “Kabul edildi → İşlemde → Teslime hazır → Teslim edildi” adımlarına eşler.
      </p>
      <SaveBar dirty={dirty} busy={busy} saved={saved} onSave={save} onReset={reset} label="Durumları kaydet" />
    </>
  )
}
