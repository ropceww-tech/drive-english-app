const NO_RESPONSE_TIMEOUT_MS = 10_000

export interface ListenResult {
  transcript: string
  noResponse: boolean
}

export function isSttSupported(): boolean {
  return !!(window.SpeechRecognition || window.webkitSpeechRecognition)
}

// lang을 'en-US'로 고정했을 때는 사용자가 한국어로 "모르겠어요"라고 말해도 엔진이
// 비슷하게 들리는 영어 단어들로 억지로 바꿔버려 명령이 전혀 인식되지 않았다.
// 'ko-KR'로 바꾸면 한국어 명령은 정확히 잡히고, Google 엔진은 섞여 들어오는 영어
// 문장도 상당 부분 로마자 그대로 받아적어주므로 영어 답변 인식도 크게 나빠지지 않는다.
function createRecognition(): SpeechRecognitionLike {
  const Ctor = window.SpeechRecognition ?? window.webkitSpeechRecognition
  if (!Ctor) throw new Error('SpeechRecognition unsupported')
  const rec = new Ctor()
  rec.lang = 'ko-KR'
  rec.continuous = false
  rec.interimResults = true
  rec.maxAlternatives = 1
  return rec
}

/**
 * 한 턴의 답변을 듣는다. 사용자가 말을 멈추면(브라우저 엔드포인팅) 자동 종료.
 * NO_RESPONSE_TIMEOUT_MS 안에 아무 소리도 없으면 noResponse=true로 처리.
 */
export function listenOnce(): Promise<ListenResult> {
  return new Promise((resolve) => {
    const rec = createRecognition()
    let finalTranscript = ''
    let settled = false

    const timeoutId = window.setTimeout(() => {
      if (settled) return
      try {
        rec.stop()
      } catch {
        finish()
      }
    }, NO_RESPONSE_TIMEOUT_MS)

    function finish() {
      if (settled) return
      settled = true
      window.clearTimeout(timeoutId)
      const transcript = finalTranscript.trim()
      resolve({ transcript, noResponse: transcript.length === 0 })
    }

    rec.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i]
        if (result.isFinal) {
          finalTranscript += result[0].transcript + ' '
        }
      }
    }
    rec.onerror = () => {
      finish()
    }
    rec.onend = () => {
      finish()
    }

    try {
      rec.start()
    } catch {
      finish()
    }
  })
}
