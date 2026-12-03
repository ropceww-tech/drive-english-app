import { listenOnce, type ListenResult } from './stt'
import type { SessionUI } from '../ui/screens'

// Below this, a "no response" from listenOnce() almost certainly means STT
// failed or is unsupported (immediate onerror), not that the user was
// genuinely silent for the full NO_RESPONSE_TIMEOUT_MS. Ignore it in that
// case and keep waiting for typed input instead of ending the turn early.
const IMMEDIATE_FAILURE_THRESHOLD_MS = 4_000

// Races speech recognition against the on-screen text input so every turn can
// be answered either by voice or by typing - useful when STT is unsupported,
// the mic is denied, or the user just prefers to type.
export function getAnswer(ui: SessionUI): Promise<ListenResult> {
  return new Promise((resolve) => {
    let settled = false
    const startedAt = Date.now()

    function finish(result: ListenResult): void {
      if (settled) return
      settled = true
      ui.setTextInputHandler(null)
      resolve(result)
    }

    listenOnce()
      .then((result) => {
        if (!result.noResponse) {
          finish(result)
          return
        }
        // Genuinely waited the full timeout in silence - treat as a real no-response.
        if (Date.now() - startedAt > IMMEDIATE_FAILURE_THRESHOLD_MS) {
          finish(result)
        }
        // Otherwise STT failed/unavailable almost instantly - ignore and keep
        // waiting for the user to type.
      })
      .catch(() => {
        // SpeechRecognition unsupported entirely - ignore, rely on typing only.
      })

    ui.setTextInputHandler((text) => {
      const transcript = text.trim()
      finish({ transcript, noResponse: transcript.length === 0 })
    })
  })
}
