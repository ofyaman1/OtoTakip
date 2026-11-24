// Yedek alma, indirme ve geri yükleme
import assert from 'node:assert/strict'
import { readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { after, before, it } from 'node:test'
import { startApp } from './helper.js'

let app, admin, shop, dir
before(async () => {
  app = await startApp()
  admin = await app.admin()
  shop = await app.shop('yedek')
  dir = join(dirname(app.env.DB_PATH), 'yedek')
})
after(() => app.stop())

it('yedek alınır, indirmek yönetici şifresi ister, klasör dışına çıkılamaz', async () => {
  const r = await admin.post('/admin/backups')
  assert.equal(r.status, 200)
  const { name } = r.body.files[0]
  const dl = (n, adminPassword) => admin.post(`/admin/backups/${n}/download`, { adminPassword })
  assert.equal((await dl(name, 'yanlış')).status, 400)
  assert.equal((await dl('..%2Ftest.db', admin.password)).status, 404)
  assert.equal((await dl(name, admin.password)).status, 200)
})

it('eski yedekler silinir, yabancı dosyaya dokunulmaz', async () => {
  const stamp = (days) => new Date(Date.now() - days * 864e5).toISOString().replace(/[-:.Z]/g, '').replace('T', '-')
  for (let i = 2; i < 14; i++) writeFileSync(join(dir, `ototakip-elle-${stamp(i)}.db`), 'x')
  for (let i = 2; i < 102; i++) writeFileSync(join(dir, `ototakip-oto-${stamp(i)}.db`), 'x')
  writeFileSync(join(dir, 'baska.db'), 'x')
  await admin.post('/admin/backups')
  const files = readdirSync(dir)
  assert.equal(files.filter((f) => f.startsWith('ototakip-elle-')).length, 10)
  assert.equal(files.filter((f) => f.startsWith('ototakip-oto-')).length, 22)
  assert.ok(files.includes('baska.db'))
})

it('geri yükleme: sunucu açıkken reddedilir, kapalıyken önceki hâle döner', async () => {
  const { name } = (await admin.post('/admin/backups')).body.files[0]
  await shop.post('/customers', { name: 'Yedekten sonra', phone: '05321112233' })
  const restore = (f) => app.script('server/restore.js', join(dir, f))
  assert.equal(restore(name).status, 1)
  assert.equal((await shop.data()).customers.length, 1)
  await app.halt()
  assert.equal(restore('baska.db').status, 1, 'bozuk yedek reddedilir')
  assert.equal(restore(name).status, 0)
  await app.start()
  assert.equal((await shop.get('/data')).status, 401, 'oturumlar kapanır')
  const again = await app.login(shop.email)
  assert.equal((await again.data()).customers.length, 0)
  assert.ok(readdirSync(dir).some((f) => f.startsWith('geri-yukleme-oncesi-')))
})
