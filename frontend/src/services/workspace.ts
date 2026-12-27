import type { DB } from '@/types'

const ENDPOINT = '/api/demo/workspace'
const WORKSPACE_KEY = 'kln-mongo-workspace'
const REVISION_HEADER = 'X-Demo-Revision'
let revision = 0

function workspaceKey() {
  const saved = localStorage.getItem(WORKSPACE_KEY)
  if (saved && /^[0-9a-f]{64}$/.test(saved)) return saved

  const key = Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, '0')).join('')
  localStorage.setItem(WORKSPACE_KEY, key)
  return key
}

function updateRevision(response: Response) {
  const header = response.headers.get(REVISION_HEADER)
  const next = Number(header)
  if (!header || !Number.isSafeInteger(next) || next < 1) throw new Error('PostgreSQL workspace returned an invalid revision.')
  revision = next
}

export async function readWorkspace(): Promise<DB | undefined> {
  const response = await fetch(ENDPOINT, {
    headers: { 'X-Demo-Workspace': workspaceKey() },
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  })
  if (response.status === 404) { revision = 0; return undefined }
  if (!response.ok) throw new Error('Could not load the demo workspace from PostgreSQL.')
  const snapshot = await response.json() as DB
  updateRevision(response)
  return snapshot
}

export async function writeWorkspace(snapshot: DB) {
  const response = await fetch(ENDPOINT, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'X-Demo-Workspace': workspaceKey(),
      [REVISION_HEADER]: String(revision),
    },
    body: JSON.stringify(snapshot),
    signal: AbortSignal.timeout(10000),
  })
  if (response.status === 409) return false
  if (response.status === 413) throw new Error('The PostgreSQL demo workspace exceeds 12 MB. Use smaller attachments.')
  if (!response.ok) throw new Error('Could not save the demo workspace to PostgreSQL. Check the backend connection and try again.')
  updateRevision(response)
  return true
}
