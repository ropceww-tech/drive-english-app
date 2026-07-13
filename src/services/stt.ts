const NO_RESPONSE_TIMEOUT_MS = 10_000

export interface ListenResult {
  transcript: string
  noResponse: boolean
}

export function isSttSupported(): boolean {
  return !!(window.SpeechRecognition || window.webkitSpeechRecognition)
}

function createRecognition(): SpeechRecognitionLike {
  const Ctor = window.SpeechRecognition ?? window.webkitSpeechRecognition
  if (!Ctor) throw new Error('SpeechRecognition unsupported')
  const rec = new Ctor()
  rec.lang = 'en-US'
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
