import type { Level } from '../types'

export interface SessionUI {
  setQuestion(text: string): void
  setAnswer(text: string): void
  setStatus(text: string): void
}

const LEVEL_LABELS: Record<Level, string> = {
  A1: 'A1 · 입문',
  A2: 'A2 · 초급',
  B1: 'B1 · 중급',
  'B1+': 'B1+ · 중상급',
}

export function renderHome(
  root: HTMLElement,
  savedLevel: Level | null,
  onStart: () => void,
  onVocab: () => void,
  onResetLevel: () => void,
): void {
  const conversationTitle = savedLevel ? '영어 회화 연습' : '레벨 테스트'
  const conversationDesc = savedLevel
    ? `음성으로 대화 연습 (현재 레벨: ${LEVEL_LABELS[savedLevel]})`
    : '5~7문장으로 내 레벨부터 확인해요 (마이크 필요)'

  root.innerHTML = `
    <div class="screen screen-home">
      <h1>운전 중 영어회화</h1>
      <div class="category-list">
        <button id="start-btn" class="category-card category-card-accent">
          <span class="category-icon">🎙️</span>
          <span class="category-text">
            <span class="category-title">${conversationTitle}</span>
            <span class="category-desc">${conversationDesc}</span>
          </span>
        </button>
        <button id="vocab-btn" class="category-card">
          <span class="category-icon">📖</span>
          <span class="category-text">
            <span class="category-title">단어 공부</span>
            <span class="category-desc">탭으로만 진행 (마이크 불필요)</span>
          </span>
        </button>
      </div>
      ${savedLevel ? '<button id="reset-level-btn" class="text-link">레벨 다시 측정하기</button>' : ''}
    </div>
  `
  root.querySelector<HTMLButtonElement>('#start-btn')!.addEventListener('click', onStart, { once: true })
  root.querySelector<HTMLButtonElement>('#vocab-btn')!.addEventListener('click', onVocab, { once: true })
  root.querySelector<HTMLButtonElement>('#reset-level-btn')?.addEventListener('click', onResetLevel, { once: true })
}

export function renderVocabLevelSelect(
  root: HTMLElement,
  onSelect: (level: Level) => void,
  onBack: () => void,
): void {
  const levels: Level[] = ['A1', 'A2', 'B1', 'B1+']
  root.innerHTML = `
    <div class="screen screen-level-select">
      <h2>단어 공부 — 레벨 선택</h2>
      <div class="level-grid">
        ${levels
          .map(
            (lv) => `<button class="level-chip" data-level="${lv}">${LEVEL_LABELS[lv]}</button>`,
          )
          .join('')}
      </div>
      <button id="level-back-btn" class="secondary-btn">홈으로</button>
    </div>
  `
  root.querySelectorAll<HTMLButtonElement>('.level-chip').forEach((btn) => {
    btn.addEventListener('click', () => onSelect(btn.dataset.level as Level), { once: true })
  })
  root.querySelector<HTMLButtonElement>('#level-back-btn')!.addEventListener('click', onBack, { once: true })
}

export interface VocabUI {
  setWord(word: string, example: string): void
  setMeaning(meaning: string | null): void
  setProgress(current: number, total: number): void
}

