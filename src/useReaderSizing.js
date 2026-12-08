import { useState } from 'react'
import { readStorage, writeStorage } from './storage'
import { trims } from './readerLayout'

const calibrationKey = 'alexandria-reader-pixels-per-mm'

export function useReaderSizing(preferences, update) {
  const [calibration, setCalibration] = useState(() => {
    const value = readStorage(calibrationKey, null)
    return Number.isFinite(value) && value >= 1 && value <= 12 ? value : null
  })
  const [status, setStatus] = useState('')
  return {
    trim: trims[preferences.trim] ?? trims.trade,
    trimName: preferences.trim ?? 'trade',
    mode: preferences.mode ?? 'fit',
    zoom: Number(preferences.zoom) || 100,
    calibration,
    status,
    update,
    calibrate(pixels) {
      const value = pixels / 85.6
      setCalibration(value)
      update('mode', 'actual')
      setStatus(writeStorage(calibrationKey, value)
        ? 'Actual size calibrated for this browser.' : 'Actual size calibrated for this visit.')
    },
  }
}

