const WAKE_LOCK_TIMEOUT_MS = 5_000

let sentinel: WakeLockSentinel | null = null

async function acquire(): Promise<void> {
    if (!navigator.wakeLock) return
    try {
          const timeout = new Promise<null>((resolve) => window.setTimeout(() => resolve(null), WAKE_LOCK_TIMEOUT_MS))
          sentinel = await Promise.race([navigator.wakeLock.request('screen'), timeout])
    } catch {
          sentinel = null
    }
}

function handleVisibilityChange(): void {
    if (sentinel && document.visibilityState === 'visible') {
          void acquire()
    }
}

export async function enableWakeLock(): Promise<void> {
    await acquire()
    document.addEventListener('visibilitychange', handleVisibilityChange)
}

export async function disableWakeLock(): Promise<void> {
    document.removeEventListener('visibilitychange', handleVisibilityChange)
    if (sentinel) {
          await sentinel.release()
          sentinel = null
    }
}
