import { renderVocab } from '../ui/screens'
import { getProgress, recordAnswer, isMastered, saveLastVocabLevel, type ProgressMap } from '../storage/vocabProgress'
import { VOCAB_WORDS, type VocabWord } from '../data/vocabWords'
import { speak } from '../services/tts'
import type { Level } from '../types'

const MAX_BOX = 5
const ADVANCE_DELAY_MS = 1100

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

function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function buildChoices(word: VocabWord, pool: VocabWord[]): { choices: string[]; correctIndex: number } {
  const distractors = shuffle(pool.filter((w) => w.word !== word.word))
    .slice(0, 3)
    .map((w) => w.meaning)
  const options = shuffle([word.meaning, ...distractors])
  return { choices: options, correctIndex: options.indexOf(word.meaning) }
}

// Tap-only 4지선다 vocab quiz: no mic permission, no speech recognition, no
// forced TTS. Works in restricted in-app browsers where the voice session can't.
export function startVocabStudy(root: HTMLElement, level: Level, onBack: () => void): void {
  saveLastVocabLevel(level)
  let progress = getProgress()
  let current: VocabWord | null = null
  const words = VOCAB_WORDS[level]

  const ui = renderVocab(root, level, {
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

    const { choices, correctIndex } = buildChoices(current, words)
    ui.setChoices(choices, (selectedIndex) => {
      const correct = selectedIndex === correctIndex
      if (current) progress = recordAnswer(current.word, correct)
      ui.showResult(selectedIndex, correctIndex)
      window.setTimeout(advance, ADVANCE_DELAY_MS)
    })
  }

  advance()
}
