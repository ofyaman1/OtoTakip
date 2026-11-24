import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api } from './api'
import { can as canRole } from './roles'
import { DEFAULTS, statusMap } from './config'

const Ctx = createContext(null)
const EMPTY = { customers: [], vehicles: [], stock: [], workOrders: [], appointments: [], cash: [], staff: [], shop: {}, services: [], config: DEFAULTS, suppliers: [], purchaseOrders: [], quotes: [], cariMoves: [] }

export function StoreProvider({ children }) {
  const [user, setUser] = useState(null)
  const [data, setData] = useState(EMPTY)
  const [ready, setReady] = useState(false)

  // Askıya alınmış serviste veri gelmez; oturum yine açık kalır (panel bilgilendirme ekranı gösterir)
  const loadData = useCallback(async () => {
    try {
      const r = await api('/data')
      setData(r.data)
    } catch (e) {
      if (e.code !== 'suspended') throw e
    }
  }, [])

  // Açılışta oturum kontrolü
  useEffect(() => {
    api('/auth/me')
      .then(async (r) => {
        setUser(r.user)
        await loadData()
      })
      .catch(() => setUser(null))
      .finally(() => setReady(true))
  }, [loadData])

  // Bir API çağrısı yapar, dönen güncel veriyi state'e yazar.
  // Hata olursa kullanıcıya gösterir; oturum düştüyse girişe yönlendirir.
  const call = useCallback(async (path, opts) => {
    try {
      const r = await api(path, opts)
      if (r?.data) setData(r.data)
      return r
    } catch (e) {
      if (e.status === 401) {
        setUser(null)
        setData(EMPTY)
      }
      // Abonelik durumu ya da servise özel özellik oturum sırasında değiştiyse (askı / süre bitti / özellik kapandı) kullanıcı bilgisini tazele
      if (e.code === 'suspended' || e.code === 'expired' || e.code === 'feature') api('/auth/me').then((r) => setUser(r.user)).catch(() => {})
      if (e.code !== 'suspended') alert(e.message)
      return null
    }
  }, [])

  // Arayüzde buton gizlemek için; asıl kontrol sunucuda yapılır
  const can = useCallback((perm) => canRole(user?.role, perm), [user])

  // Servise özel özellik açık mı (src/features.js); asıl kontrol sunucuda yapılır
  const feature = useCallback((key) => !!user?.features?.[key], [user])

  const auth = useMemo(
    () => ({
      // İki adımlı doğrulama açıksa { need2fa, ticket } döner; oturum ikinci adımda açılır
      login: async (body) => {
        const r = await api('/auth/login', { method: 'POST', body })
        if (r.need2fa) return r
        setUser(r.user)
        await loadData()
        return r
      },
      login2fa: async (body) => {
        const r = await api('/auth/login/2fa', { method: 'POST', body })
        setUser(r.user)
        await loadData()
        return r
      },
      refreshUser: async () => {
        const r = await api('/auth/me')
        setUser(r.user)
      },
      register: async (body) => {
        const r = await api('/auth/register', { method: 'POST', body })
        setUser(r.user)
        await loadData()
      },
      logout: async () => {
        await api('/auth/logout', { method: 'POST' }).catch(() => {})
        setUser(null)
        setData(EMPTY)
      },
    }),
    [loadData],
  )

  const add = useCallback((col, item) => call(`/${col}`, { method: 'POST', body: item }), [call])
  const update = useCallback((col, id, patch) => call(`/${col}/${id}`, { method: 'PATCH', body: patch }), [call])
  const remove = useCallback((col, id) => call(`/${col}/${id}`, { method: 'DELETE' }), [call])
  const reset = useCallback(() => call('/demo/reset', { method: 'POST' }), [call])

  // Hızlı erişim için id -> kayıt haritaları
  const maps = useMemo(
    () => ({
      customer: Object.fromEntries(data.customers.map((c) => [c.id, c])),
      vehicle: Object.fromEntries(data.vehicles.map((v) => [v.id, v])),
      stock: Object.fromEntries(data.stock.map((s) => [s.id, s])),
      staff: Object.fromEntries(data.staff.map((s) => [s.id, s])),
      service: Object.fromEntries((data.services || []).map((s) => [s.id, s])),
      supplier: Object.fromEntries((data.suppliers || []).map((s) => [s.id, s])),
      workOrder: Object.fromEntries(data.workOrders.map((w) => [w.id, w])),
      cash: Object.fromEntries((data.cash || []).map((c) => [c.id, c])),
      // Servisin özelleştirdiği iş emri durumları: key -> { label, color, role, cls, message }
      status: statusMap(data.config?.durumlar),
    }),
    [data.customers, data.vehicles, data.stock, data.staff, data.services, data.suppliers, data.workOrders, data.cash, data.config],
  )

  const value = useMemo(
    () => ({ ready, user, data, setData, maps, call, add, update, remove, reset, can, feature, ...auth }),
    [ready, user, data, maps, call, add, update, remove, reset, can, feature, auth],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useStore = () => useContext(Ctx)
