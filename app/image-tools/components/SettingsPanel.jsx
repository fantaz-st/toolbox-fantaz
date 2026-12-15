import { useState } from 'react'
import { builtInPresets, loadPresets, savePresets, ratios, buildName } from '../lib/settings'
import styles from './SettingsPanel.module.css'

const formats = [
  ['original', 'Original'],
  ['jpeg', 'JPG'],
  ['png', 'PNG'],
  ['webp', 'WebP'],
  ['avif', 'AVIF'],
]

const positions = ['tl', 'tc', 'tr', 'ml', 'mc', 'mr', 'bl', 'bc', 'br']
const positionNames = {
  tl: 'Top left', tc: 'Top center', tr: 'Top right',
  ml: 'Middle left', mc: 'Center', mr: 'Middle right',
  bl: 'Bottom left', bc: 'Bottom center', br: 'Bottom right',
}

function Segmented({ label, options, value, onChange }) {
  return (
    <div className={styles.segmented} role="radiogroup" aria-label={label}>
      {options.map(([v, text]) => (
        <button
          key={v}
          role="radio"
          aria-checked={value === v}
          className={value === v ? styles.segOn : styles.seg}
          onClick={() => onChange(v)}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

function Slider({ label, value, min, max, unit = '', onChange }) {
  return (
    <label className={styles.slider}>
      <span className={styles.sliderHead}>
        <span>{label}</span>
        <output>
          {value}
          {unit}
        </output>
      </span>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(+e.target.value)} />
    </label>
  )
}

function Section({ title, enabled, onToggle, children }) {
  const togglable = onToggle !== undefined
  return (
    <section className={styles.section}>
      <div className={styles.sectionHead}>
        <h2>{title}</h2>
        {togglable && (
          <button
            role="switch"
            aria-checked={enabled}
            aria-label={title}
            className={enabled ? styles.switchOn : styles.switch}
            onClick={() => onToggle(!enabled)}
          >
            <span />
          </button>
        )}
      </div>
      {(!togglable || enabled) && <div className={styles.sectionBody}>{children}</div>}
    </section>
  )
}

const extOf = { original: 'jpg', jpeg: 'jpg', png: 'png', webp: 'webp', avif: 'avif' }

export default function SettingsPanel({ mode, settings: s, setSettings }) {
  const [saved, setSaved] = useState(loadPresets)
  const [naming, setNaming] = useState(false)
  const [presetName, setPresetName] = useState('')
  const [storeError, setStoreError] = useState('')

  const set = (patch) => setSettings((prev) => ({ ...prev, ...patch }))
  const setIn = (group, patch) => setSettings((prev) => ({ ...prev, [group]: { ...prev[group], ...patch } }))

  const key = JSON.stringify(s)
  const applyBuiltIn = (p) => setSettings((prev) => ({ ...p.settings, watermark: prev.watermark }))
  const isActiveBuiltIn = (p) => JSON.stringify({ ...p.settings, watermark: s.watermark }) === key

  function savePreset(e) {
    e.preventDefault()
    const name = presetName.trim()
    if (!name) return
    const next = [
      ...saved.filter((p) => !(p.name === name && (p.mode || 'optimize') === mode)),
      { id: `u${Date.now()}`, mode, name, settings: s },
    ]
    if (savePresets(next)) {
      setSaved(next)
      setStoreError('')
    } else {
      setStoreError("Couldn't save. The logo may be too large to store; try a smaller file.")
    }
    setNaming(false)
    setPresetName('')
  }

  function deletePreset(id) {
    const next = saved.filter((p) => p.id !== id)
    savePresets(next)
    setSaved(next)
  }

  function onLogo(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => setIn('watermark', { logo: reader.result, logoName: file.name })
    reader.readAsDataURL(file)
  }

  const lossy = s.format !== 'png'
  const ratioKey = `${s.crop.ratioW}:${s.crop.ratioH}`
  const example = buildName(s.rename, {
    name: 'harbor.jpg',
    width: 1920,
    height: 1080,
    index: 0,
    ext: mode === 'resize' ? 'jpg' : extOf[s.format],
  })
  const isConvert = mode === 'convert'
  const isResize = mode === 'resize'
  const presets = builtInPresets.filter((p) => p.mode === mode)
  const myPresets = saved.filter((p) => (p.mode || 'optimize') === mode)

  return (
    <aside className={styles.panel}>
      {!isConvert && (
      <Section title="Presets">
        <div className={styles.chips}>
          {presets.map((p) => (
            <button
              key={p.id}
              className={isActiveBuiltIn(p) ? styles.chipOn : styles.chip}
              onClick={() => applyBuiltIn(p)}
            >
              {p.name}
            </button>
          ))}
          {myPresets.map((p) => (
            <span key={p.id} className={JSON.stringify(p.settings) === key ? styles.chipOn : styles.chip}>
              <button className={styles.chipLabel} onClick={() => setSettings(p.settings)}>
                {p.name}
              </button>
              <button className={styles.chipX} onClick={() => deletePreset(p.id)} aria-label={`Delete preset ${p.name}`}>
                ×
              </button>
            </span>
          ))}
        </div>
        {naming ? (
          <form className={styles.inline} onSubmit={savePreset}>
            <input
              autoFocus
              className={styles.input}
              placeholder="Preset name, e.g. Rebelde hero"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setNaming(false)}
            />
            <button className={styles.smallBtn} type="submit">Save</button>
          </form>
        ) : (
          <button className={styles.link} onClick={() => setNaming(true)}>
            Save current settings as a preset
          </button>
        )}
        {storeError && <p className={styles.error}>{storeError}</p>}
      </Section>
      )}

      {!isResize && (
      <Section title={isConvert ? 'Convert to' : 'Format'}>
        <Segmented
          label="Output format"
          options={isConvert ? formats.slice(1) : formats}
          value={s.format}
          onChange={(format) => set({ format })}
        />
        {lossy ? (
          <Slider label="Quality" value={s.quality} min={1} max={100} onChange={(quality) => set({ quality })} />
        ) : (
          <p className={styles.hint}>
            {isConvert
              ? 'PNG is lossless, so every pixel is kept.'
              : 'PNG is lossless. Files are shrunk with OxiPNG without changing a pixel.'}
          </p>
        )}
        {(s.format === 'jpeg' || s.format === 'original') && (
          <label className={styles.colorRow}>
            <input type="color" value={s.background} onChange={(e) => set({ background: e.target.value })} />
            <span>Background for transparent areas in JPGs</span>
          </label>
        )}
        <p className={styles.hint}>Metadata such as camera details and GPS location is removed.</p>
      </Section>
      )}

      {!isConvert && (
      <>

      <Section
        title="Resize"
        enabled={isResize || s.resize.enabled}
        onToggle={isResize ? undefined : (enabled) => setIn('resize', { enabled })}
      >
        <div className={styles.pair}>
          <label className={styles.field}>
            <span>Max width</span>
            <input
              className={styles.input}
              type="number"
              min="1"
              inputMode="numeric"
              placeholder="Any"
              value={s.resize.maxWidth}
              onChange={(e) => setIn('resize', { maxWidth: e.target.value })}
            />
          </label>
          <label className={styles.field}>
            <span>Max height</span>
            <input
              className={styles.input}
              type="number"
              min="1"
              inputMode="numeric"
              placeholder="Any"
              value={s.resize.maxHeight}
              onChange={(e) => setIn('resize', { maxHeight: e.target.value })}
            />
          </label>
        </div>
        <p className={styles.hint}>Images fit inside this box and are never enlarged.</p>
        {isResize && (
          <p className={styles.hint}>Each file keeps its format and is saved at near-full quality.</p>
        )}
      </Section>

      <Section title="Crop" enabled={s.crop.enabled} onToggle={(enabled) => setIn('crop', { enabled })}>
        <div className={styles.chips}>
          {ratios.map(([label, w, h]) => (
            <button
              key={label}
              className={ratioKey === `${w}:${h}` ? styles.chipOn : styles.chip}
              onClick={() => setIn('crop', { ratioW: w, ratioH: h })}
            >
              {label}
            </button>
          ))}
        </div>
        <div className={styles.ratioRow}>
          <input
            className={styles.input}
            type="number"
            min="1"
            aria-label="Ratio width"
            value={s.crop.ratioW}
            onChange={(e) => setIn('crop', { ratioW: e.target.value })}
          />
          <span>:</span>
          <input
            className={styles.input}
            type="number"
            min="1"
            aria-label="Ratio height"
            value={s.crop.ratioH}
            onChange={(e) => setIn('crop', { ratioH: e.target.value })}
          />
        </div>
        <p className={styles.hint}>Cropped from the center.</p>
      </Section>

      <Section title="Watermark" enabled={s.watermark.enabled} onToggle={(enabled) => setIn('watermark', { enabled })}>
        <Segmented
          label="Watermark type"
          options={[['text', 'Text'], ['logo', 'Logo']]}
          value={s.watermark.type}
          onChange={(type) => setIn('watermark', { type })}
        />
        {s.watermark.type === 'text' ? (
          <div className={styles.inline}>
            <input
              className={styles.input}
              placeholder="© Your name"
              value={s.watermark.text}
              onChange={(e) => setIn('watermark', { text: e.target.value })}
            />
            <div className={styles.swatches} role="radiogroup" aria-label="Text color">
              {['#ffffff', '#000000'].map((c) => (
                <button
                  key={c}
                  role="radio"
                  aria-checked={s.watermark.color === c}
                  aria-label={c === '#ffffff' ? 'White' : 'Black'}
                  className={s.watermark.color === c ? styles.swatchOn : styles.swatch}
                  style={{ background: c }}
                  onClick={() => setIn('watermark', { color: c })}
                />
              ))}
            </div>
          </div>
        ) : (
          <label className={styles.file}>
            {s.watermark.logo ? (
              <>
                <img src={s.watermark.logo} alt="" />
                <span>{s.watermark.logoName || 'Logo'}. Click to replace.</span>
              </>
            ) : (
              <span>Choose a logo. A PNG or SVG with transparency works best.</span>
            )}
            <input type="file" accept="image/png,image/svg+xml,image/webp" hidden onChange={onLogo} />
          </label>
        )}

        <div className={styles.wmRow}>
          <div className={styles.positions} role="radiogroup" aria-label="Position">
            {positions.map((p) => (
              <button
                key={p}
                role="radio"
                aria-checked={s.watermark.position === p}
                aria-label={positionNames[p]}
                title={positionNames[p]}
                className={s.watermark.position === p ? styles.posOn : styles.pos}
                onClick={() => setIn('watermark', { position: p })}
              />
            ))}
          </div>
          <div className={styles.wmSliders}>
            <Slider label="Size" value={s.watermark.size} min={5} max={80} unit="%" onChange={(size) => setIn('watermark', { size })} />
            <Slider label="Opacity" value={s.watermark.opacity} min={10} max={100} unit="%" onChange={(opacity) => setIn('watermark', { opacity })} />
          </div>
        </div>
      </Section>

      </>
      )}

      <Section title="File names">
        <input
          className={styles.input}
          value={s.rename}
          onChange={(e) => set({ rename: e.target.value })}
          spellCheck="false"
        />
        <p className={styles.hint}>
          Use <code>{'{name}'}</code> <code>{'{w}'}</code> <code>{'{h}'}</code> <code>{'{i}'}</code> for the original
          name, width, height and number.
          <br />
          Example: <strong>{example}</strong>
        </p>
      </Section>
    </aside>
  )
}
