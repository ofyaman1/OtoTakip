// Servisler arası veri ayrımı, rol yetkileri ve müşteri portalı
import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { fixtures, startApp, workOrder } from './helper.js'

let app, a, b, fa, fb, woA, poA, quoteA, moveA, cashA, apptA, svcA
before(async () => {
  app = await startApp()
  a = await app.shop('ayrim-a')
  b = await app.shop('ayrim-b')
  fa = await fixtures(a)
  fb = await fixtures(b)
  woA = await workOrder(a, fa, [{ type: 'iscilik', name: 'İşçilik', qty: 1, price: 500 }])
  poA = (await a.post('/purchase-orders', { supplierId: fa.supplier.id, items: [{ name: 'Filtre', qty: 1, cost: 50 }] })).body.id
  quoteA = (await a.post('/quotes', { customerId: fa.customer.id, vehicleId: fa.vehicle.id, items: [{ type: 'iscilik', name: 'X', qty: 1, price: 10 }] })).body.id
  await a.post('/cari/moves', { partyType: 'customer', partyId: fa.customer.id, kind: 'borc', amount: 100 })
  await a.post('/cash', { date: '2026-01-01', type: 'gelir', amount: 5, desc: 'elle' })
  await a.post('/appointments', { date: '2026-01-01', time: '10:00', customerId: fa.customer.id, vehicleId: fa.vehicle.id })
  await a.post('/services', { name: 'Yağ değişimi' })
  const d = await a.data()
  moveA = d.cariMoves[0].id
  cashA = d.cash.find((c) => c.desc === 'elle').id
  apptA = d.appointments[0].id
  svcA = d.services.at(-1).id
})
after(() => app.stop())

const strip = (d) => JSON.stringify(d)

