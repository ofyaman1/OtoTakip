import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { ChevronDown, X } from 'lucide-react'

const fold = (s) => String(s ?? '').toLocaleLowerCase('tr').replace(/[\s\-.]/g, '')
const MAX_SHOWN = 150

// Aranabilir seçim kutusu: listeden seçilir ya da listede olmayan değer yazılır.
// options: string[] veya { value, hint }[]; groups verilirse seçenekler başlık altında toplanır.
export default function Combobox({ value, onChange, options, placeholder = 'Seçin', disabled, required, emptyText = 'Eşleşme yok — yazdığınız değer kullanılır.', inputClassName = '', name }) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [typing, setTyping] = useState(false) // kullanıcı yazıyorsa liste süzülür; yalnızca açtıysa tamamı gösterilir
  const wrap = useRef(null)
  const list = useRef(null)
  const id = useId()

  const items = useMemo(() => options.map((o) => (typeof o === 'string' ? { value: o } : o)), [options])
  const shown = useMemo(() => {
    const q = typing ? fold(value) : ''
    if (!q) return items.slice(0, MAX_SHOWN)
    // Önce baştan eşleşenler, sonra içinde geçenler
    const starts = [], contains = []
    for (const it of items) {
      const f = fold(it.value)
      if (f.startsWith(q)) starts.push(it)
      else if (f.includes(q)) contains.push(it)
    }
    return [...starts, ...contains].slice(0, MAX_SHOWN)
  }, [items, value, typing])

  useEffect(() => {
    if (!open) return
    const onDoc = (e) => { if (!wrap.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', onDoc)
    return () => document.removeEventListener('pointerdown', onDoc)
  }, [open])

  // Açılınca mevcut değeri işaretle ve görünür yap
  useEffect(() => {
    if (!open) return
    const i = typing ? 0 : Math.max(0, shown.findIndex((o) => o.value === value))
    setActive(i)
    requestAnimationFrame(() => list.current?.children[i]?.scrollIntoView({ block: 'nearest' }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const pick = (v) => { onChange(v); setOpen(false); setTyping(false) }

  const onKey = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!open) return setOpen(true)
      const n = Math.max(1, shown.length)
      const next = (active + (e.key === 'ArrowDown' ? 1 : -1) + n) % n
      setActive(next)
      list.current?.children[next]?.scrollIntoView({ block: 'nearest' })
    } else if (e.key === 'Enter' && open) {
      e.preventDefault()
      if (shown[active]) pick(shown[active].value)
      else setOpen(false)
    } else if (e.key === 'Escape' && open) {
      e.stopPropagation() // modalı kapatmasın
      setOpen(false)
    } else if (e.key === 'Tab') setOpen(false)
  }

  return (
    <div ref={wrap} className="relative">
      <input
        className={`input !pr-14 ${inputClassName}`}
        value={value ?? ''}
        name={name}
        placeholder={placeholder}
        disabled={disabled}
        required={required}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        // Liste zaten açıkken (ör. pencere odağı geri gelince) süzmeyi sıfırlama
        onFocus={() => { if (!open) { setTyping(false); setOpen(true) } }}
        onClick={() => setOpen(true)}
        onChange={(e) => { onChange(e.target.value); setTyping(true); setOpen(true) }}
        onKeyDown={onKey}
      />
      <div className="absolute inset-y-0 right-2 flex items-center gap-0.5 text-zinc-500">
        {value && !disabled && (
          <button type="button" tabIndex={-1} className="rounded p-1 hover:text-white" onClick={() => pick('')} aria-label="Temizle"><X size={14} /></button>
        )}
        <ChevronDown size={16} className={`pointer-events-none transition ${open ? 'rotate-180' : ''}`} />
      </div>
      {open && !disabled && (
        <ul
          ref={list}
          id={`${id}-list`}
          role="listbox"
          className="absolute left-0 right-0 z-30 mt-1 max-h-64 overflow-y-auto rounded-lg border border-zinc-700 bg-zinc-900 py-1 text-sm shadow-xl shadow-black/40"
        >
          {shown.length === 0 ? (
            <li className="px-3 py-2 text-xs text-zinc-500">{options.length ? emptyText : 'Önce marka seçin ya da modeli yazın.'}</li>
          ) : (
            shown.map((o, i) => (
              <li
                key={o.value}
                role="option"
                aria-selected={o.value === value}
                className={`flex cursor-pointer items-center justify-between gap-3 px-3 py-2 ${i === active ? 'bg-zinc-800 text-white' : 'text-zinc-300'} ${o.value === value ? 'font-semibold text-red-400' : ''}`}
                onPointerDown={(e) => e.preventDefault()} // input odağını kaybetmesin
                onPointerEnter={() => setActive(i)}
                // preventDefault: kutu bir <label> içindeyse tıklama input'a aktarılıp listeyi yeniden açmasın
                onClick={(e) => { e.preventDefault(); pick(o.value) }}
              >
                <span className="truncate">{o.value}</span>
                {o.hint && <span className="shrink-0 text-[11px] text-zinc-500">{o.hint}</span>}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  )
}
