import { useDB, useSessionId } from '@/services/store'
import type { Role, User } from '@/types'

export function useAuth() {
  const db = useDB()
  const id = useSessionId()
  const user = (id && db.users.find((u) => u.id === id)) || null
  const society = user?.societyId ? db.societies.find((s) => s.id === user.societyId) ?? null : null
  return { user: user as User | null, society, db }
}

export const dashboardPath = (role: Role) => `/dashboard/${role}`
