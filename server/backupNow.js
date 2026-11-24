// Hemen yedek alır: npm run yedek
import './env.js'
import { createBackup } from './backup.js'

try {
  createBackup('elle')
} catch (e) {
  console.error('[yedek] alınamadı:', e.message)
  process.exit(1)
}
