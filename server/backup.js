// Veritabanı yedekleri: günde bir otomatik, istenince elle. Her yedek alındıktan sonra açılıp denetlenir.
// Klasör: veritabanının yanındaki "yedek" (BACKUP_DIR ile değişir). BACKUP_COPY_DIR tanımlıysa ikinci kopya oraya yazılır.
import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { DB_PATH, db } from './db.js'

const DIR = resolve(process.env.BACKUP_DIR || join(dirname(DB_PATH), 'yedek'))
const COPY_DIR = process.env.BACKUP_COPY_DIR ? resolve(process.env.BACKUP_COPY_DIR) : null
const EVERY = 24 * 3600e3
const KEEP = { daily: 14, weekly: 8, manual: 10 }
// Yalnızca bu kalıba uyan dosyalar yönetilir ve silinir; klasördeki diğer dosyalara dokunulmaz
const NAME_RE = /^ototakip-(oto|elle)-(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)(\d\d)(\d{3})\.db$/

let lastError = null // { at, message }
let copyError = null

function listIn(dir) {
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .map((name) => {
      const m = NAME_RE.exec(name)
      if (!m) return null
      const [, kind, y, mo, d, h, mi, s, ms] = m
      return { name, kind, at: `${y}-${mo}-${d}T${h}:${mi}:${s}.${ms}Z`, size: statSync(join(dir, name)).size }
    })
    .filter(Boolean)
    .sort((a, b) => b.at.localeCompare(a.at))
}

// Yedek dosyasının sağlam ve okunabilir olduğunu doğrular
function verify(file) {
  const b = new DatabaseSync(file, { readOnly: true })
  try {
    const r = b.prepare('PRAGMA integrity_check').get().integrity_check
    if (r !== 'ok') throw new Error(`Yedek denetimi başarısız: ${r}`)
    b.prepare('SELECT COUNT(*) AS n FROM users').get()
  } finally {
    b.close()
  }
}

function prune(dir) {
  const files = listIn(dir)
  const keep = new Set(files.filter((f) => f.kind === 'elle').slice(0, KEEP.manual).map((f) => f.name))
  const auto = files.filter((f) => f.kind === 'oto')
  auto.slice(0, KEEP.daily).forEach((f) => keep.add(f.name))
  const weeks = new Set()
  for (const f of auto.slice(KEEP.daily)) {
    const week = Math.floor(Date.parse(f.at) / (7 * 864e5))
    if (weeks.has(week)) continue
    if (weeks.size >= KEEP.weekly) break
    weeks.add(week)
    keep.add(f.name)
  }
  for (const f of files) if (!keep.has(f.name)) rmSync(join(dir, f.name), { force: true })
}

export function createBackup(kind) {
  const stamp = new Date().toISOString().replace(/[-:.Z]/g, '').replace('T', '-')
  const name = `ototakip-${kind}-${stamp}.db`
  const tmp = join(DIR, `${name}.gecici`)
  try {
    mkdirSync(DIR, { recursive: true })
    db.prepare('VACUUM INTO ?').run(tmp) // tutarlı, tek dosyalık kopya (WAL dahil)
    verify(tmp)
    renameSync(tmp, join(DIR, name))
    lastError = null
  } catch (e) {
    lastError = { at: new Date().toISOString(), message: e.message }
    try { rmSync(tmp, { force: true }) } catch { /* klasöre erişilemiyor */ }
    throw e
  }
  if (COPY_DIR) {
    const part = join(COPY_DIR, `${name}.gecici`)
    try {
      mkdirSync(COPY_DIR, { recursive: true })
      copyFileSync(join(DIR, name), part)
      verify(part)
      renameSync(part, join(COPY_DIR, name))
      prune(COPY_DIR)
      copyError = null
    } catch (e) {
      copyError = { at: new Date().toISOString(), message: e.message }
      console.error('[yedek] ikinci kopya yazılamadı:', e.message)
      try { rmSync(part, { force: true }) } catch { /* klasöre erişilemiyor */ }
    }
  }
  try { prune(DIR) } catch (e) { console.error('[yedek] eski yedekler silinemedi:', e.message) }
  console.log(`[yedek] alındı: ${name}`)
  return name
}

export function backupStatus() {
  const files = listIn(DIR)
  const last = files[0]?.at || null
  return {
    files, copyDir: COPY_DIR, lastError, copyError, keep: KEEP, last,
    stale: !last || Date.now() - Date.parse(last) > 1.5 * EVERY,
  }
}

// İndirme için tam yol; yalnızca listedeki adlar kabul edilir
export function backupPath(name) {
  return listIn(DIR).some((f) => f.name === name) ? join(DIR, name) : null
}

export function startBackups() {
  const tick = () => {
    try {
      const last = listIn(DIR).find((f) => f.kind === 'oto')
      if (!last || Date.now() - Date.parse(last.at) >= EVERY) createBackup('oto')
    } catch (e) {
      console.error('[yedek] alınamadı:', e.message)
    }
  }
  setTimeout(tick, 5e3).unref()
  setInterval(tick, 3600e3).unref()
}
