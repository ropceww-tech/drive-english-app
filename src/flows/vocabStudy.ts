import { renderVocab } from '../ui/screens'
import { getProgress, recordAnswer, isMastered, type ProgressMap } from '../storage/vocabProgress'
import { VOCAB_WORDS, type VocabWord } from '../data/vocabWords'
import { speak } from '../services/tts'
import type { Level } from '../types'

const MAX_BOX = 5

// Weighted pick that favors low-box (recently missed / not-yet-learned) words.
// Mastered words (box 5) stay in the pool at a small fixed weight so they
// still resurface occasionally instead of disappearing forever.
function pickWeighted(words: VocabWord[], progress: ProgressMap): VocabWord {
  const weights = words.map((w) => {
    const box = progress[w.word]?.box ?? 1
    return box >= MAX_BOX ? 1 : (MAX_BOX + 1 - box) * 3
  })
  const total = weights.reduce((a, b) => a + b, 0)
  let r = Math.random() * total
  for (let i = 0; i < words.length; i++) {
    r -= weights[i]
    if (r <= 0) return words[i]
  }
  return words[words.length - 1]
}

// Tap-only vocab flashcards: no mic permission, no speech recognition, no
// forced TTS. Works in restricted in-app browsers where the voice session can't.
export function startVocabStudy(root: HTMLElement, level: Level, onBack: () => void): void {
  let progress = getProgress()
  let current: VocabWord | null = null
  const words = VOCAB_WORDS[level]

  const ui = renderVocab(root, level, {
    onReveal: () => {
      if (current) ui.setMeaning(current.meaning)
    },
    onKnow: () => {
      if (current) progress = recordAnswer(current.word, true)
      advance()
    },
    onDontKnow: () => {
      if (current) progress = recordAnswer(current.word, false)
      advance()
    },
    onReplay: () => {
      if (current) void speak(current.word, level)
    },
    onBack,
  })

  function advance(): void {
    current = pickWeighted(words, progress)
    const masteredCount = words.filter((w) => isMastered(progress, w.word)).length
    ui.setProgress(masteredCount, words.length)
    ui.setWord(current.word, current.example)
    void speak(current.word, level)
  }

  advance()
}
