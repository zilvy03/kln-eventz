import { useSyncExternalStore } from 'react'
import type { DB } from '@/types'
import { DB_VERSION, seedDB } from '@/data/seed'
import { MONGO_STORAGE } from './config'
import { readMongoWorkspace, writeMongoWorkspace } from './mongoWorkspace'

/**
 * Demo workspace stored locally or in MongoDB, depending on the selected mode.
 * Use fictional passwords and account references.
 */
const KEY = 'kln-demo-db'
const SESSION_KEY = 'kln-demo-session'

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as DB
      if (parsed.v === DB_VERSION || parsed.v === 5) return migrate(parsed)
    }
  } catch { /* fall through to seed */ }
  return seedDB()
}

function migrate(db: DB): DB {
  if (db.v === DB_VERSION) return db
  const fresh = seedDB()
  db.v = DB_VERSION
  db.officerRoles = fresh.officerRoles
  db.workflow.stages = db.workflow.stages.filter((stage) => stage.roleId !== 'SENIOR_TREASURER')
  db.users = db.users.filter((user) => user.officerRole !== 'SENIOR_TREASURER')
  for (const account of fresh.users) {
    if (account.officerRole !== 'ASSISTANT_ADVISOR' && account.officerRole !== 'SENIOR_ADVISOR' && account.officerRole !== 'VENUE_OFFICER') continue
    const existing = db.users.find((user) => user.id === account.id)
    if (existing) {
      existing.faculty ??= account.faculty
      existing.venueId ??= account.venueId
    } else db.users.push(account)
  }
  for (const request of db.requests) {
    if (!['SUBMITTED', 'UNDER_REVIEW', 'CHANGES_REQUESTED'].includes(request.status)) continue
    const previous = request.stages[request.currentStage]
    request.stages = request.stages.filter((stage) => stage.roleId !== 'SENIOR_TREASURER')
    if (previous?.roleId === 'SENIOR_TREASURER') {
      request.currentStage = request.stages.findIndex((stage) => stage.applicable && stage.status === 'WAITING')
      const current = request.stages[request.currentStage]
      if (current) current.status = request.status === 'CHANGES_REQUESTED' ? 'CHANGES_REQUESTED' : 'PENDING'
    } else {
      request.currentStage = request.stages.findIndex((stage) => stage.id === previous?.id)
    }
    if (request.status === 'CHANGES_REQUESTED') request.correctionFromStage = request.currentStage
  }
  return db
}

let db: DB = load()
const listeners = new Set<() => void>()
let persistFailed = false

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); persistFailed = false } catch { persistFailed = true }
}

export function getDB() { return db }
export function persistenceFailed() { return persistFailed }

export async function initializeDB() {
  if (!MONGO_STORAGE) return
  const saved = await readMongoWorkspace()
  if (saved) {
    db = checkedSnapshot(saved)
  } else if (!(await writeMongoWorkspace(db))) {
    const created = await readMongoWorkspace()
    if (!created) throw new Error('Could not open the MongoDB demo workspace.')
    db = checkedSnapshot(created)
  }
}

function checkedSnapshot(snapshot: DB) {
  if (snapshot.v !== DB_VERSION && snapshot.v !== 5) throw new Error('This MongoDB demo data version is unsupported.')
  return migrate(snapshot)
}

let pendingWrite: Promise<unknown> = Promise.resolve()

export function mutate<T>(fn: (d: DB) => T): Promise<T> {
  if (!MONGO_STORAGE) {
    try {
      const next = structuredClone(db)
      const result = fn(next)
      db = next
      persist()
      listeners.forEach((listener) => listener())
      return Promise.resolve(result)
    } catch (failure) { return Promise.reject(failure) }
  }

  const operation = pendingWrite.then(async () => {
    const next = structuredClone(db)
    const result = fn(next)
    if (!(await writeMongoWorkspace(next))) {
      const latest = await readMongoWorkspace()
      if (latest) {
        db = checkedSnapshot(latest)
        listeners.forEach((listener) => listener())
      }
      throw new Error('The demo workspace changed in another tab. Reload or review the latest version and try again.')
    }
    db = next
    listeners.forEach((listener) => listener())
    return result
  })
  pendingWrite = operation.catch(() => undefined)
  return operation
}

export function resetDB() {
  return mutate((state) => {
    for (const key of Object.keys(state)) Reflect.deleteProperty(state, key)
    Object.assign(state, seedDB())
  })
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
