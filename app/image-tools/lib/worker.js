// Runs the whole pipeline off the main thread:
// decode → crop → resize → watermark/flatten → encode.
import resize from '@jsquash/resize'
import { encode, FORMATS, fromMime } from './encode'

self.onmessage = async (e) => {
  const { id, file, settings, logo } = e.data
  try {
    const result = await processImage(file, settings, logo)
    self.postMessage({ id, ok: true, ...result }, [result.buffer])
  } catch (err) {
    self.postMessage({ id, ok: false, error: describeError(err) })
  }
}

function describeError(err) {
  const msg = String(err?.message || err)
  if (/decode|source image|InvalidStateError/i.test(msg)) {
    return "This browser can't read this file type."
  }
  return msg
}

function canvas(w, h) {
  const c = new OffscreenCanvas(w, h)
  const ctx = c.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  return [c, ctx]
}

// Center crop to the target aspect ratio
function cropRect(w, h, crop) {
  if (!crop.enabled) return { sx: 0, sy: 0, sw: w, sh: h }
  const rw = Number(crop.ratioW)
  const rh = Number(crop.ratioH)
  if (!rw || !rh) return { sx: 0, sy: 0, sw: w, sh: h }
  const target = rw / rh
  let sw = w
  let sh = Math.round(w / target)
  if (sh > h) {
    sh = h
    sw = Math.round(h * target)
  }
  return { sx: Math.round((w - sw) / 2), sy: Math.round((h - sh) / 2), sw, sh }
}

// Fit within the max box, never enlarge
function targetSize(w, h, rs) {
  if (!rs.enabled) return { width: w, height: h }
  const mw = Number(rs.maxWidth) || Infinity
  const mh = Number(rs.maxHeight) || Infinity
  const scale = Math.min(1, mw / w, mh / h)
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
  }
}

function placement(pos, w, h, ow, oh, margin) {
  const col = pos[1] === 'l' ? 0 : pos[1] === 'r' ? 2 : 1
  const row = pos[0] === 't' ? 0 : pos[0] === 'b' ? 2 : 1
  const x = col === 0 ? margin : col === 2 ? w - ow - margin : (w - ow) / 2
  const y = row === 0 ? margin : row === 2 ? h - oh - margin : (h - oh) / 2
  return { x, y }
}

async function drawWatermark(ctx, w, h, wm, logo) {
  const targetW = (w * wm.size) / 100
  const margin = Math.round(Math.min(w, h) * 0.03)
  ctx.save()
  ctx.globalAlpha = wm.opacity / 100

  if (wm.type === 'logo' && logo) {
    const bmp = await createImageBitmap(logo)
    const lw = targetW
    const lh = (bmp.height / bmp.width) * lw
    const { x, y } = placement(wm.position, w, h, lw, lh, margin)
    ctx.drawImage(bmp, x, y, lw, lh)
    bmp.close()
  } else if (wm.type === 'text' && wm.text.trim()) {
    const font = (px) => `600 ${px}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`
    ctx.font = font(100)
    const measured = ctx.measureText(wm.text).width || 1
    const px = Math.max(8, (100 * targetW) / measured)
    ctx.font = font(px)
    const tw = ctx.measureText(wm.text).width
    const th = px * 0.8
    const { x, y } = placement(wm.position, w, h, tw, th, margin)
    ctx.textBaseline = 'top'
    ctx.shadowColor = wm.color === '#000000' ? 'rgba(255,255,255,.35)' : 'rgba(0,0,0,.35)'
    ctx.shadowBlur = px * 0.15
    ctx.fillStyle = wm.color
    ctx.fillText(wm.text, x, y - px * 0.1)
  }
  ctx.restore()
}

async function processImage(file, s, logo) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const { sx, sy, sw, sh } = cropRect(bitmap.width, bitmap.height, s.crop)

  // 1. Crop
  const [, x1] = canvas(sw, sh)
  x1.drawImage(bitmap, sx, sy, sw, sh, 0, 0, sw, sh)
  bitmap.close()
  let data = x1.getImageData(0, 0, sw, sh)

  // 2. Resize (Lanczos3 in linear light)
  const { width, height } = targetSize(sw, sh, s.resize)
  if (width !== sw || height !== sh) {
    data = await resize(data, { width, height, method: 'lanczos3' })
  }

  // 3. Format
  const format = s.format === 'original' ? fromMime[file.type] || 'png' : s.format

  // 4. Watermark + flatten transparency for JPEG
  const needsCanvas = s.watermark.enabled || format === 'jpeg'
  if (needsCanvas) {
    const [c2, x2] = canvas(width, height)
    x2.putImageData(data, 0, 0)
    let out = c2
    if (format === 'jpeg') {
      const [c3, x3] = canvas(width, height)
      x3.fillStyle = s.background || '#ffffff'
      x3.fillRect(0, 0, width, height)
      x3.drawImage(c2, 0, 0)
      out = c3
    }
    const ctx = out.getContext('2d')
    if (s.watermark.enabled) await drawWatermark(ctx, width, height, s.watermark, logo)
    data = ctx.getImageData(0, 0, width, height)
  }

  // 5. Encode (re-encoding drops EXIF/GPS metadata)
  const buffer = await encode(data, format, s.quality, s.pngOptimize)

  return { buffer, width, height, ...FORMATS[format] }
}
