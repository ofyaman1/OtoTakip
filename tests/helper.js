// Test yardımcıları. Her test dosyası geçici bir veritabanıyla kendi sunucusunu açar; gerçek verilere dokunmaz.
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
export const PASSWORD = 'deneme-12345'

const freePort = () => new Promise((resolve, reject) => {
  const s = createServer().once('error', reject)
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)) })
})

export async function startApp({ production = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'ototakip-test-'))
  const port = await freePort()
  // Yayın kipinde çalışma klasörü geçicidir: .env bulunmaz, yalnızca derlenmiş site bağlanır
  const cwd = production ? dir : ROOT
  if (production) {
    mkdirSync(join(dir, 'dist', 'assets'), { recursive: true })
    writeFileSync(join(dir, 'dist', 'index.html'), '<!doctype html><title>test</title>')
    writeFileSync(join(dir, '.env'), 'SMTP_USER=gizli\n')
  }
  // .env okunmaz (NODE_ENV=test) ve dış servis ayarları temizlenir: testten e-posta ya da ücretli istek çıkmaz
  const env = { ...process.env }
  for (const k of Object.keys(env)) if (/^(SMTP_|MAIL_|ANTHROPIC_|BACKUP_|APP_URL|NODE_OPTIONS|NODE_TEST_CONTEXT)/i.test(k)) delete env[k]
  Object.assign(env, { NODE_ENV: production ? 'production' : 'test', DB_PATH: join(dir, 'test.db'), MAIL_OUTBOX: join(dir, 'mail'), API_PORT: String(port) })

  let output = ''
  let child
  const base = `http://127.0.0.1:${port}/api`
  const start = async () => {
    child = spawn(process.execPath, [join(ROOT, 'server/index.js')], { cwd, env })
    const proc = child
    child.stdout.on('data', (d) => { output += d })
    child.stderr.on('data', (d) => { output += d })
    for (let i = 0; i < 100; i++) {
      if (proc.exitCode !== null) throw new Error(`Sunucu açılamadı:\n${output}`)
      try { await fetch(`${base}/auth/me`); return } catch { await new Promise((r) => setTimeout(r, 100)) }
    }
    throw new Error(`Sunucu 10 saniyede açılmadı:\n${output}`)
  }
  const halt = async () => {
    if (!child || child.exitCode !== null || child.signalCode) return
    const closed = new Promise((r) => child.once('exit', r))
    child.kill()
    await closed
  }
  await start()

  // İstek: { status, body, cookie }
  const call = async (path, { method = 'GET', body, cookie } = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: { ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
    return { status: res.status, body: await res.json().catch(() => null), cookie: res.headers.get('set-cookie')?.split(';')[0] }
  }

  const client = (cookie) => {
    const send = (method) => (path, body) => call(path, { method, body, cookie })
    const c = {
      cookie, get: send('GET'), post: send('POST'), patch: send('PATCH'), put: send('PUT'), del: send('DELETE'),
      data: async () => (await c.get('/data')).body.data,
    }
    return c
  }

  return {
    call, env, client, start, halt,
    output: () => output,
    sql: (fn) => { const d = new DatabaseSync(env.DB_PATH); try { return fn(d) } finally { d.close() } },
    script: (...args) => spawnSync(process.execPath, args, { cwd: ROOT, env, encoding: 'utf8' }),
    stop: async () => { await halt(); rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }) },

    // Yeni servis açar, sahibinin oturumunu döndürür
    async shop(name) {
      const r = await call('/auth/register', { method: 'POST', body: { email: `${name}@example.test`, password: PASSWORD, name, shopName: `${name} servis`, withDemo: false, acceptTerms: true } })
      if (r.status !== 201) throw new Error(`Kayıt başarısız: ${JSON.stringify(r.body)}`)
      return Object.assign(client(r.cookie), { id: r.body.user.id, email: r.body.user.email })
    },

    async login(email, password = PASSWORD) {
      const r = await call('/auth/login', { method: 'POST', body: { email, password } })
      return r.cookie ? client(r.cookie) : r
    },

    // Servise personel ekler, oturumunu döndürür
    async staff(owner, role, email = `${role}-${Math.random().toString(36).slice(2, 8)}@example.test`) {
      const r = await owner.post('/staff', { name: `Personel ${role}`, email, role, password: PASSWORD })
      if (r.status !== 201) throw new Error(`Personel eklenemedi: ${JSON.stringify(r.body)}`)
      const id = r.body.staff.find((s) => s.email === email).id
      return Object.assign(await this.login(email), { id, email })
    },

    async admin() {
      const out = this.script('server/createAdmin.js', 'yonetici@example.test').stdout
      const password = /kaydedin\): (\S+)/.exec(out)[1]
      const r = await call('/admin/login', { method: 'POST', body: { email: 'yonetici@example.test', password } })
      return Object.assign(client(r.cookie), { email: 'yonetici@example.test', password })
    },
  }
}

let seq = 0
// Serviste örnek kayıtlar: müşteri + araç, parça, tedarikçi
export async function fixtures(c) {
  const n = ++seq
  const phone = `0532${String(1000000 + n)}`
  let { data } = (await c.post('/customers', { name: `Müşteri Örnek ${n}`, phone, vehicle: { plate: `34 TS ${100 + n}`, brand: 'Fiat', model: 'Egea' } })).body
  const customer = data.customers.at(-1)
  const vehicle = data.vehicles.find((v) => v.customerId === customer.id);
  ({ data } = (await c.post('/stock', { name: `Balata ${n}`, qty: 10, min: 2, buy: 100, sell: 150 })).body)
  const part = data.stock.at(-1);
  ({ data } = (await c.post('/suppliers', { name: `Tedarikçi ${n}` })).body)
  const supplier = data.suppliers.find((s) => s.name === `Tedarikçi ${n}`)
  return { customer, vehicle, part, supplier }
}

// Kalemli iş emri açar; kimliğini döndürür
export async function workOrder(c, f, items = []) {
  const r = await c.post('/work-orders', { customerId: f.customer.id, vehicleId: f.vehicle.id, complaint: 'Bakım' })
  if (r.status !== 201) throw new Error(`İş emri açılamadı: ${JSON.stringify(r.body)}`)
  for (const i of items) {
    const x = await c.post(`/work-orders/${r.body.id}/items`, i)
    if (x.status !== 201) throw new Error(`Kalem eklenemedi: ${JSON.stringify(x.body)}`)
  }
  return r.body.id
}

// Bakiye = borç − alacak
export const balance = (data, partyId) => Math.round(data.cariMoves.filter((m) => m.partyId === partyId).reduce((a, m) => a + (m.direction === 'debit' ? m.amount : -m.amount), 0) * 100) / 100
