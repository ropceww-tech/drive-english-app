import type { Level } from './types'

const ORDER: Level[] = ['A1', 'A2', 'B1', 'B1+']

export function stepUp(level: Level): Level {
  const i = ORDER.indexOf(level)
  return ORDER[Math.min(ORDER.length - 1, i + 1)]
}

export function stepDown(level: Level): Level {
  const i = ORDER.indexOf(level)
  return ORDER[Math.max(0, i - 1)]
}
