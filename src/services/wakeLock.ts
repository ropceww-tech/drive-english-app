let sentinel: WakeLockSentinel | null = null

async function acquire(): Promise<void> {
  if (!navigator.wakeLock) return
  try {
    sentinel = await navigator.wakeLock.request('screen')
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
