// İş emri, stok, kasa, cari, parça siparişi ve teklif hesapları
import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'
import { balance, fixtures, startApp, workOrder } from './helper.js'

let app, s, f
before(async () => { app = await startApp(); s = await app.shop('finans') })
beforeEach(async () => { f = await fixtures(s) })
after(() => app.stop())

const labor = (price, qty = 1) => ({ type: 'iscilik', name: 'İşçilik', qty, price })
const qtyOf = async () => (await s.data()).stock.find((x) => x.id === f.part.id).qty
const findWo = (d, id) => d.workOrders.find((w) => w.id === id)
const findPo = (d, id) => d.purchaseOrders.find((p) => p.id === id)

describe('iş emri ve stok', () => {
  it('parça eklenince stok düşer, çıkarılınca geri gelir', async () => {
    const wo = await workOrder(s, f, [{ type: 'parca', stockId: f.part.id, qty: 3, price: 150 }])
    assert.equal(await qtyOf(), 7)
    const item = findWo(await s.data(), wo).items[0]
    await s.del(`/work-orders/${wo}/items/${item.id}`)
    assert.equal(await qtyOf(), 10)
  })
  it('iş emri silinince parçalar stoğa döner', async () => {
    const wo = await workOrder(s, f, [{ type: 'parca', stockId: f.part.id, qty: 4, price: 150 }])
    assert.equal((await s.del(`/work-orders/${wo}`)).status, 200)
    assert.equal(await qtyOf(), 10)
  })
  it('siparişi ve teklifi bağlı iş emri silinince sipariş bağı boşalır', async () => {
    const q = (await s.post('/quotes', { customerId: f.customer.id, vehicleId: f.vehicle.id, items: [labor(100)] })).body.id
    const wo = (await s.post(`/quotes/${q}/convert`, {})).body.id
    const po = (await s.post('/purchase-orders', { supplierId: f.supplier.id, workOrderId: wo, items: [{ name: 'X', qty: 1, cost: 1 }] })).body.id
    assert.equal((await s.del(`/work-orders/${wo}`)).status, 200)
    assert.equal(findPo(await s.data(), po).workOrderId, null)
  })
  it('geçersiz adet ve fiyat reddedilir, stok değişmez', async () => {
    const wo = await workOrder(s, f)
    for (const x of [{ qty: 0, price: 1 }, { qty: -1, price: 1 }, { qty: 1, price: -1 }, { qty: 'abc', price: 1 }]) {
      assert.equal((await s.post(`/work-orders/${wo}/items`, { type: 'parca', stockId: f.part.id, ...x })).status, 400)
    }
    assert.equal(await qtyOf(), 10)
  })
  it('aracı başka müşteriye ait iş emri açılmaz', async () => {
    const g = await fixtures(s)
    assert.equal((await s.post('/work-orders', { customerId: f.customer.id, vehicleId: g.vehicle.id, complaint: 'x' })).status, 400)
  })
  it('KDV oranı iş emri açılışında sabitlenir', async () => {
    const wo = await workOrder(s, f, [labor(1000)])
    const { config } = await s.data()
    await s.put('/config/muhasebe', { ...config.muhasebe, kdvRate: 10 })
    const wo2 = await workOrder(s, f, [labor(1000)])
    await s.put('/config/muhasebe', config.muhasebe)
    const d = await s.data()
    assert.equal(findWo(d, wo).kdvRate, config.muhasebe.kdvRate)
    assert.equal(findWo(d, wo2).kdvRate, 10)
  })
})

