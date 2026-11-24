import { existsSync } from 'node:fs'

// Otomatik testler gerçek ayarları (e-posta vb.) kullanmaz
if (process.env.NODE_ENV !== 'test' && existsSync('.env')) process.loadEnvFile('.env')
