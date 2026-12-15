import { formatBytes } from '../lib/settings'
import styles from './Frame.module.css'

const stageText = {
  queued: 'Waiting',
}

// `judge` colours the size change; only the optimize workflow aims for smaller files
export default function Frame({ item, outName, stale, judge, onRemove, onDownload }) {
  const { result, status } = item
  const working = status === 'working'
  const ratio = result ? result.size / item.size : 0
  const pct = Math.round((1 - ratio) * 100)
  const label = working && item.stage
    ? `${stageText[item.stage] || 'Processing'}…`
    : null

  return (
    <li className={`${styles.frame} ${working ? styles.working : ''}`}>
      <div className={styles.picture}>
        <img src={result?.url || item.inUrl} alt="" loading="lazy" decoding="async" />
        {working && <span className={styles.spinner} aria-hidden="true" />}
        {working && (
          <span className={styles.status} role="status">
            {label || 'Processing…'}
          </span>
        )}
        <button className={styles.remove} onClick={onRemove} aria-label={`Remove ${item.name}`}>
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
            <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" />
          </svg>
        </button>
      </div>

      <div className={styles.info}>
        <p className={styles.name} title={outName || item.name}>
          {outName || item.name}
        </p>

        {/* Size bar: the track is the original file, the fill is the output */}
        <div className={styles.bar} aria-hidden="true">
          {!working && result && (
            <span
              className={!judge ? styles.fillNeutral : ratio > 1 ? styles.fillGrew : styles.fill}
              style={{ width: `${Math.min(100, ratio * 100)}%` }}
            />
          )}
        </div>

        <p className={styles.meta}>
          {status === 'error' ? (
            <span className={styles.error}>{item.error}</span>
          ) : result ? (
            <>
              <span>
                {formatBytes(item.size)} → {formatBytes(result.size)}
              </span>
              <span className={!judge ? styles.neutral : ratio > 1 ? styles.grew : styles.saved}>
                {ratio > 1 ? `+${-pct}%` : `−${pct}%`}
              </span>
            </>
          ) : (
            <span>{formatBytes(item.size)}</span>
          )}
        </p>

        {result && (
          <p className={styles.meta}>
            <span>
              {result.width}×{result.height}
            </span>
            <button className={styles.download} onClick={onDownload}>
              Download
            </button>
          </p>
        )}
        {stale && !working && <p className={styles.stale}>Made with older settings</p>}
      </div>
    </li>
  )
}
