// Giriş, oturum, abonelik, iki adımlı doğrulama ve platform yönetimi
import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { currentStep, hotp } from '../server/totp.js'
import { PASSWORD, startApp } from './helper.js'

let app
before(async () => { app = await startApp() })
after(() => app.stop())

describe('kayıt ve oturum', () => {
  it('sözleşme onayı olmadan kayıt açılmaz', async () => {
    const r = await app.call('/auth/register', { method: 'POST', body: { email: 'x@example.test', password: PASSWORD, name: 'X', shopName: 'X' } })
    assert.equal(r.status, 400)
    assert.equal(r.cookie, undefined)
  })
  it('kısa şifre ve tekrar eden e-posta reddedilir', async () => {
    await app.shop('tekrar')
    const reg = (email, password) => app.call('/auth/register', { method: 'POST', body: { email, password, name: 'X', shopName: 'X', acceptTerms: true } })
    assert.equal((await reg('kisa@example.test', '123')).status, 400)
    assert.equal((await reg('TEKRAR@example.test', PASSWORD)).status, 409)
  })
  it('oturumsuz istek 401 alır', async () => {
    for (const p of ['/data', '/staff', '/auth/me', '/audit', '/admin/overview']) assert.equal((await app.call(p)).status, 401, p)
  })
  it('gövdesiz istek sunucu hatası vermez', async () => {
    assert.equal((await app.call('/auth/login', { method: 'POST' })).status, 401)
  })
  it('hesap bilgisi şifre ve gizli anahtar içermez', async () => {
    const s = await app.shop('gizli')
    assert.doesNotMatch(JSON.stringify((await s.get('/auth/me')).body), /scrypt|password_hash|totp_secret|recovery_codes/)
  })
  it('çıkıştan sonra oturum geçersizdir', async () => {
    const s = await app.shop('cikis')
    await s.post('/auth/logout')
    assert.equal((await s.get('/data')).status, 401)
  })
  it('pasif personelin oturumu kapanır, yeniden giremez', async () => {
    const s = await app.shop('pasif')
    const p = await app.staff(s, 'danisman')
    assert.equal((await p.get('/data')).status, 200)
    await s.patch(`/staff/${p.id}`, { active: false })
    assert.equal((await p.get('/data')).status, 401)
    assert.equal((await app.login(p.email)).status, 403)
  })
  it('yönetici olmayan personel ekleyemez', async () => {
    const s = await app.shop('yetkisiz')
    const p = await app.staff(s, 'danisman')
    assert.equal((await p.post('/staff', { name: 'A', email: 'a1@example.test', role: 'yonetici', password: PASSWORD })).status, 403)
  })
})

describe('servis iki adımlı doğrulama', () => {
  it('açıkken şifre tek başına yetmez; kod bir kez kullanılır', async () => {
    const s = await app.shop('ikiadim')
    const { secret } = (await s.post('/auth/2fa/setup')).body
    const step = currentStep()
    const en = await s.post('/auth/2fa/enable', { code: hotp(secret, step) })
    assert.equal(en.body.recoveryCodes.length, 8)
    const l = await app.call('/auth/login', { method: 'POST', body: { email: s.email, password: PASSWORD } })
    assert.equal(l.body.need2fa, true)
    assert.equal(l.cookie, undefined)
    const second = (code) => app.call('/auth/login/2fa', { method: 'POST', body: { ticket: l.body.ticket, code } })
    assert.equal((await second(hotp(secret, step))).status, 401)
    const ok = await second(en.body.recoveryCodes[0])
    assert.equal(ok.status, 200)
    assert.equal(ok.body.recoveryLeft, 7)
  })
})

describe('abonelik', () => {
  it('süresi dolan servis okur ama yazamaz; askıdaki servis hiç giremez', async () => {
    const s = await app.shop('abone')
    const admin = await app.admin()
    await admin.patch(`/admin/shops/${s.id}/billing`, { endsAt: '2020-01-01' })
    assert.equal((await s.get('/data')).status, 200)
    assert.equal((await s.post('/customers', { name: 'A', phone: '05321112233' })).status, 402)
    await admin.post(`/admin/shops/${s.id}/extend`, { days: 30 })
    assert.equal((await s.post('/customers', { name: 'A', phone: '05321112233' })).status, 201)
    await admin.post(`/admin/shops/${s.id}/suspend`, { reason: 'test' })
    assert.equal((await s.get('/data')).status, 403)
    await admin.post(`/admin/shops/${s.id}/resume`)
    assert.equal((await s.get('/data')).status, 200)
  })
})