describe('başka servisin kayıtları', () => {
  it('okunan veride görünmez', async () => {
    const text = strip(await b.data())
    for (const id of [fa.customer.id, fa.vehicle.id, fa.part.id, fa.supplier.id, woA, poA, quoteA, moveA, cashA, apptA]) assert.ok(!text.includes(id), id)
  })
  it('değiştirilemez, silinemez, işlem yapılamaz', async () => {
    const before = strip(await a.data())
    const reqs = [
      ['patch', `/customers/${fa.customer.id}`, { name: 'Ele geçti' }], ['del', `/customers/${fa.customer.id}`],
      ['get', `/customers/${fa.customer.id}/export`], ['post', `/customers/${fa.customer.id}/anonymize`],
      ['post', `/customers/${fa.customer.id}/portal`], ['del', `/customers/${fa.customer.id}/portal`],
      ['post', `/customers/${fa.customer.id}/portal-password`], ['del', `/customers/${fa.customer.id}/portal-password`],
      ['patch', `/vehicles/${fa.vehicle.id}`, { brand: 'X' }], ['del', `/vehicles/${fa.vehicle.id}`],
      ['patch', `/stock/${fa.part.id}`, { qty: 0 }], ['del', `/stock/${fa.part.id}`],
      ['patch', `/suppliers/${fa.supplier.id}`, { name: 'X' }], ['del', `/suppliers/${fa.supplier.id}`],
      ['patch', `/cash/${cashA}`, { amount: 1 }], ['del', `/cash/${cashA}`],
      ['patch', `/appointments/${apptA}`, { time: '11:00' }], ['del', `/appointments/${apptA}`],
      ['patch', `/services/${svcA}`, { name: 'X' }], ['del', `/services/${svcA}`],
      ['patch', `/work-orders/${woA}`, { status: 'hazir' }], ['del', `/work-orders/${woA}`],
      ['post', `/work-orders/${woA}/items`, { type: 'iscilik', name: 'X', qty: 1, price: 1 }],
      ['post', `/work-orders/${woA}/collect`, {}], ['post', `/work-orders/${woA}/charge`, {}],
      ['patch', `/purchase-orders/${poA}`, { note: 'X' }], ['post', `/purchase-orders/${poA}/receive`, {}],
      ['post', `/purchase-orders/${poA}/pay`, { amount: 1 }], ['post', `/purchase-orders/${poA}/cancel`, {}],
      ['patch', `/quotes/${quoteA}`, { note: 'X' }], ['del', `/quotes/${quoteA}`], ['post', `/quotes/${quoteA}/convert`, {}],
      ['del', `/cari/moves/${moveA}`], ['patch', `/staff/${a.id}`, { name: 'X' }],
    ]
    for (const [m, p, body] of reqs) assert.equal((await b[m](p, body)).status, 404, `${m} ${p}`)
    assert.equal(strip(await a.data()), before)
  })
  it('iş emri geçmişi görünmez', async () => {
    assert.ok((await a.get(`/work-orders/${woA}/history`)).body.items.length > 0)
    assert.equal((await b.get(`/work-orders/${woA}/history`)).body.items.length, 0)
  })
  it('kendi kaydına başka servisin kaydı bağlanamaz', async () => {
    const before = strip(await b.data())
    const woB = fb.customer.id
    const reqs = [
      ['post', '/vehicles', { customerId: fa.customer.id, plate: '06 AA 1', brand: 'X', model: 'Y' }],
      ['patch', `/vehicles/${fb.vehicle.id}`, { customerId: fa.customer.id }],
      ['post', '/stock', { name: 'P', qty: 1, min: 0, buy: 1, sell: 1, supplierId: fa.supplier.id }],
      ['post', '/appointments', { date: '2026-01-01', time: '10:00', customerId: woB, vehicleId: fa.vehicle.id }],
      ['post', '/work-orders', { customerId: fb.customer.id, vehicleId: fa.vehicle.id, complaint: 'x' }],
      ['post', '/work-orders', { customerId: fb.customer.id, vehicleId: fb.vehicle.id, complaint: 'x', assignedTo: a.id }],
      ['post', '/purchase-orders', { supplierId: fa.supplier.id, items: [{ name: 'X', qty: 1, cost: 1 }] }],
      ['post', '/purchase-orders', { supplierId: fb.supplier.id, items: [{ stockId: fa.part.id, qty: 1, cost: 1 }] }],
      ['post', '/purchase-orders', { supplierId: fb.supplier.id, workOrderId: woA, items: [{ name: 'X', qty: 1, cost: 1 }] }],
      ['post', '/quotes', { customerId: fa.customer.id, items: [] }],
      ['post', '/quotes', { customerId: fb.customer.id, items: [{ type: 'parca', stockId: fa.part.id, qty: 1, price: 1 }] }],
      ['post', '/quotes', { customerId: fb.customer.id, items: [{ type: 'iscilik', name: 'x', serviceId: svcA, qty: 1, price: 1 }] }],
      ['post', '/cari/moves', { partyType: 'customer', partyId: fa.customer.id, kind: 'tahsilat', amount: 1 }],
      ['post', '/cari/moves', { partyType: 'supplier', partyId: fa.supplier.id, kind: 'odeme', amount: 1 }],
      ['post', '/messages', { customerId: fa.customer.id, text: 'x' }],
      ['put', '/staff/attendance', { userId: a.id, date: '2026-01-01', status: 'geldi' }],
    ]
    for (const [m, p, body] of reqs) assert.ok([400, 404].includes((await b[m](p, body)).status), `${m} ${p} ${JSON.stringify(body)}`)
    assert.equal(strip(await b.data()), before)
  })
  it('gövdeden gönderilen shop_id dikkate alınmaz', async () => {
    const n = (await a.data()).customers.length
    await b.post('/customers', { name: 'Sızma', phone: '05321112299', shop_id: a.id, shopId: a.id, id: fa.customer.id })
    assert.equal((await a.data()).customers.length, n)
  })
  it('aynı plaka iki serviste ayrı ayrı kayıtlı olabilir', async () => {
    const r = await b.post('/vehicles', { customerId: fb.customer.id, plate: fa.vehicle.plate, brand: 'X', model: 'Y' })
    assert.equal(r.status, 201)
    assert.equal((await b.post('/vehicles', { customerId: fb.customer.id, plate: fa.vehicle.plate.replace(/ /g, ''), brand: 'X', model: 'Y' })).status, 409)
  })
})

