import type { Level } from '../types'

const KEY = 'drive-english:vocab-known'
const LAST_LEVEL_KEY = 'drive-english:vocab-last-level'
const MAX_BOX = 5

// Remembers which level the user last studied so closing the app mid-study
// and reopening it resumes directly instead of asking for the level again.
export function getLastVocabLevel(): Level | null {
  try {
    const v = localStorage.getItem(LAST_LEVEL_KEY)
    if (v === 'A1' || v === 'A2' || v === 'B1' || v === 'B1+') return v
    return null
  } catch {
    return null
  }
}

export function saveLastVocabLevel(level: Level): void {
  try {
    localStorage.setItem(LAST_LEVEL_KEY, level)
  } catch {
    // ignore
  }
}

export interface WordProgress {
  box: number // 1 (new/missed) .. 5 (mastered)
}

export type ProgressMap = Record<string, WordProgress>

// Leitner-style spaced repetition: a correct answer promotes a word one box
// (1-5), a miss drops it straight back to box 1. Box 5 words are "mastered"
// and shown rarely; everything else is weighted toward lower boxes so missed
// words come back around soon instead of being buried in a flat random pool.
export function getProgress(): ProgressMap {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      // Legacy format from before box tracking existed: a flat list of words
      // the user had already marked "알아요". Treat those as already mastered.
      const migrated: ProgressMap = {}
      for (const word of parsed) migrated[word] = { box: MAX_BOX }
      return migrated
    }
    if (parsed && typeof parsed === 'object') return parsed as ProgressMap
    return {}
  } catch {
    return {}
  }
}

function saveProgress(progress: ProgressMap): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress))
  } catch {
    // ignore
  }
}

export function recordAnswer(word: string, known: boolean): ProgressMap {
  const progress = getProgress()
  const currentBox = progress[word]?.box ?? 1
  progress[word] = { box: known ? Math.min(currentBox + 1, MAX_BOX) : 1 }
  saveProgress(progress)
  return progress
}

export function isMastered(progress: ProgressMap, word: string): boolean {
  return (progress[word]?.box ?? 1) >= MAX_BOX
}

export function resetProgress(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // ignore
  }
}
