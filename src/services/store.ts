import { useSyncExternalStore } from 'react'
import type { DB } from '@/types'
import { DB_VERSION, seedDB } from '@/data/seed'

/**
 * Shared mock state store. Persisted to localStorage (non-sensitive demo data only —
 * no real passwords or tokens are stored). Replaced by the REST API in production.
 */
const KEY = 'kln-demo-db'
const SESSION_KEY = 'kln-demo-session'

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as DB
      if (parsed.v === DB_VERSION) return parsed
    }
  } catch { /* fall through to seed */ }
  return seedDB()
}

let db: DB = load()
const listeners = new Set<() => void>()
let persistFailed = false

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); persistFailed = false } catch { persistFailed = true }
}

export function getDB() { return db }
export function persistenceFailed() { return persistFailed }

export function mutate<T>(fn: (d: DB) => T): T {
  const next = structuredClone(db)
  const out = fn(next)
  db = next
  persist()
  listeners.forEach((l) => l())
  return out
}

export function resetDB() {
  db = seedDB(); persist(); listeners.forEach((l) => l())
}

function subscribe(l: () => void) { listeners.add(l); return () => listeners.delete(l) }
export function useDB(): DB { return useSyncExternalStore(subscribe, getDB, getDB) }

/* ------------ session (id only — NOT a security boundary) ------------ */
let sessionId: string | null = (() => { try { return localStorage.getItem(SESSION_KEY) } catch { return null } })()
const sListeners = new Set<() => void>()
export function getSession() { return sessionId }
export function setSession(id: string | null) {
  sessionId = id
  try { id ? localStorage.setItem(SESSION_KEY, id) : localStorage.removeItem(SESSION_KEY) } catch { /* ignore */ }
  sListeners.forEach((l) => l())
}
export function useSessionId() {
  return useSyncExternalStore((l) => { sListeners.add(l); return () => sListeners.delete(l) }, getSession, getSession)
}
