import type { Level } from '../types'

const RATE_BY_LEVEL: Record<Level, number> = {
  A1: 0.8,
  A2: 1.0,
  B1: 1.0,
  'B1+': 1.15,
}

// 모바일 브라우저(특히 Android Chrome)는 첫 speak() 전에 음성 목록이 로딩되지 않았거나
// speak() 직전 cancel()을 호출하면 onend/onerror가 아예 발생하지 않고 조용히 멈추는
// 경우가 있다. 그래서 (1) 시작 시 getVoices()를 미리 한 번 불러 두고 (2) 실제로
// 말하는 중일 때만 cancel()을 호출하며 (3) 타임아웃으로 무한 대기를 막는다.
const SPEAK_TIMEOUT_MS = 12_000

if ('speechSynthesis' in window) {
  window.speechSynthesis.getVoices()
  window.speechSynthesis.addEventListener('voiceschanged', () => window.speechSynthesis.getVoices(), {
    once: true,
  })
}

let rateOverride: number | null = null

export function baseRateFor(level: Level): number {
  return rateOverride ?? RATE_BY_LEVEL[level]
}

/** "더 천천히" 명령: 다음 발화부터 즉시 -0.15 (하한 0.5), 레벨 자체는 변경하지 않는다. */
export function slowDown(level: Level): number {
  const current = rateOverride ?? RATE_BY_LEVEL[level]
  rateOverride = Math.max(0.5, current - 0.15)
  return rateOverride
}

export function resetRateOverride(): void {
  rateOverride = null
}

function speakUtterance(utter: SpeechSynthesisUtterance): Promise<void> {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) {
      resolve()
      return
    }
    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      window.clearTimeout(timeoutId)
      resolve()
    }
    const timeoutId = window.setTimeout(finish, SPEAK_TIMEOUT_MS)
    utter.onend = finish
    utter.onerror = finish
    try {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel()
      }
      window.speechSynthesis.speak(utter)
    } catch {
      finish()
    }
  })
}

// Some in-app browsers (KakaoTalk/Instagram in-app WebView, etc.) implement
// `speechSynthesis` only partially or not at all, so `SpeechSynthesisUtterance`
// itself can be undefined even when the `'speechSynthesis' in window` check above
// passes. The constructor call below throws before speakUtterance's own guard
// ever runs, so it needs its own guard here.
const hasSpeechSynthesis = typeof SpeechSynthesisUtterance !== 'undefined'

export function speak(text: string, level: Level): Promise<void> {
  if (!hasSpeechSynthesis) return Promise.resolve()
  const utter = new SpeechSynthesisUtterance(text)
  utter.lang = 'en-US'
  utter.rate = baseRateFor(level)
  return speakUtterance(utter)
}

export function speakKorean(text: string): Promise<void> {
  if (!hasSpeechSynthesis) return Promise.resolve()
  const utter = new SpeechSynthesisUtterance(text)
  utter.lang = 'ko-KR'
  utter.rate = 1.0
  return speakUtterance(utter)
}
