import { renderHome, renderSession, renderUnsupported } from '../ui/screens'
import { isSttSupported } from '../services/stt'
import { enableWakeLock, disableWakeLock } from '../services/wakeLock'
import { getSavedLevel, saveLevel } from '../storage/userLevel'
import { saveSessionLog } from '../storage/sessionLog'
import { runPlacementTest } from '../flows/placementTest'
import { runMainSession } from '../flows/mainSession'
import type { Level, TurnRecord } from '../types'

async function requestMicPermission(): Promise<boolean> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    stream.getTracks().forEach((t) => t.stop())
    return true
  } catch {
    return false
  }
}

export function runApp(root: HTMLElement): void {
  showHome()

  function showHome(): void {
    renderHome(root, () => {
      void startSession()
    })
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

    const granted = await requestMicPermission()
    if (!granted) {
      renderUnsupported(root, '마이크 권한이 필요해요. 브라우저 설정에서 마이크를 허용해주세요.', showHome)
      return
    }

    await enableWakeLock()

    try {
      const savedLevel = getSavedLevel()
      if (!savedLevel) {
        await runPlacement()
      } else {
        await runMain(savedLevel)
      }
    } finally {
      await disableWakeLock()
      showHome()
    }
  }

  async function runPlacement(): Promise<void> {
    const ui = renderSession(root, '레벨 테스트')
    const startedAt = Date.now()
    const outcome = await runPlacementTest(ui)
    await saveSessionLog({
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
    await saveSessionLog({
      type: 'main',
      startedAt,
      endedAt: Date.now(),
      startLevel: level,
      endLevel: outcome.endLevel,
      turns: outcome.turns as TurnRecord[],
    })
  }
}
