import { useState } from 'react'
import { useStore } from '../store'
import { dateStr, fmtTL, woTotals } from '../utils'
import { COLORS, isClosed } from '../config'
import { PageHeader } from '../components/ui'
import WorkOrderDetail from './WorkOrderDetail'
import { useWorkOrderActions } from './woActions'

export default function Kanban() {
  const { data, maps, user, can } = useStore()
  const { setStatus } = useWorkOrderActions()
  const [over, setOver] = useState(null)
  const [open, setOpen] = useState(null)
  const [onlyMine, setOnlyMine] = useState(user.role === 'usta')
  const canMove = can('isemri.durum')

  const onDrop = (e, status) => {
    e.preventDefault()
    const id = e.dataTransfer.getData('text/plain')
    const wo = data.workOrders.find((w) => w.id === id)
    if (wo && wo.status !== status) setStatus(id, status)
    setOver(null)
  }

  return (
    <>
      <PageHeader title="İş Akışı" desc={canMove ? 'Kartları sütunlar arasında sürükleyerek aracın durumunu güncelleyin' : 'Atölyedeki araçların durumu'}>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-400">
          <input type="checkbox" className="accent-red-600" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} /> Bana atananlar
        </label>
      </PageHeader>
      <div className="flex gap-4 overflow-x-auto pb-2">
        {Object.entries(maps.status).map(([status, s]) => {
          // Kapanmış (teslim/iptal) sütunlarda yalnızca son 7 günün ödenmiş işleri gösterilir
          const closed = isClosed(maps.status, status)
          const cards = data.workOrders
            .filter((w) => w.status === status)
            .filter((w) => !onlyMine || w.assignedTo === user.id)
            .filter((w) => !closed || !w.paid || w.createdAt >= dateStr(-7))
            .sort((a, b) => b.no - a.no)
          return (
            <div
              key={status}
              onDragOver={canMove ? (e) => { e.preventDefault(); setOver(status) } : undefined}
              onDragLeave={() => setOver(null)}
              onDrop={canMove ? (e) => onDrop(e, status) : undefined}
              className={`min-h-96 w-72 shrink-0 rounded-2xl border bg-zinc-900/40 p-3 transition ${over === status ? 'border-red-500 bg-red-950/20' : 'border-zinc-800'}`}
            >
              <div className="mb-3 flex items-center gap-2 px-1">
                <span className={`h-2.5 w-2.5 rounded-full ${COLORS[s.color]?.dot || 'bg-zinc-500'}`} />
                <span className="font-bold">{s.label}</span>
                <span className="ml-auto rounded-full bg-zinc-800 px-2 text-xs text-zinc-400">{cards.length}</span>
              </div>
              <div className="space-y-2">
                {cards.map((w) => {
                  const v = maps.vehicle[w.vehicleId]
                  return (
                    <div
                      key={w.id}
                      draggable={canMove}
                      onDragStart={(e) => e.dataTransfer.setData('text/plain', w.id)}
                      onClick={() => setOpen(w.id)}
                      className={`rounded-xl border bg-zinc-900 p-3 shadow transition hover:border-red-500/50 ${canMove ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'} ${w.assignedTo === user.id ? 'border-red-500/40' : 'border-zinc-800'}`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="plate">{v?.plate}</span>
                        <span className="font-mono text-xs text-zinc-500">#{w.no}</span>
                      </div>
                      <div className="mt-2 text-sm font-semibold">{v?.brand} {v?.model}</div>
                      <div className="mt-0.5 line-clamp-2 text-xs text-zinc-400">{w.complaint}</div>
                      {w.assignedTo && (
                        <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-300">
                          <span className="grid h-4 w-4 place-items-center rounded-full bg-red-600 text-[9px] font-bold text-white">{maps.staff[w.assignedTo]?.name?.[0]}</span>
                          {maps.staff[w.assignedTo]?.name}
                        </div>
                      )}
                      <div className="mt-3 flex items-center justify-between text-xs">
                        <span className="text-zinc-500">{maps.customer[w.customerId]?.name}</span>
                        <span className="font-semibold">{fmtTL(woTotals(w).total)}</span>
                      </div>
                    </div>
                  )
                })}
                {cards.length === 0 && <div className="rounded-xl border border-dashed border-zinc-800 py-8 text-center text-xs text-zinc-600">Buraya sürükleyin</div>}
              </div>
            </div>
          )
        })}
      </div>
      {open && <WorkOrderDetail woId={open} onClose={() => setOpen(null)} />}
    </>
  )
}
