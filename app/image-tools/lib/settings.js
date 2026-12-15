export const defaultSettings = {
  format: 'webp',
  quality: 80,
  background: '#ffffff',
  resize: { enabled: true, maxWidth: 1920, maxHeight: 1920 },
  crop: { enabled: false, ratioW: 16, ratioH: 9 },
  watermark: {
    enabled: false,
    type: 'text',
    text: '',
    color: '#ffffff',
    position: 'br',
    size: 20,
    opacity: 70,
  },
  rename: '{name}',
}

export const modes = [
  ['resize', 'Resize'],
  ['convert', 'Convert'],
  ['optimize', 'Optimize'],
]

// Each workflow keeps its own settings, so switching never loses anything
export const modeDefaults = {
  resize: {
    ...defaultSettings,
    resize: { enabled: true, maxWidth: 2560, maxHeight: 2560 },
  },
  convert: { ...defaultSettings, format: 'jpeg', quality: 92 },
  optimize: defaultSettings,
}

// What the worker actually runs for each workflow
export function effectiveSettings(mode, s) {
  if (mode === 'resize') {
    // Same format, near-lossless quality, plain PNG: only the size changes
    return { ...s, format: 'original', quality: 95, pngOptimize: false, resize: { ...s.resize, enabled: true } }
  }
  if (mode === 'convert') {
    return {
      ...s,
      pngOptimize: false,
      resize: { enabled: false },
      crop: { enabled: false },
      watermark: { enabled: false },
    }
  }
  return { ...s, pngOptimize: true }
}

const merge = (patch) => ({
  ...defaultSettings,
  ...patch,
  resize: { ...defaultSettings.resize, ...patch.resize },
  crop: { ...defaultSettings.crop, ...patch.crop },
  watermark: { ...defaultSettings.watermark },
})

export const builtInPresets = [
  {
    id: 'long2560',
    mode: 'resize',
    name: 'Long edge 2560',
    settings: modeDefaults.resize,
  },
  {
    id: 'long1600',
    mode: 'resize',
    name: 'Long edge 1600',
    settings: { ...modeDefaults.resize, resize: { enabled: true, maxWidth: 1600, maxHeight: 1600 } },
  },
  {
    id: 'half',
    mode: 'resize',
    name: 'Long edge 1000',
    settings: { ...modeDefaults.resize, resize: { enabled: true, maxWidth: 1000, maxHeight: 1000 } },
  },
  { id: 'web', mode: 'optimize', name: 'Web optimized', settings: merge({}) },
  {
    id: 'og',
    mode: 'optimize',
    name: 'Open Graph 1200×630',
    settings: merge({
      format: 'jpeg',
      quality: 82,
      resize: { enabled: true, maxWidth: 1200, maxHeight: 630 },
      crop: { enabled: true, ratioW: 1200, ratioH: 630 },
      rename: '{name}-og',
    }),
  },
  {
    id: 'square',
    mode: 'optimize',
    name: 'Square 1080',
    settings: merge({
      format: 'jpeg',
      quality: 85,
      resize: { enabled: true, maxWidth: 1080, maxHeight: 1080 },
      crop: { enabled: true, ratioW: 1, ratioH: 1 },
    }),
  },
  {
    id: 'thumb',
    mode: 'optimize',
    name: 'Thumbnail 480',
    settings: merge({
      quality: 75,
      resize: { enabled: true, maxWidth: 480, maxHeight: 480 },
      rename: '{name}-thumb',
    }),
  },
  {
    id: 'avif',
    mode: 'optimize',
    name: 'AVIF, full size',
    settings: merge({ format: 'avif', quality: 60, resize: { enabled: false } }),
  },
]

export const ratios = [
  ['1:1', 1, 1],
  ['4:5', 4, 5],
  ['3:2', 3, 2],
  ['4:3', 4, 3],
  ['16:9', 16, 9],
  ['9:16', 9, 16],
  ['OG', 1200, 630],
]

const STORE = 'image-press:presets'
const SESSION = 'image-press:session'

// Last workflow and its settings, so the tool opens where you left off
export function loadSession() {
  try {
    const saved = JSON.parse(localStorage.getItem(SESSION))
    if (saved?.mode && saved.byMode) return { mode: saved.mode, byMode: { ...modeDefaults, ...saved.byMode } }
  } catch {
    // ignore
  }
  return { mode: 'optimize', byMode: { ...modeDefaults } }
}

export function saveSession(mode, byMode) {
  try {
    localStorage.setItem(SESSION, JSON.stringify({ mode, byMode }))
  } catch {
    // storage full (a large logo): skip remembering
  }
}

export function loadPresets() {
  try {
    return JSON.parse(localStorage.getItem(STORE)) || []
  } catch {
    return []
  }
}

export function savePresets(list) {
  try {
    localStorage.setItem(STORE, JSON.stringify(list))
    return true
  } catch {
    return false
  }
}

// {name} {w} {h} {i}
export function buildName(pattern, { name, width, height, index, ext }) {
  const base = name.replace(/\.[^.]+$/, '')
  const out = (pattern || '{name}')
    .replaceAll('{name}', base)
    .replaceAll('{w}', width)
    .replaceAll('{h}', height)
    .replaceAll('{i}', String(index + 1).padStart(2, '0'))
    .replace(/[\\/:*?"<>|]+/g, '-')
    .trim()
  return `${out || base}.${ext}`
}

export function formatBytes(n) {
  if (n == null) return ''
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`
  return `${(n / 1024 / 1024).toFixed(2)} MB`
}