describe('tahsilat ve veresiye', () => {
  it('tahsilat: iskonto + KDV ile kuruşu kuruşuna kasaya girer, cariye yazılmaz', async () => {
    const wo = await workOrder(s, f, [labor(100.4), labor(50)])
    await s.patch(`/work-orders/${wo}`, { discount: 10 })
    const { status } = await s.post(`/work-orders/${wo}/collect`, { method: 'kart' })
    assert.equal(status, 200)
    const d = await s.data()
    const rows = d.cash.filter((c) => c.workOrderId === wo)
    assert.equal(rows.length, 1)
    assert.deepEqual([rows[0].type, rows[0].method, rows[0].amount], ['gelir', 'kart', 168.48]) // (150,40 − 10) × 1,20
    assert.equal(balance(d, f.customer.id), 0)
  })
  it('iki kez tahsil edilemez; tahsil edilen iş emri değişmez', async () => {
    const wo = await workOrder(s, f, [labor(100)])
    await s.post(`/work-orders/${wo}/collect`, {})
    const item = findWo(await s.data(), wo).items[0].id
    const reqs = [['post', '/collect', {}], ['post', '/charge', {}], ['post', '/items', labor(1)], ['del', `/items/${item}`], ['del', ''], ['patch', '', { discount: 5 }]]
    for (const [m, p, body] of reqs) assert.equal((await s[m](`/work-orders/${wo}${p}`, body)).status, 409, `${m} ${p}`)
    assert.equal((await s.data()).cash.filter((c) => c.workOrderId === wo).length, 1)
  })
  it('kalemsiz iş emri ve geçersiz ödeme türü reddedilir', async () => {
    assert.equal((await s.post(`/work-orders/${await workOrder(s, f)}/collect`, {})).status, 400)
    const wo = await workOrder(s, f, [labor(10)])
    assert.equal((await s.post(`/work-orders/${wo}/collect`, { method: 'bitcoin' })).status, 400)
    assert.equal(findWo(await s.data(), wo).paid, false)
  })
  it('veresiye: kasaya girmez, cariye borç yazılır; tahsilatla kapanır', async () => {
    const wo = await workOrder(s, f, [labor(1000)])
    await s.post(`/work-orders/${wo}/charge`, {})
    let d = await s.data()
    assert.equal(balance(d, f.customer.id), 1200)
    assert.equal(d.cash.filter((c) => c.workOrderId === wo).length, 0)
    await s.post('/cari/moves', { partyType: 'customer', partyId: f.customer.id, kind: 'tahsilat', amount: 700, method: 'havale' })
    d = await s.data()
    assert.equal(balance(d, f.customer.id), 500)
    const move = d.cariMoves.find((m) => m.partyId === f.customer.id && m.cashId)
    assert.deepEqual([d.cash.find((c) => c.id === move.cashId).amount, d.cash.find((c) => c.id === move.cashId).type], [700, 'gelir'])
  })
  it('iskonto ara toplamı aşamaz', async () => {
    const wo = await workOrder(s, f, [labor(100)])
    assert.equal((await s.patch(`/work-orders/${wo}`, { discount: 101 })).status, 400)
    assert.equal((await s.patch(`/work-orders/${wo}`, { discount: -1 })).status, 400)
  })
})

describe('cari ve kasa', () => {
  it('açılış borcu müşteriyle birlikte yazılır, kasaya girmez', async () => {
    const before = (await s.data()).cash.length
    const { data } = (await s.post('/customers', { name: 'Eski Borçlu', phone: '05329998877', openingDebt: 250.5 })).body
    assert.equal(balance(data, data.customers.at(-1).id), 250.5)
    assert.equal(data.cash.length, before)
  })
  it('elle girilen hareket silinince kasa kaydı da silinir', async () => {
    await s.post('/cari/moves', { partyType: 'customer', partyId: f.customer.id, kind: 'tahsilat', amount: 40 })
    const m = (await s.data()).cariMoves.find((x) => x.partyId === f.customer.id)
    assert.equal((await s.del(`/cash/${m.cashId}`)).status, 409, 'kasadan tek başına silinemez')
    assert.equal((await s.patch(`/cash/${m.cashId}`, { amount: 1 })).status, 409)
    await s.del(`/cari/moves/${m.id}`)
    const d = await s.data()
    assert.ok(!d.cash.some((c) => c.id === m.cashId))
    assert.equal(balance(d, f.customer.id), 0)
  })
  it('iş emri kaynaklı cari hareket ve kasa kaydı silinemez', async () => {
    const w1 = await workOrder(s, f, [labor(10)]), w2 = await workOrder(s, f, [labor(10)])
    await s.post(`/work-orders/${w1}/charge`, {})
    await s.post(`/work-orders/${w2}/collect`, {})
    const d = await s.data()
    assert.equal((await s.del(`/cari/moves/${d.cariMoves.find((m) => m.refId === w1).id}`)).status, 409)
    const c = d.cash.find((x) => x.workOrderId === w2).id
    assert.equal((await s.del(`/cash/${c}`)).status, 409)
    assert.equal((await s.patch(`/cash/${c}`, { amount: 1 })).status, 409)
  })
  it('sıfır, negatif ve geçersiz tutar reddedilir', async () => {
    for (const amount of [0, -5, 'abc', null]) {
      assert.equal((await s.post('/cari/moves', { partyType: 'customer', partyId: f.customer.id, kind: 'borc', amount })).status, 400)
      assert.equal((await s.post('/cash', { date: '2026-01-01', type: 'gelir', amount, desc: 'x' })).status, 400)
    }
    assert.equal((await s.post('/cari/moves', { partyType: 'customer', partyId: f.customer.id, kind: 'odeme', amount: 5 })).status, 400)
    assert.equal((await s.post('/cash', { date: '2026-13-45', type: 'gelir', amount: 5, desc: 'x' })).status, 400, 'olmayan tarih')
  })
  it('kaydı olan müşteri, araç, parça ve tedarikçi silinemez', async () => {
    await workOrder(s, f, [{ type: 'parca', stockId: f.part.id, qty: 1, price: 1 }])
    await s.post('/cari/moves', { partyType: 'supplier', partyId: f.supplier.id, kind: 'borc', amount: 5 })
    for (const p of [`/customers/${f.customer.id}`, `/vehicles/${f.vehicle.id}`, `/stock/${f.part.id}`, `/suppliers/${f.supplier.id}`]) assert.equal((await s.del(p)).status, 409, p)
  })
  it('teklifte kullanılan araç, parça ve hizmet silinince sunucu hatası olmaz', async () => {
    const svc = (await s.post('/services', { name: 'Hizmet' })).body.data.services.find((x) => x.name === 'Hizmet').id
    const r = await s.post('/quotes', { customerId: f.customer.id, vehicleId: f.vehicle.id, items: [{ type: 'parca', stockId: f.part.id, qty: 1, price: 1 }, { ...labor(1), serviceId: svc }] })
    assert.equal(r.status, 201)
    assert.equal((await s.del(`/vehicles/${f.vehicle.id}`)).status, 409)
    for (const p of [`/stock/${f.part.id}`, `/services/${svc}`]) assert.notEqual((await s.del(p)).status, 500, p)
  })
  it('geçmişi olan aracı devralan müşteri silinirken sunucu hatası olmaz', async () => {
    const g = await fixtures(s)
    await workOrder(s, f)
    assert.equal((await s.patch(`/vehicles/${f.vehicle.id}`, { customerId: g.customer.id })).status, 200)
    assert.equal((await s.del(`/customers/${g.customer.id}`)).status, 409)
  })
})

