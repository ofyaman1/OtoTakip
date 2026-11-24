// Telefonda tablo yerine gösterilen kart listesi (sm ve üstünde gizlenir; orada tablo görünür).
// Her kayıt: üst satırda başlık ve sağda değer; altında alt başlık; en altta küçük bilgi/rozet satırı.
// onOpen verilirse kart dokunulabilir bir butondur; actions verilirse kartın altında işlem butonları çıkar.

export function CardMeta({ children }) {
  return <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-zinc-500">{children}</div>
}

export default function MobileCards({ items, getKey = (x) => x.id, render, onOpen }) {
  return (
    <ul className="divide-y divide-zinc-800 sm:hidden">
      {items.map((item) => {
        const { title, sub, right, meta, actions, tone } = render(item)
        const body = (
          <>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{title}</div>
                {sub && <div className="truncate text-xs text-zinc-500">{sub}</div>}
              </div>
              {right !== undefined && <div className="shrink-0 text-right text-sm">{right}</div>}
            </div>
            {meta && <CardMeta>{meta}</CardMeta>}
          </>
        )
        const cls = 'block w-full px-4 py-3 text-left'
        return (
          // Zemin tonu (ör. kritik stok, pasif kayıt) işlem satırı dahil kartın tamamına uygulanır
          <li key={getKey(item)} className={tone || ''}>
            {onOpen ? (
              <button type="button" className={`${cls} cursor-pointer active:bg-zinc-800/60`} onClick={() => onOpen(item)}>{body}</button>
            ) : (
              <div className={cls}>{body}</div>
            )}
            {actions && <div className="-mt-1 flex flex-wrap items-center justify-end gap-1 px-4 pb-3">{actions}</div>}
          </li>
        )
      })}
    </ul>
  )
}
