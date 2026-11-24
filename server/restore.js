// Yedekten geri yükleme. Önce sunucuyu durdurun, sonra:
//   npm run yedek:geri -- data/yedek/ototakip-oto-....db
// Mevcut veritabanı silinmez; "geri-yukleme-oncesi" adıyla yedek klasörüne kopyalanır.
import './env.js'
import { copyFileSync, existsSync, mkdirSync, renameSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const fail = (m) => { console.error(m); process.exit(1) }
if (!process.argv[2]) fail('Kullanım: npm run yedek:geri -- <yedek dosyası>')
const src = resolve(process.argv[2])
const target = resolve(process.env.DB_PATH || 'data/ototakip.db')
if (!existsSync(src)) fail(`Dosya bulunamadı: ${src}`)
if (src === target) fail('Yedek dosyası, kullanılan veritabanının kendisi olamaz.')

// Yedeğin kopyası hazırlanır ve denetlenir; içindeki açık oturumlar kapatılır
const tmp = `${target}.geri`
const cleanTmp = () => { for (const x of ['', '-wal', '-shm', '-journal']) rmSync(tmp + x, { force: true }) }
let count
let problem
try {
  mkdirSync(dirname(target), { recursive: true })
  cleanTmp()
  copyFileSync(src, tmp)
  const b = new DatabaseSync(tmp)
  try {
    if (b.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') throw new Error('dosya bozuk')
    count = b.prepare('SELECT COUNT(*) AS n FROM users').get().n
    b.exec('DELETE FROM sessions; DELETE FROM admin_sessions; PRAGMA journal_mode = DELETE;')
  } finally {
    b.close()
  }
} catch (e) {
  problem = e.message
}
if (problem) { cleanTmp(); fail(`Yedek kullanılamıyor: ${problem}. Veritabanına dokunulmadı.`) }

if (existsSync(target)) {
  // Başka bir bağlantı açıkken günlük kipi değiştirilemez: sunucunun durduğu böyle anlaşılır
  try {
    const cur = new DatabaseSync(target)
    try { cur.exec('PRAGMA journal_mode = DELETE') } finally { cur.close() }
  } catch (e) {
    problem = /locked|busy/i.test(e.message)
      ? 'Sunucu çalışıyor. Önce durdurun (Ctrl + C), sonra yeniden deneyin. Veritabanına dokunulmadı.'
      : `Mevcut veritabanı açılamadı: ${e.message}`
  }
  if (problem && /locked|Sunucu/.test(problem)) { cleanTmp(); fail(problem) }
  // Bozuk veritabanı da olduğu gibi saklanır (günlük dosyalarıyla birlikte), sonra yerine yedek konur
  const dir = resolve(process.env.BACKUP_DIR || join(dirname(target), 'yedek'))
  mkdirSync(dir, { recursive: true })
  const saved = join(dir, `geri-yukleme-oncesi-${new Date().toISOString().replace(/[:.]/g, '-')}.db`)
  for (const x of ['', '-wal', '-shm']) if (existsSync(target + x)) copyFileSync(target + x, saved + x)
  if (problem) console.log(`${problem} Bozuk dosya saklanıp yerine yedek konuyor.`)
  console.log(`Önceki veritabanı saklandı: ${saved}`)
  for (const x of ['-wal', '-shm']) rmSync(target + x, { force: true }) // eski günlük yeni dosyaya uygulanmamalı
}
renameSync(tmp, target)
console.log(`Geri yüklendi: ${src} (${count} kullanıcı). Açık oturumlar kapatıldı. Sunucuyu başlatabilirsiniz.`)