describe('parça siparişi', () => {
  const order = async (body = {}) => (await s.post('/purchase-orders', { supplierId: f.supplier.id, items: [{ stockId: f.part.id, qty: 10, cost: 120 }], ...body })).body.id

  it('kısmi ve tam teslim: stok ve borç gelen kadar artar', async () => {
    const po = await order()
    let d = await s.data()
    assert.equal(balance(d, f.supplier.id), 0, 'sipariş tek başına borç değildir')
    const item = findPo(d, po).items[0].id
    await s.post(`/purchase-orders/${po}/receive`, { items: { [item]: 4 } })
    d = await s.data()
    assert.deepEqual([findPo(d, po).status, await qtyOf(), balance(d, f.supplier.id), findPo(d, po).debt], ['kismi', 14, -480, 480])
    await s.post(`/purchase-orders/${po}/receive`, { items: { [item]: 999 } })
    d = await s.data()
    assert.deepEqual([findPo(d, po).status, await qtyOf(), balance(d, f.supplier.id)], ['teslim', 20, -1200])
    assert.equal((await s.post(`/purchase-orders/${po}/receive`, {})).status, 409)
  })
  it('gövdesiz teslim alma kalan her şeyi alır', async () => {
    const po = await order()
    assert.equal((await s.post(`/purchase-orders/${po}/receive`)).status, 200)
    assert.equal(await qtyOf(), 20)
  })
  it('ödeme kasadan çıkar, borcu düşürür, fazlası reddedilir', async () => {
    const po = await order()
    await s.post(`/purchase-orders/${po}/receive`, {})
    assert.equal((await s.post(`/purchase-orders/${po}/pay`, { amount: 1200.01 })).status, 400)
    assert.equal((await s.post(`/purchase-orders/${po}/pay`, { amount: 500, method: 'havale' })).status, 200)
    let d = await s.data()
    assert.deepEqual([findPo(d, po).paid, findPo(d, po).debt, balance(d, f.supplier.id)], [500, 700, -700])
    const c = d.cash.find((x) => x.poId === po)
    assert.deepEqual([c.type, c.amount, c.method], ['gider', 500, 'havale'])
    assert.equal((await s.del(`/cash/${c.id}`)).status, 409)
    await s.post('/cari/moves', { partyType: 'supplier', partyId: f.supplier.id, kind: 'odeme', amount: 700 })
    d = await s.data()
    assert.deepEqual([findPo(d, po).debt, balance(d, f.supplier.id)], [0, 0])
    assert.equal((await s.post(`/purchase-orders/${po}/pay`, { amount: 1 })).status, 400)
  })
  it('genel ödeme en eski siparişten başlayarak dağılır', async () => {
    const p1 = await order(), p2 = await order()
    await s.post(`/purchase-orders/${p1}/receive`, {})
    await s.post(`/purchase-orders/${p2}/receive`, {})
    await s.post('/cari/moves', { partyType: 'supplier', partyId: f.supplier.id, kind: 'odeme', amount: 1500 })
    const d = await s.data()
    assert.deepEqual([findPo(d, p1).debt, findPo(d, p2).debt, balance(d, f.supplier.id)], [0, 900, -900])
  })
  it('kayıtsız parçacı: cariye yazılmaz, ödenmemiş tutar siparişte kalır', async () => {
    const po = await order({ supplierId: null, supplierName: 'Köşedeki parçacı' })
    await s.post(`/purchase-orders/${po}/receive`, {})
    assert.equal(findPo(await s.data(), po).debt, 1200)
    await s.post(`/purchase-orders/${po}/pay`, { amount: 1200 })
    assert.equal(findPo(await s.data(), po).debt, 0)
  })
  it('tedarikçisiz sipariş teslim alınamaz ve ödenemez', async () => {
    const po = await order({ supplierId: null })
    assert.equal(findPo(await s.data(), po).status, 'verilecek')
    assert.equal((await s.post(`/purchase-orders/${po}/receive`, {})).status, 409)
    assert.equal((await s.post(`/purchase-orders/${po}/pay`, { amount: 1 })).status, 409)
  })
  it('ödenmiş ya da parçası gelmiş sipariş iptal edilemez, kalemi değişmez', async () => {
    const po = await order()
    await s.post(`/purchase-orders/${po}/pay`, { amount: 10 })
    assert.equal((await s.post(`/purchase-orders/${po}/cancel`, {})).status, 409)
    const p2 = await order()
    await s.post(`/purchase-orders/${p2}/receive`, {})
    assert.equal((await s.post(`/purchase-orders/${p2}/cancel`, {})).status, 409)
    assert.equal((await s.patch(`/purchase-orders/${p2}`, { items: [{ name: 'X', qty: 1, cost: 1 }] })).status, 409)
  })
  it('ödenen siparişin tutarı, ödenenin altına düşürülemez', async () => {
    const po = await order()
    await s.post(`/purchase-orders/${po}/pay`, { amount: 1000 })
    assert.equal((await s.patch(`/purchase-orders/${po}`, { items: [{ name: 'X', qty: 1, cost: 1 }] })).status, 409)
  })
  it('kâr marjlı parçada alış değişince satış güncellenir', async () => {
    await s.patch(`/stock/${f.part.id}`, { priceMode: 'marj', margin: 50 })
    const po = await order()
    await s.post(`/purchase-orders/${po}/receive`, { updateCost: true })
    const p = (await s.data()).stock.find((x) => x.id === f.part.id)
    assert.deepEqual([p.buy, p.sell], [120, 180])
  })
})

