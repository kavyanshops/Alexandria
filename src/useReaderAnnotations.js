import { useEffect, useMemo, useRef, useState } from 'react'
import { readStorage, writeStorage } from './storage'
import { readerAnnotationsKey } from './annotationAnchors'

function readBook(book, profile) {
  const records = readStorage(readerAnnotationsKey, {}, profile)[book]
  return Array.isArray(records) ? records : []
}

export function useReaderAnnotations(book, profile) {
  const [records, setRecords] = useState(() => readBook(book, profile))
  const [status, setStatus] = useState('')
  const pending = useRef(new Map())
  const [history, setHistory] = useState([])
  useEffect(() => {
    function refresh(event) {
      if (event.key && event.key !== (profile ? `${readerAnnotationsKey}:${profile}` : readerAnnotationsKey)) return
      setRecords(merge(readBook(book, profile), pending.current))
    }
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [book, profile])

  function apply(change) {
    pending.current.set(change.id, change)
    const current = readStorage(readerAnnotationsKey, {}, profile)
    const next = merge(current[book], pending.current)
    if (writeStorage(readerAnnotationsKey, { ...current, [book]: next }, profile)) {
      pending.current.clear()
      setStatus('')
    } else setStatus('This change is available for this visit. Export your notes to keep a copy.')
    setRecords(next)
  }

  function save(attributes) {
    const id = attributes.id ?? crypto.randomUUID()
    const current = merge(readBook(book, profile), pending.current).find((item) => item.id === id)
    const date = new Date().toISOString()
    setHistory((before) => [...before.slice(-19), { id, previous: current }])
    apply({ ...current, ...attributes, id, createdAt: current?.createdAt ?? date, updatedAt: date,
      deletedAt: attributes.deletedAt ?? null })
  }

  function remove(record) {
    save({ ...record, deletedAt: new Date().toISOString() })
  }

  function undo() {
    const action = history.at(-1)
    if (!action) return
    setHistory((before) => before.slice(0, -1))
    const record = records.find(({ id }) => id === action.id)
    const date = new Date().toISOString()
    if (action.previous) apply({ ...action.previous, updatedAt: date })
    else if (record) apply({ ...record, deletedAt: date, updatedAt: date })
  }

  const items = useMemo(() => records.filter((record) => !record.deletedAt), [records])
  return { items, save, remove, undo, canUndo: history.length > 0, status }
}

function merge(records, pending) {
  const entries = new Map((Array.isArray(records) ? records : []).map((record) => [record.id, record]))
  for (const [id, record] of pending) entries.set(id, record)
  return Array.from(entries.values())
}
