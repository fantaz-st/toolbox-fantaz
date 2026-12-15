// Shared image encoding helpers
import encodeJpeg from '@jsquash/jpeg/encode.js'
import encodeWebp from '@jsquash/webp/encode.js'
import encodeAvif from '@jsquash/avif/encode.js'
import optimisePng from '@jsquash/oxipng/optimise.js'

export const FORMATS = {
  jpeg: { mime: 'image/jpeg', ext: 'jpg' },
  png: { mime: 'image/png', ext: 'png' },
  webp: { mime: 'image/webp', ext: 'webp' },
  avif: { mime: 'image/avif', ext: 'avif' },
}

export const fromMime = {
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
}

export async function encode(data, format, quality, pngOptimize) {
  const q = Number(quality)
  if (format === 'jpeg') return encodeJpeg(data, { quality: q })
  if (format === 'webp') return encodeWebp(data, { quality: q })
  if (format === 'avif') return encodeAvif(data, { quality: q, speed: 6 })
  if (pngOptimize) return optimisePng(data, { level: 2 })
  // Plain lossless PNG, no slow optimization pass
  const c = new OffscreenCanvas(data.width, data.height)
  c.getContext('2d').putImageData(data, 0, 0)
  return (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()
}
