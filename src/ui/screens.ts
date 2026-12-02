export interface SessionUI {
  setQuestion(text: string): void
  setAnswer(text: string): void
  setStatus(text: string): void
}

export function renderHome(root: HTMLElement, onStart: () => void, onVocab: () => void): void {
  root.innerHTML = `
    <div class="screen screen-home">
      <h1>운전 중 영어회화</h1>
      <button id="start-btn" class="start-btn">시작</button>
      <p class="hint">시작을 누르면 마이크 권한을 한 번 요청합니다.<br />세션 중에는 음성으로만 진행돼요.</p>
      <button id="vocab-btn" class="secondary-btn">단어 공부 (마이크 불필요)</button>
    </div>
  `
  root.querySelector<HTMLButtonElement>('#start-btn')!.addEventListener('click', onStart, { once: true })
  root.querySelector<HTMLButtonElement>('#vocab-btn')!.addEventListener('click', onVocab, { once: true })
}

export interface VocabUI {
  setWord(word: string, example: string): void
  setMeaning(meaning: string | null): void
  setProgress(text: string): void
}

export function renderVocab(
  root: HTMLElement,
  handlers: { onReveal: () => void; onKnow: () => void; onDontKnow: () => void; onBack: () => void },
): VocabUI {
  root.innerHTML = `
    <div class="screen screen-vocab">
      <div class="status" id="vocab-progress"></div>
      <div class="question" id="vocab-word"></div>
      <div class="answer" id="vocab-example"></div>
      <div class="answer" id="vocab-meaning"></div>
      <button id="vocab-reveal-btn" class="secondary-btn">뜻 보기</button>
      <div class="vocab-actions" id="vocab-actions" style="display:none">
        <button id="vocab-dontknow-btn" class="start-btn start-btn-dim">몰라요</button>
        <button id="vocab-know-btn" class="start-btn">알아요</button>
      </div>
      <button id="vocab-back-btn" class="secondary-btn">홈으로</button>
    </div>
  `
  const wordEl = root.querySelector<HTMLDivElement>('#vocab-word')!
  const exampleEl = root.querySelector<HTMLDivElement>('#vocab-example')!
  const meaningEl = root.querySelector<HTMLDivElement>('#vocab-meaning')!
  const progressEl = root.querySelector<HTMLDivElement>('#vocab-progress')!
  const revealBtn = root.querySelector<HTMLButtonElement>('#vocab-reveal-btn')!
  const actionsEl = root.querySelector<HTMLDivElement>('#vocab-actions')!

  revealBtn.addEventListener('click', () => {
    revealBtn.style.display = 'none'
    actionsEl.style.display = 'flex'
    handlers.onReveal()
  })
  root.querySelector<HTMLButtonElement>('#vocab-know-btn')!.addEventListener('click', handlers.onKnow)
  root.querySelector<HTMLButtonElement>('#vocab-dontknow-btn')!.addEventListener('click', handlers.onDontKnow)
  root.querySelector<HTMLButtonElement>('#vocab-back-btn')!.addEventListener('click', handlers.onBack)

  return {
    setWord: (word, example) => {
      wordEl.textContent = word
      exampleEl.textContent = example
      meaningEl.textContent = ''
      revealBtn.style.display = 'inline-block'
      actionsEl.style.display = 'none'
    },
    setMeaning: (meaning) => {
      meaningEl.textContent = meaning ?? ''
    },
    setProgress: (text) => {
      progressEl.textContent = text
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
