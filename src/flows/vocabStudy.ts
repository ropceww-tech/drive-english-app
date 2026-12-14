import { renderVocab } from '../ui/screens'
import { getProgress, recordAnswer, isMastered, saveLastVocabLevel, type ProgressMap } from '../storage/vocabProgress'
import { VOCAB_WORDS, type VocabWord } from '../data/vocabWords'
import { speak } from '../services/tts'
import type { Level } from '../types'

const MAX_BOX = 5
const ADVANCE_DELAY_CORRECT_MS = 1100
const ADVANCE_DELAY_WRONG_MS = 3200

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

function buildChoices(
  word: VocabWord,
  pool: VocabWord[],
): { choices: string[]; infos: VocabWord[]; correctIndex: number } {
  const distractors = shuffle(pool.filter((w) => w.word !== word.word)).slice(0, 3)
  const infos = shuffle([word, ...distractors])
  const choices = infos.map((w) => w.meaning)
  const correctIndex = infos.findIndex((w) => w.word === word.word)
  return { choices, infos, correctIndex }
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

    const { choices, infos, correctIndex } = buildChoices(current, words)
    ui.setChoices(choices, (selectedIndex) => {
      const correct = selectedIndex === correctIndex
      if (current) progress = recordAnswer(current.word, correct)
      // 말해보카처럼 틀렸을 때 "왜" 틀렸는지 설명한다 — 고른 오답이 사실 어느 단어의
      // 뜻이었는지, 그리고 정답 단어의 뜻과 예문을 함께 보여준다.
      const explanation = correct
        ? null
        : `"${infos[selectedIndex].meaning}"은 "${infos[selectedIndex].word}"의 뜻이에요. ` +
          `"${current!.word}"는 "${current!.meaning}" — ${current!.example}`
      ui.showResult(selectedIndex, correctIndex, explanation)
      window.setTimeout(advance, correct ? ADVANCE_DELAY_CORRECT_MS : ADVANCE_DELAY_WRONG_MS)
    })
  }

  advance()
}
