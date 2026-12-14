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

// 브라우저 기본값은 보통 제일 로봇 같은 레거시 음성이라, 설치돼 있으면 더 자연스러운
// 뉴럴/프리미엄 음성을 이름으로 찾아서 우선 사용한다. (브라우저·OS별로 설치된 음성이 달라
// 전부 없을 수도 있으므로 순서대로 시도하고 없으면 그냥 기본값에 맡긴다.)
const EN_VOICE_PREFERENCE = [
  'Google US English',
  'Microsoft Aria Online (Natural)',
  'Microsoft Jenny Online (Natural)',
  'Microsoft Guy Online (Natural)',
  'Samantha',
  'Google UK English Female',
]

const KO_VOICE_PREFERENCE = [
  'Google 한국의',
  'Microsoft SunHi Online (Natural)',
  'Microsoft InJoon Online (Natural)',
  '유나',
  'Yuna',
]

function pickVoice(langPrefix: string, preference: string[]): SpeechSynthesisVoice | undefined {
  if (!('speechSynthesis' in window)) return undefined
  const voices = window.speechSynthesis.getVoices()
  const candidates = voices.filter((v) => v.lang.toLowerCase().startsWith(langPrefix.toLowerCase()))
  for (const name of preference) {
    const match = candidates.find((v) => v.name.includes(name))
    if (match) return match
  }
  // 이름 매칭이 안 되면, 로컬 내장 음성보다 더 자연스러운 경우가 많은 원격(서버) 음성을 우선한다.
  return candidates.find((v) => !v.localService) ?? candidates[0]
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
  const voice = pickVoice('en', EN_VOICE_PREFERENCE)
  if (voice) utter.voice = voice
  return speakUtterance(utter)
}

export function speakKorean(text: string): Promise<void> {
  if (!hasSpeechSynthesis) return Promise.resolve()
  const utter = new SpeechSynthesisUtterance(text)
  utter.lang = 'ko-KR'
  utter.rate = 1.0
  const voice = pickVoice('ko', KO_VOICE_PREFERENCE)
  if (voice) utter.voice = voice
  return speakUtterance(utter)
}
