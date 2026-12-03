import type { VoiceCommand } from '../types'

// STT는 영어 답변 인식 정확도를 위해 lang='en-US'로 고정한다. 한국어 명령을 말해도
// 그대로 한글로 반환되는 경우와 깨진 로마자로 반환되는 경우가 둘 다 있어, 두 케이스를
// 최대한 함께 커버한다. 완벽한 한국어 인식률은 보장되지 않는 v1의 알려진 한계다.
const COMMAND_PHRASES: Record<VoiceCommand, string[]> = {
  repeat: ['다시', '다시요', '다시 말해', 'repeat', 'again', 'say again'],
  easier: ['더 쉽게', '쉽게', 'easier', 'too hard', 'more easy'],
  slower: ['더 천천히', '천천히', 'slower', 'slow down', 'more slowly'],
  stop: ['종료', '그만', '끝', 'stop', 'end', 'quit', 'finish'],
  dontknow: ['모르겠어요', '모르겠어', '몰라요', '모르겠다', '모르겠음', "i don't know", 'dont know', 'no idea'],
}

function normalize(text: string): string {
  return text.toLowerCase().trim().replace(/[.,!?]/g, '')
}

/** 트랜스크립트가 음성 명령과 일치하면 해당 명령을, 아니면 null을 반환한다. */
export function matchVoiceCommand(transcript: string): VoiceCommand | null {
  const normalized = normalize(transcript)
  if (!normalized) return null
  for (const [command, phrases] of Object.entries(COMMAND_PHRASES) as [VoiceCommand, string[]][]) {
    if (phrases.some((phrase) => normalized.includes(phrase))) {
      return command
    }
  }
  return null
}
