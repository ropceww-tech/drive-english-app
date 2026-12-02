const KEY = 'drive-english:vocab-known'

// Same defensive pattern as userLevel.ts: localStorage can throw in restricted
// browser contexts, so a failure here should just mean "no progress saved" rather
// than crashing the vocab flow.
export function getKnownWords(): Set<string> {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return new Set()
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? new Set(parsed) : new Set()
  } catch {
    return new Set()
  }
}

export function markKnown(word: string): void {
  try {
    const known = getKnownWords()
    known.add(word)
    localStorage.setItem(KEY, JSON.stringify([...known]))
  } catch {
    // ignore
  }
}

export function resetKnownWords(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // ignore
  }
}
