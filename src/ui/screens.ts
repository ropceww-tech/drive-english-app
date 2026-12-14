import type { Level } from '../types'

export interface SessionUI {
  addAiMessage(text: string): void
  addUserMessage(text: string): void
  setStatus(text: string): void
  setTextInputHandler(handler: ((text: string) => void) | null): void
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
  lastVocabLevel: Level | null,
  onStart: () => void,
  onVocab: () => void,
  onResetLevel: () => void,
  onChangeVocabLevel: () => void,
  onVoiceSettings: () => void,
): void {
  const conversationTitle = savedLevel ? '영어 회화 연습' : '레벨 테스트'
  const conversationDesc = savedLevel
    ? `음성으로 대화 연습 (현재 레벨: ${LEVEL_LABELS[savedLevel]})`
    : '5~7문장으로 내 레벨부터 확인해요 (마이크 필요)'
  const vocabDesc = lastVocabLevel
    ? `이어하기 (${LEVEL_LABELS[lastVocabLevel]}) · 마이크 불필요`
    : '탭으로만 진행 (마이크 불필요)'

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
            <span class="category-desc">${vocabDesc}</span>
          </span>
        </button>
      </div>
      <div class="text-link-row">
        ${savedLevel ? '<button id="reset-level-btn" class="text-link">레벨 다시 측정하기</button>' : ''}
        ${lastVocabLevel ? '<button id="change-vocab-level-btn" class="text-link">단어 레벨 변경</button>' : ''}
        <button id="voice-settings-btn" class="text-link">음성 설정</button>
      </div>
    </div>
  `
  root.querySelector<HTMLButtonElement>('#start-btn')!.addEventListener('click', onStart, { once: true })
  root.querySelector<HTMLButtonElement>('#vocab-btn')!.addEventListener('click', onVocab, { once: true })
  root.querySelector<HTMLButtonElement>('#reset-level-btn')?.addEventListener('click', onResetLevel, { once: true })
  root
    .querySelector<HTMLButtonElement>('#change-vocab-level-btn')
    ?.addEventListener('click', onChangeVocabLevel, { once: true })
  root.querySelector<HTMLButtonElement>('#voice-settings-btn')!.addEventListener('click', onVoiceSettings, {
    once: true,
  })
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
  setChoices(choices: string[], onChoose: (index: number) => void): void
  showResult(selectedIndex: number, correctIndex: number, explanation: string | null): void
  setProgress(current: number, total: number): void
}

// 말해보카류 사지선다 퀴즈 형태: 단어+예문을 보여주고 뜻 4개 중 하나를 고르게 한다.
// 정답/오답을 즉시 색으로 표시하고 다음 문제로 자동 전환한다.
export function renderVocab(
  root: HTMLElement,
  level: Level,
  handlers: { onReplay: () => void; onBack: () => void },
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
      </div>
      <div class="vocab-quiz-label">이 단어의 뜻은?</div>
      <div class="vocab-choices" id="vocab-choices"></div>
      <div class="vocab-explanation" id="vocab-explanation" style="display:none"></div>
    </div>
  `
  const wordEl = root.querySelector<HTMLDivElement>('#vocab-word')!
  const exampleEl = root.querySelector<HTMLDivElement>('#vocab-example')!
  const progressFillEl = root.querySelector<HTMLDivElement>('#vocab-progress-fill')!
  const choicesEl = root.querySelector<HTMLDivElement>('#vocab-choices')!
  const explanationEl = root.querySelector<HTMLDivElement>('#vocab-explanation')!

  root.querySelector<HTMLButtonElement>('#vocab-replay-btn')!.addEventListener('click', handlers.onReplay)
  root.querySelector<HTMLButtonElement>('#vocab-back-btn')!.addEventListener('click', handlers.onBack)

  return {
    setWord: (word, example) => {
      wordEl.textContent = word
      exampleEl.textContent = example
      explanationEl.style.display = 'none'
    },
    setChoices: (choices, onChoose) => {
      let answered = false
      choicesEl.innerHTML = choices
        .map((choice, i) => `<button class="choice-btn" data-index="${i}">${choice}</button>`)
        .join('')
      choicesEl.querySelectorAll<HTMLButtonElement>('.choice-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (answered) return
          answered = true
          onChoose(Number(btn.dataset.index))
        })
      })
    },
    showResult: (selectedIndex, correctIndex, explanation) => {
      const buttons = choicesEl.querySelectorAll<HTMLButtonElement>('.choice-btn')
      buttons.forEach((btn, i) => {
        btn.disabled = true
        if (i === correctIndex) btn.classList.add('choice-btn-correct')
        else if (i === selectedIndex) btn.classList.add('choice-btn-wrong')
      })
      if (explanation) {
        explanationEl.style.display = 'block'
        explanationEl.textContent = `💡 ${explanation}`
      } else {
        explanationEl.style.display = 'none'
      }
    },
    setProgress: (current, total) => {
      const pct = total > 0 ? Math.round((current / total) * 100) : 0
      progressFillEl.style.width = `${pct}%`
    },
  }
}