describe('platform yönetimi', () => {
  it('servis oturumu yönetim uçlarında geçmez', async () => {
    const s = await app.shop('sizma')
    for (const p of ['/admin/overview', '/admin/backups', '/admin/log']) assert.equal((await s.get(p)).status, 401, p)
    assert.equal((await s.put(`/admin/shops/${s.id}/features/scan`, { enabled: true })).status, 401)
  })
  it('servis özelliği yalnızca açılan serviste çalışır', async () => {
    const a = await app.shop('ozellik-a'), b = await app.shop('ozellik-b')
    const admin = await app.admin()
    assert.equal((await a.post('/scan/plaka', {})).status, 403)
    await admin.put(`/admin/shops/${a.id}/features/scan`, { enabled: true })
    assert.notEqual((await a.post('/scan/plaka', {})).status, 403)
    assert.equal((await b.post('/scan/plaka', {})).status, 403)
  })
  it('servis silmek ad ve yönetici şifresi ister; yalnızca o servisi siler', async () => {
    const a = await app.shop('silinecek'), b = await app.shop('kalacak')
    await a.post('/customers', { name: 'A', phone: '05321112233' })
    await b.post('/customers', { name: 'B', phone: '05321112233' })
    const admin = await app.admin()
    const del = (body) => admin.del(`/admin/shops/${a.id}`, body)
    assert.equal((await del({ confirmName: 'yanlış', adminPassword: admin.password })).status, 400)
    assert.equal((await del({ confirmName: 'silinecek servis', adminPassword: 'yanlış' })).status, 400)
    assert.equal((await del({ confirmName: 'silinecek servis', adminPassword: admin.password })).status, 200)
    assert.equal((await a.get('/data')).status, 401)
    assert.equal((await b.data()).customers.length, 1)
    app.sql((d) => assert.equal(d.prepare('SELECT COUNT(*) AS n FROM customers WHERE shop_id = ?').get(a.id).n, 0))
  })
  it('yönetici iki adımlı doğrulaması', async () => {
    const admin = await app.admin()
    assert.equal((await admin.post('/admin/2fa/setup', { adminPassword: 'yanlış' })).status, 400)
    const { secret } = (await admin.post('/admin/2fa/setup', { adminPassword: admin.password })).body
    const step = currentStep()
    const en = await admin.post('/admin/2fa/enable', { code: hotp(secret, step) })
    assert.equal(en.status, 200)
    const cred = { email: admin.email, password: admin.password }
    const l = await app.call('/admin/login', { method: 'POST', body: cred })
    assert.equal(l.cookie, undefined)
    const second = (code) => app.call('/admin/login/2fa', { method: 'POST', body: { ticket: l.body.ticket, code } })
    assert.equal((await second(hotp(secret, step))).status, 401)
    assert.equal((await second(en.body.recoveryCodes[0])).status, 200)
    assert.equal((await second(en.body.recoveryCodes[1])).status, 401, 'bilet tek kullanımlık')
    assert.equal(app.script('server/createAdmin.js', admin.email, '--iki-adim-sifirla').status, 0)
    assert.ok((await app.call('/admin/login', { method: 'POST', body: cred })).cookie)
  })
})

// En sonda: IP sınırı dolduğu için bu dosyada sonrasında giriş yapılamaz
describe('kaba kuvvet koruması', () => {
  it('10 hatalı denemeden sonra doğru şifre de bekletilir', async () => {
    const s = await app.shop('kaba')
    let last
    for (let i = 0; i < 12; i++) last = await app.call('/auth/login', { method: 'POST', body: { email: s.email, password: 'yanlış' } })
    assert.equal(last.status, 429)
    assert.equal((await app.login(s.email)).status, 429)
  })
})
