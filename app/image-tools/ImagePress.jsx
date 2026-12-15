"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { zipSync } from 'fflate'
import { processFile } from './lib/pool'
import { modes, effectiveSettings, loadSession, saveSession, buildName, formatBytes } from './lib/settings'
import SettingsPanel from './components/SettingsPanel'
import Frame from './components/Frame'
import styles from './ImagePress.module.css'

let uid = 0
const verbs = { resize: 'Resize', convert: 'Convert', optimize: 'Optimize' }
const emptyText = {
  resize: 'Sizes change, formats stay the same.',
  convert: 'Change JPG, PNG, WebP or AVIF into another format.',
  optimize: 'Smaller files for the web, with presets for common sizes.',
}
const isImage = (f) => f.type.startsWith('image/') || /\.(heic|heif|avif)$/i.test(f.name)

function download(blob, name) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function App() {
  const [items, setItems] = useState([])
  const [mode, setMode] = useState(() => loadSession().mode)
  const [byMode, setByMode] = useState(() => loadSession().byMode)
  const settings = byMode[mode]
  const setSettings = useCallback(
    (next) =>
      setByMode((prev) => ({
        ...prev,
        [mode]: typeof next === 'function' ? next(prev[mode]) : next,
      })),
    [mode],
  )
  const [dragging, setDragging] = useState(false)
  const [zipping, setZipping] = useState(false)
  const inputRef = useRef(null)
  const itemsRef = useRef(items)
  useEffect(() => {
    itemsRef.current = items
  }, [items])

  useEffect(() => () => {
    for (const item of itemsRef.current) {
      URL.revokeObjectURL(item.inUrl)
      if (item.result) URL.revokeObjectURL(item.result.url)
    }
  }, [])

  const effective = useMemo(() => effectiveSettings(mode, settings), [mode, settings])
  const key = useMemo(() => JSON.stringify([mode, effective]), [mode, effective])

  useEffect(() => saveSession(mode, byMode), [mode, byMode])

  // Logo is kept as a data URL in settings so presets can store it
  const logoBlob = useMemo(() => {
    const src = settings.watermark.logo
    if (!src) return null
    const [head, body] = src.split(',')
    const mime = head.match(/:(.*?);/)[1]
    const bin = atob(body)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    return new Blob([bytes], { type: mime })
  }, [settings.watermark.logo])

  const addFiles = useCallback((list) => {
    const files = [...list].filter(isImage)
    if (!files.length) return
    setItems((prev) => [
      ...prev,
      ...files.map((file) => ({
        id: ++uid,
        file,
        name: file.name,
        size: file.size,
        inUrl: URL.createObjectURL(file),
        status: 'idle',
      })),
    ])
  }, [])

  // Drop anywhere on the page, or paste from the clipboard
  useEffect(() => {
    let depth = 0
    const enter = (e) => {
      if (!e.dataTransfer?.types.includes('Files')) return
      depth++
      setDragging(true)
    }
    const leave = () => {
      depth = Math.max(0, depth - 1)
      if (!depth) setDragging(false)
    }
    const over = (e) => e.preventDefault()
    const drop = (e) => {
      e.preventDefault()
      depth = 0
      setDragging(false)
      addFiles(e.dataTransfer.files)
    }
    const paste = (e) => {
      if (e.target.closest?.('input, textarea')) return
      addFiles(e.clipboardData?.files || [])
    }
    window.addEventListener('dragenter', enter)
    window.addEventListener('dragleave', leave)
    window.addEventListener('dragover', over)
    window.addEventListener('drop', drop)
    window.addEventListener('paste', paste)
    return () => {
      window.removeEventListener('dragenter', enter)
      window.removeEventListener('dragleave', leave)
      window.removeEventListener('dragover', over)
      window.removeEventListener('drop', drop)
      window.removeEventListener('paste', paste)
    }
  }, [addFiles])

  const update = (id, patch) =>
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)))

  const todo = items.filter(
    (it) => it.status !== 'queued' && it.status !== 'working' && it.result?.key !== key,
  )
  const busy = items.some((it) => it.status === 'queued' || it.status === 'working')

  function processAll() {
    const snapshot = effective
    const snapKey = key
    for (const it of todo) {
      update(it.id, { status: 'working', error: null, stage: null, progress: null })
      const job = processFile(it.file, snapshot, logoBlob)
      job
        .then((r) => {
          if (!itemsRef.current.some((x) => x.id === it.id)) return
          const blob = new Blob([r.buffer], { type: r.mime })
          const old = itemsRef.current.find((x) => x.id === it.id)?.result
          if (old) URL.revokeObjectURL(old.url)
          update(it.id, {
            status: 'done',
            stage: null,
            progress: null,
            result: {
              blob,
              url: URL.createObjectURL(blob),
              size: blob.size,
              width: r.width,
              height: r.height,
              ext: r.ext,
              key: snapKey,
              settings: snapshot,
            },
          })
        })
        .catch((err) => update(it.id, { status: 'error', error: err.message }))
    }
  }

  function remove(id) {
    const it = items.find((x) => x.id === id)
    if (it) {
      URL.revokeObjectURL(it.inUrl)
      if (it.result) URL.revokeObjectURL(it.result.url)
    }
    setItems((prev) => prev.filter((x) => x.id !== id))
  }

  function clearAll() {
    items.forEach((it) => {
      URL.revokeObjectURL(it.inUrl)
      if (it.result) URL.revokeObjectURL(it.result.url)
    })
    setItems([])
  }

  // Output names, de-duplicated (photo.webp, photo-2.webp…)
  const names = useMemo(() => {
    const seen = new Map()
    return items.map((it, index) => {
      if (!it.result) return null
      const n = buildName(it.result.settings.rename, {
        name: it.name,
        width: it.result.width,
        height: it.result.height,
        index,
        ext: it.result.ext,
      })
      const count = seen.get(n) || 0
      seen.set(n, count + 1)
      return count ? n.replace(/(\.[^.]+)$/, `-${count + 1}$1`) : n
    })
  }, [items])

  const done = items.filter((it) => it.result)
  const totalIn = done.reduce((s, it) => s + it.size, 0)
  const totalOut = done.reduce((s, it) => s + it.result.size, 0)

  async function downloadZip() {
    setZipping(true)
    try {
      const files = {}
      for (let i = 0; i < items.length; i++) {
        const it = items[i]
        if (!it.result) continue
        files[names[i]] = [new Uint8Array(await it.result.blob.arrayBuffer()), { level: 0 }]
      }
      const zip = zipSync(files)
      download(new Blob([zip], { type: 'application/zip' }), 'images.zip')
    } finally {
      setZipping(false)
    }
  }

  return (
    <div className={styles.app}>
      <main className={styles.board}>
        <header className={styles.header}>
          <h1 className={styles.title}>Image Press</h1>
          <div className={styles.modes} role="tablist" aria-label="Workflow">
            {modes.map(([m, label]) => (
              <button
                key={m}
                role="tab"
                aria-selected={mode === m}
                className={mode === m ? styles.modeOn : styles.mode}
                onClick={() => setMode(m)}
              >
                {label}
              </button>
            ))}
          </div>
          {items.length > 0 && (
            <div className={styles.headerActions}>
              <button className={styles.ghost} onClick={() => inputRef.current.click()}>
                Add images
              </button>
              <button className={styles.ghost} onClick={clearAll} disabled={busy}>
                Clear all
              </button>
            </div>
          )}
        </header>

        <input
          ref={inputRef}
          type="file"
          accept="image/*,.heic,.heif,.avif"
          multiple
          hidden
          onChange={(e) => {
            addFiles(e.target.files)
            e.target.value = ''
          }}
        />

        {items.length === 0 ? (
          <button className={styles.empty} onClick={() => inputRef.current.click()}>
            <span className={styles.emptyTitle}>Drop images to {verbs[mode].toLowerCase()}</span>
            <span className={styles.emptyText}>
              {emptyText[mode]}
              <br />
              Click to choose files, or paste from the clipboard.
              <br />
              Everything stays on this device.
            </span>
          </button>
        ) : (
          <ul className={styles.grid}>
            {items.map((it, i) => (
              <Frame
                key={it.id}
                item={it}
                outName={names[i]}
                stale={it.result && it.result.key !== key}
                judge={mode === 'optimize'}
                onRemove={() => remove(it.id)}
                onDownload={() => download(it.result.blob, names[i])}
              />
            ))}
          </ul>
        )}

        {dragging && (
          <div className={styles.dropOverlay}>
            <span>Drop to add</span>
          </div>
        )}
      </main>

      <SettingsPanel mode={mode} settings={settings} setSettings={setSettings} />

      <footer className={styles.bar}>
        <p className={styles.summary}>
          {items.length === 0 && 'No images yet'}
          {items.length > 0 && (
            <>
              <span>
                {items.length} {items.length === 1 ? 'image' : 'images'}
              </span>
              {done.length > 0 && (
                <span className={styles.totals}>
                  {formatBytes(totalIn)} → <strong>{formatBytes(totalOut)}</strong>
                  {totalIn > 0 && (
                    <em className={mode !== 'optimize' ? styles.neutral : totalOut <= totalIn ? styles.saved : styles.grew}>
                      {totalOut <= totalIn ? '−' : '+'}
                      {Math.abs(Math.round((1 - totalOut / totalIn) * 100))}%
                    </em>
                  )}
                </span>
              )}
            </>
          )}
        </p>
        <div className={styles.barActions}>
          <button className={styles.primary} onClick={processAll} disabled={!todo.length}>
            {busy
              ? 'Processing…'
              : todo.length
                ? `${verbs[mode]} ${todo.length} ${todo.length === 1 ? 'image' : 'images'}`
                : done.length
                  ? 'All done'
                  : verbs[mode]}
          </button>
          <button
            className={styles.secondary}
            onClick={downloadZip}
            disabled={!done.length || busy || zipping}
          >
            {zipping ? 'Zipping…' : 'Download ZIP'}
          </button>
        </div>
      </footer>
    </div>
  )
}
