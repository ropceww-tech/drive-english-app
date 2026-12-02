export interface SessionUI {
  setQuestion(text: string): void
  setAnswer(text: string): void
  setStatus(text: string): void
}

export function renderHome(root: HTMLElement, onStart: () => void): void {
  root.innerHTML = `
    <div class="screen screen-home">
      <h1>운전 중 영어회화</h1>
      <button id="start-btn" class="start-btn">시작</button>
      <p class="hint">시작을 누르면 마이크 권한을 한 번 요청합니다.<br />세션 중에는 음성으로만 진행돼요.</p>
    </div>
  `
  root.querySelector<HTMLButtonElement>('#start-btn')!.addEventListener('click', onStart, { once: true })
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
