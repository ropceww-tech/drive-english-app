import { renderVocab } from '../ui/screens'
import { getSavedLevel } from '../storage/userLevel'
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
export function startVocabStudy(root: HTMLElement, onBack: () => void): void {
  const level = getSavedLevel() ?? 'A1'
  const known = getKnownWords()
  let current: VocabWord | null = null

  const ui = renderVocab(root, {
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
    onBack,
  })

  function advance(): void {
    current = nextWord(level, known)
    ui.setProgress(`${level} · ${known.size}/${VOCAB_WORDS[level].length} 단어 완료`)
    ui.setWord(current.word, current.example)
    void speak(current.word, level)
  }

  advance()
}