describe('roller', () => {
  it('usta: para ve müşteri işlemi yapamaz, kasa ve cariyi göremez', async () => {
    const u = await app.staff(a, 'usta')
    const d = await u.data()
    assert.deepEqual([d.cash, d.cariMoves, d.purchaseOrders], [[], [], []])
    const reqs = [
      ['post', '/customers', { name: 'X', phone: '05321112233' }], ['post', '/stock', { name: 'P', qty: 1, min: 0, buy: 1, sell: 1 }],
      ['post', '/cash', { date: '2026-01-01', type: 'gelir', amount: 1, desc: 'x' }], ['post', `/work-orders/${woA}/collect`, {}],
      ['post', `/work-orders/${woA}/charge`, {}], ['patch', `/work-orders/${woA}`, { discount: 1 }], ['del', `/work-orders/${woA}`],
      ['post', '/purchase-orders', {}], ['post', `/purchase-orders/${poA}/pay`, { amount: 1 }], ['post', '/quotes', {}],
      ['post', '/cari/moves', {}], ['get', '/audit'], ['get', '/staff'], ['post', '/demo/reset'],
      ['put', '/config/muhasebe', { kdvRate: 0 }], ['patch', '/shop', { phone: '1' }], ['post', `/customers/${fa.customer.id}/anonymize`],
    ]
    for (const [m, p, body] of reqs) assert.equal((await u[m](p, body)).status, 403, `${m} ${p}`)
    assert.equal((await u.post(`/work-orders/${woA}/items`, { type: 'iscilik', name: 'Ek', qty: 1, price: 1 })).status, 201)
  })
  it('danışman: kasa ve cariyi göremez, cari borç yazamaz', async () => {
    const u = await app.staff(a, 'danisman')
    const d = await u.data()
    assert.deepEqual([d.cash, d.cariMoves], [[], []])
    assert.equal((await u.post('/cari/moves', { partyType: 'customer', partyId: fa.customer.id, kind: 'borc', amount: 1 })).status, 403)
    const n = (await a.data()).customers.length
    assert.equal((await u.post('/customers', { name: 'Borçlu', phone: '05321112233', openingDebt: 50 })).status, 403)
    assert.equal((await a.data()).customers.length, n, 'yarım kayıt kalmamalı')
    assert.equal((await u.post(`/purchase-orders/${poA}/pay`, { amount: 1 })).status, 403)
  })
  it('muhasebe: kasayı görür, müşteri ve iş emri ekleyemez', async () => {
    const u = await app.staff(a, 'muhasebe')
    assert.ok((await u.data()).cash.length > 0)
    assert.equal((await u.post('/customers', { name: 'X', phone: '05321112233' })).status, 403)
    assert.equal((await u.post('/work-orders', {})).status, 403)
  })
})

describe('müşteri portalı', () => {
  const portal = async (c, id) => (await c.post(`/customers/${id}/portal`)).body.data.customers.find((x) => x.id === id).portalToken
  it('yalnızca kendi kayıtlarını gösterir', async () => {
    const other = await fixtures(a)
    const token = await portal(a, other.customer.id)
    const r = await app.call(`/portal/${token}`)
    assert.equal(r.status, 200)
    assert.ok(!JSON.stringify(r.body).includes(woA))
    assert.equal((await app.call(`/portal/${token}/work-orders/${woA}/approve`, { method: 'POST', body: {} })).status, 404)
    assert.equal((await app.call(`/portal/${token}/quotes/${quoteA}/decision`, { method: 'POST', body: { decision: 'onay' } })).status, 404)
  })
  it('yenilenen ya da iptal edilen bağlantı çalışmaz', async () => {
    const t1 = await portal(a, fa.customer.id), t2 = await portal(a, fa.customer.id)
    assert.equal((await app.call(`/portal/${t1}`)).status, 404)
    assert.equal((await app.call(`/portal/${t2}`)).status, 200)
    await a.del(`/customers/${fa.customer.id}/portal`)
    assert.equal((await app.call(`/portal/${t2}`)).status, 404)
  })
  it('onaydan sonra tutar değişirse onay düşer', async () => {
    const f = await fixtures(a)
    const wo = await workOrder(a, f, [{ type: 'iscilik', name: 'x', qty: 1, price: 100 }])
    const token = await portal(a, f.customer.id)
    const approve = () => app.call(`/portal/${token}/work-orders/${wo}/approve`, { method: 'POST', body: {} })
    const approved = async () => !!(await a.data()).workOrders.find((w) => w.id === wo).approvedAt
    assert.equal((await approve()).status, 200)
    await a.post(`/work-orders/${wo}/items`, { type: 'iscilik', name: 'y', qty: 1, price: 50 })
    assert.equal(await approved(), false)
    await approve()
    await a.patch(`/work-orders/${wo}`, { discount: 10 })
    assert.equal(await approved(), false, 'iskonto tutarı değiştirir')
  })
  it('anonimleştirilen müşterinin verisi ve portal erişimi kalkar', async () => {
    const f = await fixtures(a)
    const { password } = (await a.post(`/customers/${f.customer.id}/portal-password`)).body
    const token = await portal(a, f.customer.id)
    const login = await app.call('/portal/login', { method: 'POST', body: { phone: f.customer.phone, password } })
    assert.equal(login.status, 200)
    await a.post('/cari/moves', { partyType: 'customer', partyId: f.customer.id, kind: 'tahsilat', amount: 10 })
    assert.equal((await app.call('/portal/me', { cookie: login.cookie })).status, 200)
    await a.post(`/customers/${f.customer.id}/anonymize`)
    assert.equal((await app.call(`/portal/${token}`)).status, 404)
    assert.equal((await app.call('/portal/me', { cookie: login.cookie })).status, 401)
    const all = JSON.stringify(await a.data()) + JSON.stringify((await a.get('/audit?limit=200')).body)
    for (const s of [f.customer.name, f.customer.phone, f.vehicle.plate]) assert.ok(!all.includes(`${s}"`) && !all.includes(`${s} `), `kalan kişisel veri: ${s}`)
  })
})
