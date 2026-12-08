import { useState } from 'react'
import { trims } from './readerLayout'

export default function ReaderSizing({ sizing, fixed = false }) {
  const max = Math.min(720, Math.max(140, window.innerWidth - 84))
  const [cardWidth, setCardWidth] = useState(Math.min(max, Math.round((sizing.calibration ?? 3.78) * 85.6)))
  return <div className="reader-sizing">
    {!fixed && <label>Paper size <select value={sizing.trimName} onChange={(event) => sizing.update('trim', event.target.value)}>
      {Object.entries(trims).map(([id, trim]) => <option key={id} value={id}>{trim.label}</option>)}
    </select></label>}
    <label>View size <select value={sizing.mode} onChange={(event) => sizing.update('mode', event.target.value)}>
      <option value="fit">Fit to screen</option><option value="actual" disabled={!sizing.calibration}>Actual size</option><option value="zoom">Zoom</option>
    </select></label>
    {sizing.mode === 'zoom' && <div role="group" aria-label="Page zoom">
      <button type="button" disabled={sizing.zoom <= 50} onClick={() => sizing.update('zoom', sizing.zoom - 10)} aria-label="Zoom out">−</button>
      <output>{sizing.zoom}%</output>
      <button type="button" disabled={sizing.zoom >= 250} onClick={() => sizing.update('zoom', sizing.zoom + 10)} aria-label="Zoom in">+</button>
    </div>}
    <details className="reader-calibration">
      <summary>Calibrate actual size</summary>
      <p>At your normal browser zoom, match the outline to a standard bank card held against the screen (85.60 × 53.98 mm).</p>
      <div className="reader-card-outline" style={{ width: Math.min(cardWidth, max) }} aria-hidden="true" />
      <label>Card width <input type="range" min="128" max={max} value={Math.min(cardWidth, max)}
        onChange={(event) => setCardWidth(Number(event.target.value))} /></label>
      <button type="button" onClick={() => sizing.calibrate(Math.min(cardWidth, max))}>Save calibration</button>
      {sizing.status && <p role="status">{sizing.status}</p>}
    </details>
  </div>
}
