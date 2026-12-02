import { renderVocab } from '../ui/screens'
import { getKnownWords, markKnown } from '../storage/vocabProgress'
import { VOCAB_WORDS, type VocabWord } from '../data/vocabWords'
import { speak } from '../services/tts'
import type { Level } from '../types'

function nextWord(level: Level, known: Set<string>): VocabWord {
  const pool = VOCAB_WORDS[level].filter((w) => !known.has(w.word))
  const source = pool.length > 0 ? pool : VOCAB_WORDS[level]
  return source[Math.floor(Math.random() * source.length)]
}

// Tap-only vocab flashcards: no mic permission, no speech recognition, no
// forced TTS. Works in restricted in-app browsers where the voice session can't.
export function startVocabStudy(root: HTMLElement, level: Level, onBack: () => void): void {
  const known = getKnownWords()
  let current: VocabWord | null = null
  const total = VOCAB_WORDS[level].length

  const ui = renderVocab(root, level, {
    onReveal: () => {
      if (current) ui.setMeaning(current.meaning)
    },
    onKnow: () => {
      if (current) markKnown(current.word)
      if (current) known.add(current.word)
      advance()
    },
    onDontKnow: () => {
      advance()
    },
    onReplay: () => {
      if (current) void speak(current.word, level)
    },
    onBack,
  })

  function advance(): void {
    current = nextWord(level, known)
    const knownInLevel = VOCAB_WORDS[level].filter((w) => known.has(w.word)).length
    ui.setProgress(knownInLevel, total)
    ui.setWord(current.word, current.example)
    void speak(current.word, level)
  }

  advance()
}
