import { useStore } from '../store'

// İş emri işlemleri sunucuda tek transaction içinde yapılır (stok ve kasa dahil).
export function useWorkOrderActions() {
  const { call } = useStore()
  const base = (id) => `/work-orders/${id}`

  return {
    // Oluşturulan iş emrinin id'sini döndürür (hata olursa null)
    create: async (form) => (await call('/work-orders', { method: 'POST', body: form }))?.id ?? null,
    addItem: (woId, item) => call(`${base(woId)}/items`, { method: 'POST', body: item }),
    removeItem: (woId, itemId) => call(`${base(woId)}/items/${itemId}`, { method: 'DELETE' }),
    setStatus: (woId, status) => call(base(woId), { method: 'PATCH', body: { status } }),
    assign: (woId, assignedTo) => call(base(woId), { method: 'PATCH', body: { assignedTo } }),
    setDiscount: (woId, discount) => call(base(woId), { method: 'PATCH', body: { discount: Number(discount) || 0 } }),
    setIntake: (woId, intake) => call(base(woId), { method: 'PATCH', body: { intake } }),
    collect: (woId, method = 'nakit') => call(`${base(woId)}/collect`, { method: 'POST', body: { method } }),
    chargeToAccount: (woId) => call(`${base(woId)}/charge`, { method: 'POST' }),
    removeWO: (woId) => call(base(woId), { method: 'DELETE' }),
  }
}
