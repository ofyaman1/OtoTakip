// Yayın ayarları: sağlık ucu, güvenlik başlıkları, düzgün kapanma
import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { startApp } from './helper.js'

let app, base
before(async () => { app = await startApp({ production: true }); base = `http://127.0.0.1:${app.env.API_PORT}` })
after(() => app.stop())

it('sağlık ucu oturumsuz yanıt verir', async () => {
  const r = await app.call('/health')
  assert.deepEqual([r.status, r.body], [200, { ok: true }])
})

it('güvenlik başlıkları eklenir, sunucu türü gizlenir', async () => {
  const { headers } = await fetch(`${base}/api/health`)
  assert.equal(headers.get('x-content-type-options'), 'nosniff')
  assert.equal(headers.get('x-frame-options'), 'DENY')
  assert.match(headers.get('content-security-policy'), /frame-ancestors 'none'/)
  assert.match(headers.get('strict-transport-security'), /max-age=\d+/)
  assert.equal(headers.get('x-powered-by'), null)
})

it('oturum çerezi yayında Secure ve HttpOnly olur', async () => {
  const r = await fetch(`${base}/api/auth/register`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'y@example.test', password: 'deneme-12345', name: 'Y', shopName: 'Y', acceptTerms: true }),
  })
  assert.match(r.headers.get('set-cookie'), /HttpOnly.*Secure|Secure.*HttpOnly/i)
})

it('kaynak kod, veritabanı ve ayar dosyaları siteden indirilemez', async () => {
  for (const p of ['/.env', '/data/ototakip.db', '/server/index.js', '/package.json', '/.git/config', '/..%2f.env', '/assets/..%2f..%2fpackage.json']) {
    const r = await fetch(base + p)
    const text = await r.text()
    assert.ok(!/SMTP_|SQLite format|import express|"dependencies"|\[core\]/.test(text), p)
  }
})

it('olmayan derleme dosyası ana sayfa yerine 404 döner', async () => {
  assert.equal((await fetch(`${base}/assets/yok-123.js`)).status, 404)
})
