import { DATA_VERSION, STORAGE_NAMESPACE } from '@/lib/constants/app'

/**
 * Centralised persistence adapter for the demo data layer.
 *
 * Components and services never touch localStorage directly — they go through
 * repositories which use this adapter. When the real backend arrives, only the
 * repository implementations change; this file disappears.
 */

const memoryStore = new Map<string, string>()

function getBrowserStorage(): Storage | null {
  if (typeof window === 'undefined') return null
  try {
    const probe = '__rdfps_probe__'
    window.localStorage.setItem(probe, '1')
    window.localStorage.removeItem(probe)
    return window.localStorage
  } catch {
    return null
  }
}

function prefixKey(collection: string): string {
  return `${STORAGE_NAMESPACE}:${DATA_VERSION}:${collection}`
}

function getSessionKey(): string {
  return `${STORAGE_NAMESPACE}:${DATA_VERSION}:session`
}

export interface StoredSession {
  userId: string
  signedInAt: string
}

/** Simulated auth session — kept out of components, swapped for a real cookie later. */
export const sessionStore = {
  read(): StoredSession | null {
    const key = getSessionKey()
    const backend = getBrowserStorage()
    const raw = backend ? backend.getItem(key) : (memoryStore.get(key) ?? null)
    if (!raw) return null
    try {
      const parsed = JSON.parse(raw) as StoredSession
      return parsed && typeof parsed.userId === 'string' ? parsed : null
    } catch {
      return null
    }
  },

  write(session: StoredSession): void {
    const key = getSessionKey()
    const raw = JSON.stringify(session)
    const backend = getBrowserStorage()
    if (backend) {
      try {
        backend.setItem(key, raw)
        return
      } catch {
        // fall through to memory
      }
    }
    memoryStore.set(key, raw)
  },

  clear(): void {
    const key = getSessionKey()
    const backend = getBrowserStorage()
    if (backend) backend.removeItem(key)
    memoryStore.delete(key)
  },
}

export const mockStorage = {
  isPersistent(): boolean {
    return getBrowserStorage() !== null
  },

  read<T>(collection: string): T[] | null {
    const key = prefixKey(collection)
    const backend = getBrowserStorage()
    const raw = backend ? backend.getItem(key) : (memoryStore.get(key) ?? null)
    if (!raw) return null
    try {
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? (parsed as T[]) : null
    } catch {
      return null
    }
  },

  write<T>(collection: string, items: T[]): void {
    const key = prefixKey(collection)
    const raw = JSON.stringify(items)
    const backend = getBrowserStorage()
    if (backend) {
      try {
        backend.setItem(key, raw)
        return
      } catch {
        // Quota or privacy mode — fall back to the in-memory copy below.
      }
    }
    memoryStore.set(key, raw)
  },

  remove(collection: string): void {
    const key = prefixKey(collection)
    const backend = getBrowserStorage()
    if (backend) backend.removeItem(key)
    memoryStore.delete(key)
  },

  /** Removes every collection written by this app (all versions). */
  clearAll(): void {
    const backend = getBrowserStorage()
    const prefix = `${STORAGE_NAMESPACE}:`
    if (backend) {
      const keys: string[] = []
      for (let index = 0; index < backend.length; index += 1) {
        const key = backend.key(index)
        if (key && key.startsWith(prefix)) keys.push(key)
      }
      keys.forEach((key) => backend.removeItem(key))
    }
    for (const key of Array.from(memoryStore.keys())) {
      if (key.startsWith(prefix)) memoryStore.delete(key)
    }
  },
}
