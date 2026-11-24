import './env.js'
import express from 'express'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { authRouter, requireUser } from './auth.js'
import { apiRouter } from './api.js'
import { staffRouter } from './staff.js'
import { portalRouter } from './portal.js'
import { logoPublicRouter, shopRouter } from './shop.js'
import { configRouter } from './config.js'
import { messagesRouter } from './messages.js'
import { cariRouter, purchaseRouter, quotesRouter } from './commerce.js'
import { scanRouter } from './scan.js'
import { adminRouter } from './admin.js'
import { pricingRouter } from './pricing.js'
import { mailMode } from './mail.js'
import { legalRouter, siteRouter } from './site.js'
import { startTrialReminders } from './trialReminder.js'
import { startBackups } from './backup.js'
import { HttpError } from './errors.js'

const app = express()
// API_PORT kullanılır: geliştirme araçları PORT değişkenini Vite için ayarlayabiliyor
const PORT = Number(process.env.API_PORT) || 3001

app.disable('x-powered-by')
app.set('trust proxy', 'loopback')
app.use(express.json({ limit: '100kb' }))
// Gövdesiz istekte req.body tanımsız kalmasın
app.use((req, res, next) => { req.body ??= {}; next() })

app.use('/api/auth', authRouter)
app.use('/api/admin', adminRouter) // platform yönetimi; kendi oturum kontrolü var
app.use('/api/pricing', pricingRouter) // herkese açık fiyat listesi (tanıtım sayfası)
app.use('/api/site', siteRouter) // herkese açık tanıtım sayfası içeriği ve görselleri
app.use('/api/legal', legalRouter) // herkese açık yasal metinler
app.use('/api/portal', portalRouter) // giriş gerektirmez; anahtarla erişilir
app.use('/api/staff', requireUser, staffRouter)
app.use('/api/shop/logo', logoPublicRouter) // GET herkese açık; POST/DELETE aşağıdaki korumalı yola düşer
app.use('/api/shop', requireUser, shopRouter)
app.use('/api/config', requireUser, configRouter)
app.use('/api/messages', requireUser, messagesRouter)
app.use('/api/purchase-orders', requireUser, purchaseRouter)
app.use('/api/quotes', requireUser, quotesRouter)
app.use('/api/cari', requireUser, cariRouter)
app.use('/api/scan', requireUser, scanRouter)
app.use('/api', requireUser, apiRouter)
app.use('/api', (req, res) => res.status(404).json({ error: 'Bulunamadı.' }))

// Üretimde derlenmiş frontend'i sun (npm run build sonrası)
const dist = resolve('dist')
if (existsSync(dist)) {
  app.use(express.static(dist))
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile(resolve(dist, 'index.html')))
}

// Hata yakalayıcı: HttpError mesajları kullanıcıya, diğerleri genel mesajla
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  // Express'in kendi hataları (gövde ayrıştırma, boyut) Türkçe mesajla döner
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Dosya çok büyük.' })
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Geçersiz istek.' })
  // Bizim fırlattığımız HttpError'lar (502/503 dahil) mesajıyla döner; Express'in 4xx hataları da
  if (err instanceof HttpError || (err.status && err.status < 500)) return res.status(err.status).json({ error: err.message })
  console.error(err)
  res.status(500).json({ error: 'Sunucu hatası. Lütfen tekrar deneyin.' })
})

app.listen(PORT, () => {
  console.log(`OtoTakip API http://localhost:${PORT} adresinde çalışıyor`)
  console.log(mailMode === 'smtp' ? '[e-posta] SMTP ile gönderiliyor' : '[e-posta] SMTP_HOST tanımlı değil: e-postalar data/mail-outbox klasörüne yazılacak')
  startTrialReminders()
  startBackups()
})