describe('teklif', () => {
  const quote = (body = {}) => s.post('/quotes', { customerId: f.customer.id, vehicleId: f.vehicle.id, items: [{ type: 'parca', stockId: f.part.id, qty: 2, price: 150 }, labor(100)], ...body })
  it('teklif stoğu düşürmez; iş emrine çevrilince bir kez düşürür', async () => {
    const q = (await quote({ discount: 20 })).body.id
    assert.equal(await qtyOf(), 10)
    const { body } = await s.post(`/quotes/${q}/convert`, {})
    assert.equal(await qtyOf(), 8)
    const wo = findWo(await s.data(), body.id)
    assert.deepEqual([wo.items.length, wo.discount], [2, 20])
    assert.equal((await s.post(`/quotes/${q}/convert`, {})).status, 409)
    assert.equal((await s.del(`/quotes/${q}`)).status, 409)
    assert.equal(await qtyOf(), 8)
  })
  it('reddedilen teklif çevrilemez', async () => {
    const q = (await quote()).body.id
    await s.patch(`/quotes/${q}`, { status: 'reddedildi' })
    assert.equal((await s.post(`/quotes/${q}/convert`, {})).status, 409)
  })
  it('iskonto ara toplamı aşamaz', async () => {
    assert.equal((await quote({ discount: 401 })).status, 400)
    const q = (await quote()).body.id
    assert.equal((await s.patch(`/quotes/${q}`, { discount: 401 })).status, 400)
  })
})
