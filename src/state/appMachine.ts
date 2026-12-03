import { renderHome, renderLoading, renderSession, renderUnsupported, renderVocabLevelSelect } from '../ui/screens'
import { isSttSupported } from '../services/stt'
import { enableWakeLock, disableWakeLock } from '../services/wakeLock'
import { clearSavedLevel, getSavedLevel, saveLevel } from '../storage/userLevel'
import { saveSessionLog } from '../storage/sessionLog'
import { runPlacementTest } from '../flows/placementTest'
import { runMainSession } from '../flows/mainSession'
import { startVocabStudy } from '../flows/vocabStudy'
import { getLastVocabLevel } from '../storage/vocabProgress'
import type { Level, SessionLog, TurnRecord } from '../types'

// IndexedDB can also be blocked in some browser contexts. A logging failure
// should never take the whole session down, so it's swallowed here.
async function safeSaveSessionLog(log: SessionLog): Promise<void> {
  try {
    await saveSessionLog(log)
  } catch (err) {
    console.error('drive-english failed to save session log:', err)
  }
}

const MIC_PERMISSION_TIMEOUT_MS = 8_000

// Some mobile browsers never settle the getUserMedia() promise even after the
// user taps "Allow" in the permission dialog. When that happens the whole app
// looks frozen. Treat a timeout as "unknown" and proceed anyway - the speech
// recognition API will request microphone access again on its own.
function requestMicPermission(): Promise<'granted' | 'denied' | 'unknown'> {
  return new Promise((resolve) => {
    let settled = false
    const finish = (result: 'granted' | 'denied' | 'unknown') => {
      if (settled) return
      settled = true
      window.clearTimeout(timeoutId)
      resolve(result)
    }
    const timeoutId = window.setTimeout(() => finish('unknown'), MIC_PERMISSION_TIMEOUT_MS)
    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        stream.getTracks().forEach((t) => t.stop())
        finish('granted')
      })
      .catch(() => finish('denied'))
  })
}

export function runApp(root: HTMLElement): void {
  showHome()

  function showHome(): void {
    renderHome(
      root,
      getSavedLevel(),
      getLastVocabLevel(),
      () => {
        void startSession()
      },
      () => {
        // 마지막으로 공부하던 레벨이 있으면 레벨 선택을 건너뛰고 바로 이어서 시작한다.
        const lastLevel = getLastVocabLevel()
        if (lastLevel) {
          startVocabStudy(root, lastLevel, showHome)
        } else {
          renderVocabLevelSelect(
            root,
            (level) => {
              startVocabStudy(root, level, showHome)
            },
            showHome,
          )
        }
      },
      () => {
        clearSavedLevel()
        showHome()
      },
      () => {
        renderVocabLevelSelect(
          root,
          (level) => {
            startVocabStudy(root, level, showHome)
          },
          showHome,
        )
      },
    )
  }

  async function startSession(): Promise<void> {
    if (!isSttSupported()) {
      renderUnsupported(
        root,
        '이 브라우저는 음성 인식을 지원하지 않아요. 최신 Chrome(안드로이드/데스크톱)에서 사용해주세요.',
        showHome,
      )
      return
    }

    // Tapping "시작" used to leave the home screen visually unchanged while mic
    // permission + wake lock were being requested (up to ~13s combined timeout),
    // which looked identical to a frozen app. Show progress immediately instead.
    renderLoading(root, '마이크 권한 요청 중...')

    const permission = await requestMicPermission()
    if (permission === 'denied') {
      renderUnsupported(root, '마이크 권한이 필요해요. 브라우저 설정에서 마이크를 허용해주세요.', showHome)
      return
    }

    renderLoading(root, '화면 유지 설정 중...')
    await enableWakeLock()
    renderLoading(root, '레벨 확인 중...')

    try {
      const savedLevel = getSavedLevel()
      if (!savedLevel) {
        await runPlacement()
      } else {
        await runMain(savedLevel)
      }
    } catch (err) {
      // An uncaught exception used to leave the screen looking completely frozen
      // with no feedback at all. Log it and show the real error message on screen
      // so the next failure is immediately diagnosable.
      console.error('drive-english session error:', err)
      await disableWakeLock()
      const message = err instanceof Error ? err.message : String(err)
      renderUnsupported(root, `Something went wrong: ${message}`, showHome)
      return
    }
    await disableWakeLock()
    showHome()
  }

  async function runPlacement(): Promise<void> {
    const ui = renderSession(root, '레벨 테스트')
    const startedAt = Date.now()
    const outcome = await runPlacementTest(ui)
    await safeSaveSessionLog({
      type: 'placement',
      startedAt,
      endedAt: Date.now(),
      startLevel: null,
      endLevel: outcome.aborted ? null : outcome.level,
      turns: outcome.turns,
    })
    if (outcome.aborted) return
    saveLevel(outcome.level)
    await runMain(outcome.level)
  }

  async function runMain(level: Level): Promise<void> {
    const ui = renderSession(root, level)
    const startedAt = Date.now()
    const outcome = await runMainSession(level, ui)
    if (outcome.endLevel !== level) saveLevel(outcome.endLevel)
    await safeSaveSessionLog({
      type: 'main',
      startedAt,
      endedAt: Date.now(),
      startLevel: level,
      endLevel: outcome.endLevel,
      turns: outcome.turns as TurnRecord[],
    })
  }
}
