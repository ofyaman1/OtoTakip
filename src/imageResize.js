// Logoyu yüklemeden önce tarayıcıda küçültür ve sıkıştırır.
// SVG dahil tarayıcının açabildiği her görsel PNG'ye (gerekirse JPEG'e) çevrilir;
// böylece sunucuya hiçbir zaman SVG ya da büyük dosya gitmez.

const MAX_INPUT = 10 * 1024 * 1024 // seçilen dosya en fazla 10 MB
const MAX_OUTPUT = 480 * 1024 // sunucu sınırı 512 KB; biraz pay bırakılır
const MAX_SIDE = 600 // en uzun kenar (piksel)

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => { URL.revokeObjectURL(url); resolve(img) }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Görsel açılamadı. PNG, JPEG, WebP veya SVG seçin.')) }
    img.src = url
  })
}

const toBlob = (canvas, type, quality) => new Promise((r) => canvas.toBlob(r, type, quality))

// Ruhsat/plaka fotoğrafı: yazıların okunabilmesi için yeterince büyük ama sunucu sınırının (4 MB) altında JPEG
export async function prepareScan(file) {
  if (!file.type.startsWith('image/') && !/\.(heic|heif)$/i.test(file.name)) throw new Error('Lütfen bir fotoğraf seçin.')
  if (file.size > 25 * 1024 * 1024) throw new Error('Fotoğraf 25 MB\'tan büyük olamaz.')
  const img = await loadImage(file).catch(() => { throw new Error('Fotoğraf açılamadı. JPEG veya PNG deneyin.') })
  const w0 = img.naturalWidth, h0 = img.naturalHeight
  for (const [side, q] of [[2000, 0.85], [1600, 0.8], [1200, 0.75]]) {
    const scale = Math.min(1, side / Math.max(w0, h0))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(w0 * scale))
    canvas.height = Math.max(1, Math.round(h0 * scale))
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    const blob = await toBlob(canvas, 'image/jpeg', q)
    if (blob && blob.size <= 3.5 * 1024 * 1024) return blob
  }
  throw new Error('Fotoğraf küçültülemedi.')
}

export async function prepareLogo(file) {
  if (!file.type.startsWith('image/')) throw new Error('Lütfen bir görsel dosyası seçin.')
  if (file.size > MAX_INPUT) throw new Error('Dosya 10 MB\'tan büyük olamaz.')

  const img = await loadImage(file)
  // Boyutu belirtilmemiş SVG'ler 0 genişlikte gelebilir
  const w0 = img.naturalWidth || 400
  const h0 = img.naturalHeight || 400
  const scale = Math.min(1, MAX_SIDE / Math.max(w0, h0))
  const w = Math.max(1, Math.round(w0 * scale))
  const h = Math.max(1, Math.round(h0 * scale))

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, w, h)

  // Önce şeffaflığı koruyan PNG; çok büyükse beyaz zeminli JPEG
  let blob = await toBlob(canvas, 'image/png')
  if (blob && blob.size > MAX_OUTPUT) {
    const bg = document.createElement('canvas')
    bg.width = w
    bg.height = h
    const b = bg.getContext('2d')
    b.fillStyle = '#fff'
    b.fillRect(0, 0, w, h)
    b.drawImage(canvas, 0, 0)
    for (const q of [0.9, 0.8, 0.65]) {
      blob = await toBlob(bg, 'image/jpeg', q)
      if (blob && blob.size <= MAX_OUTPUT) break
    }
  }
  if (!blob || blob.size > MAX_OUTPUT) throw new Error('Görsel küçültülemedi. Daha sade bir logo deneyin.')
  return { blob, width: w, height: h }
}
