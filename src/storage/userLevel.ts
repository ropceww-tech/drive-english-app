import type { Level } from '../types'

const KEY = 'drive-english:level'

export function getSavedLevel(): Level | null {
  const v = localStorage.getItem(KEY)
  if (v === 'A1' || v === 'A2' || v === 'B1' || v === 'B1+') return v
  return null
}

export function saveLevel(level: Level): void {
  localStorage.setItem(KEY, level)
}

export function clearSavedLevel(): void {
  localStorage.removeItem(KEY)
}