export function renderVocab(
  root: HTMLElement,
  level: Level,
  handlers: {
    onReveal: () => void
    onKnow: () => void
    onDontKnow: () => void
    onReplay: () => void
    onBack: () => void
  },
): VocabUI {
  root.innerHTML = `
    <div class="screen screen-vocab">
      <div class="vocab-top-bar">
        <span class="level-badge">${LEVEL_LABELS[level]}</span>
        <button id="vocab-back-btn" class="icon-btn" aria-label="홈으로">✕</button>
      </div>
      <div class="progress-track"><div class="progress-fill" id="vocab-progress-fill"></div></div>
      <div class="vocab-card">
        <div class="vocab-word-row">
          <div class="vocab-word" id="vocab-word"></div>
          <button id="vocab-replay-btn" class="icon-btn" aria-label="다시 듣기">🔊</button>
        </div>
        <div class="vocab-example" id="vocab-example"></div>
        <div class="vocab-divider" id="vocab-divider" style="display:none"></div>
        <div class="vocab-meaning" id="vocab-meaning"></div>
      </div>
      <button id="vocab-reveal-btn" class="secondary-btn vocab-reveal-btn">뜻 보기</button>
      <div class="vocab-actions" id="vocab-actions" style="display:none">
        <button id="vocab-dontknow-btn" class="action-btn action-btn-dontknow">✕ &nbsp;몰라요</button>
        <button id="vocab-know-btn" class="action-btn action-btn-know">✓ &nbsp;알아요</button>
      </div>
    </div>
  `
  const wordEl = root.querySelector<HTMLDivElement>('#vocab-word')!
  const exampleEl = root.querySelector<HTMLDivElement>('#vocab-example')!
  const meaningEl = root.querySelector<HTMLDivElement>('#vocab-meaning')!
  const dividerEl = root.querySelector<HTMLDivElement>('#vocab-divider')!
  const progressFillEl = root.querySelector<HTMLDivElement>('#vocab-progress-fill')!
  const revealBtn = root.querySelector<HTMLButtonElement>('#vocab-reveal-btn')!
  const actionsEl = root.querySelector<HTMLDivElement>('#vocab-actions')!

  revealBtn.addEventListener('click', () => {
    revealBtn.style.display = 'none'
    actionsEl.style.display = 'flex'
    dividerEl.style.display = 'block'
    handlers.onReveal()
  })
  root.querySelector<HTMLButtonElement>('#vocab-know-btn')!.addEventListener('click', handlers.onKnow)
  root.querySelector<HTMLButtonElement>('#vocab-dontknow-btn')!.addEventListener('click', handlers.onDontKnow)
  root.querySelector<HTMLButtonElement>('#vocab-replay-btn')!.addEventListener('click', handlers.onReplay)
  root.querySelector<HTMLButtonElement>('#vocab-back-btn')!.addEventListener('click', handlers.onBack)

  return {
    setWord: (word, example) => {
      wordEl.textContent = word
      exampleEl.textContent = example
      meaningEl.textContent = ''
      dividerEl.style.display = 'none'
      revealBtn.style.display = 'inline-block'
      actionsEl.style.display = 'none'
    },
    setMeaning: (meaning) => {
      meaningEl.textContent = meaning ?? ''
    },
    setProgress: (current, total) => {
      const pct = total > 0 ? Math.round((current / total) * 100) : 0
      progressFillEl.style.width = `${pct}%`
    },
  }
}

export function renderLoading(root: HTMLElement, message: string): void {
  root.innerHTML = `
    <div class="screen screen-loading">
      <p class="hint">${message}</p>
    </div>
  `
}

export function renderUnsupported(root: HTMLElement, message: string, onBack: () => void): void {
  root.innerHTML = `
    <div class="screen screen-error">
      <h2>사용할 수 없어요</h2>
      <p>${message}</p>
      <button id="back-btn" class="start-btn">홈으로</button>
    </div>
  `
  root.querySelector<HTMLButtonElement>('#back-btn')!.addEventListener('click', onBack, { once: true })
}

export function renderSession(root: HTMLElement, level: string): SessionUI {
  root.innerHTML = `
    <div class="screen screen-session">
      <div class="level-badge">${level}</div>
      <div class="question" id="question-text"></div>
      <div class="answer" id="answer-text"></div>
      <div class="status" id="status-text"></div>
    </div>
  `
  const questionEl = root.querySelector<HTMLDivElement>('#question-text')!
  const answerEl = root.querySelector<HTMLDivElement>('#answer-text')!
  const statusEl = root.querySelector<HTMLDivElement>('#status-text')!
  return {
    setQuestion: (text) => {
      questionEl.textContent = text
      answerEl.textContent = ''
    },
    setAnswer: (text) => {
      answerEl.textContent = text
    },
    setStatus: (text) => {
      statusEl.textContent = text
    },
  }
}