export interface VoiceOption {
  name: string
  lang: string
}

// 기기마다 설치된 음성이 달라 자동 선택만으로는 한계가 있다. 목록을 직접 보여주고
// 하나씩 들어본 뒤 고르게 한다.
export function renderVoiceSelect(
  root: HTMLElement,
  lang: 'en' | 'ko',
  voices: VoiceOption[],
  savedName: string | null,
  handlers: {
    onPreview: (name: string) => void
    onSelect: (name: string) => void
    onSwitchLang: (lang: 'en' | 'ko') => void
    onBack: () => void
  },
): void {
  const title = lang === 'en' ? '영어 음성 선택' : '한국어 음성 선택'
  const otherLang = lang === 'en' ? 'ko' : 'en'
  const otherLabel = lang === 'en' ? '한국어 음성 보기' : '영어 음성 보기'
  root.innerHTML = `
    <div class="screen screen-voice-select">
      <h2>${title}</h2>
      <button id="voice-switch-lang-btn" class="text-link">${otherLabel}</button>
      ${
        voices.length === 0
          ? '<p class="hint">이 브라우저에는 선택 가능한 음성이 없어요. 기본 음성으로 재생됩니다.</p>'
          : '<p class="hint">하나씩 눌러서 들어보고, 마음에 드는 음성의 "이걸로 쓰기"를 누르세요.</p>'
      }
      <div class="voice-list">
        ${voices
          .map(
            (v, i) => `
          <div class="voice-row ${v.name === savedName ? 'voice-row-selected' : ''}" data-index="${i}">
            <button class="icon-btn voice-preview-btn" data-index="${i}" aria-label="미리듣기">🔊</button>
            <span class="voice-name">${v.name}${v.name === savedName ? ' ✓' : ''}</span>
            <button class="text-link voice-select-btn" data-index="${i}">이걸로 쓰기</button>
          </div>`,
          )
          .join('')}
      </div>
      <button id="voice-back-btn" class="secondary-btn">뒤로</button>
    </div>
  `
  root.querySelectorAll<HTMLButtonElement>('.voice-preview-btn').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onPreview(voices[Number(btn.dataset.index)].name))
  })
  root.querySelectorAll<HTMLButtonElement>('.voice-select-btn').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onSelect(voices[Number(btn.dataset.index)].name))
  })
  root.querySelector<HTMLButtonElement>('#voice-back-btn')!.addEventListener('click', handlers.onBack, {
    once: true,
  })
  root
    .querySelector<HTMLButtonElement>('#voice-switch-lang-btn')!
    .addEventListener('click', () => handlers.onSwitchLang(otherLang), { once: true })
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

// GitHub 1242★ 오픈소스 HiKid(xiaochong/hi-kid) 참고: 질문 1개를 매번 덮어쓰는 대신
// 실제 메신저처럼 대화가 쌓이는 채팅 버블 스레드로 보여준다.
export function renderSession(root: HTMLElement, level: string): SessionUI {
  root.innerHTML = `
    <div class="screen screen-session">
      <div class="chat-header">
        <span class="level-badge">${level}</span>
        <span class="status" id="status-text"></span>
      </div>
      <div class="chat-thread" id="chat-thread"></div>
      <form id="text-answer-form" class="text-answer-form">
        <input id="text-answer-input" class="text-answer-input" type="text" placeholder="말하기 대신 타이핑해도 돼요" autocomplete="off" />
        <button type="submit" class="text-answer-submit">전송</button>
      </form>
    </div>
  `
  const threadEl = root.querySelector<HTMLDivElement>('#chat-thread')!
  const statusEl = root.querySelector<HTMLSpanElement>('#status-text')!
  const formEl = root.querySelector<HTMLFormElement>('#text-answer-form')!
  const inputEl = root.querySelector<HTMLInputElement>('#text-answer-input')!

  function appendBubble(text: string, who: 'ai' | 'user'): void {
    const bubble = document.createElement('div')
    bubble.className = `bubble bubble-${who}`
    bubble.textContent = text
    threadEl.appendChild(bubble)
    threadEl.scrollTop = threadEl.scrollHeight
  }

  let currentHandler: ((text: string) => void) | null = null
  formEl.addEventListener('submit', (e) => {
    e.preventDefault()
    if (!currentHandler) return
    const text = inputEl.value
    inputEl.value = ''
    currentHandler(text)
  })

  return {
    addAiMessage: (text) => appendBubble(text, 'ai'),
    addUserMessage: (text) => appendBubble(text, 'user'),
    setStatus: (text) => {
      statusEl.textContent = text
    },
    setTextInputHandler: (handler) => {
      currentHandler = handler
    },
  }
}
