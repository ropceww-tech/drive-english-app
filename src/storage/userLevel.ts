import type { Level } from '../types'

const KEY = 'drive-english:level'

// In restricted browser contexts (in-app browsers, private mode, etc.) getItem/setItem
// can throw. Treat that as "no saved level" instead of crashing the whole flow.
export function getSavedLevel(): Level | null {
  try {
    const v = localStorage.getItem(KEY)
    if (v === 'A1' || v === 'A2' || v === 'B1' || v === 'B1+') return v
    return null
  } catch {
    return null
  }
}

export function saveLevel(level: Level): void {
  try {
    localStorage.setItem(KEY, level)
  } catch {
    // ignore
  }
}

export function clearSavedLevel(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // ignore
  }
}
