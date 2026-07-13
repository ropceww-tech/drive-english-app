import { gradeAndContinue, type ConversationTurn } from '../services/claude'
import { speak, speakKorean, slowDown, resetRateOverride } from '../services/tts'
import { listenOnce } from '../services/stt'
import { matchVoiceCommand } from '../services/voiceCommands'
import type { SessionUI } from '../ui/screens'
import type { Level, TurnRecord } from '../types'

export interface PlacementOutcome {
  aborted: boolean
  level: Level
  turns: TurnRecord[]
}

const FIRST_QUESTION = 'What is your name?'

function stepToLevel(step: number): Level {
  if (step <= 2) return 'A1'
  if (step <= 4) return 'A2'
  return 'B1'
}

export async function runPlacementTest(ui: SessionUI): Promise<PlacementOutcome> {
  resetRateOverride()
  const turns: TurnRecord[] = []
  const history: ConversationTurn[] = []

  ui.setStatus('플레이스먼트 테스트')
  await speakKorean('이건 시험이 아니라 그냥 대화예요. 편하게 답해주세요.')

  let step = 1
  let level = stepToLevel(step)
  let currentQuestion = FIRST_QUESTION

  while (step <= 7) {
    level = stepToLevel(step)
    ui.setQuestion(currentQuestion)
    await speak(currentQuestion, level)

    const { transcript, noResponse } = await listenOnce()
    ui.setAnswer(transcript)

    if (noResponse) {
      turns.push({
        question: currentQuestion,
        answer: '',
        correctedSentence: '',
        errorCount: 0,
        level,
        noResponse: true,
        timestamp: Date.now(),
      })
      const finalLevel = stepToLevel(Math.max(1, step - 1))
      await speakKorean(`당신은 ${finalLevel} 레벨로 시작합니다.`)
      return { aborted: false, level: finalLevel, turns }
    }

    const command = matchVoiceCommand(transcript)
    if (command === 'stop') {
      return { aborted: true, level, turns }
    }
    if (command === 'repeat') {
      continue
    }
    if (command === 'slower') {
      slowDown(level)
      continue
    }
    if (command === 'easier') {
      // 플레이스먼트 중 "더 쉽게" = 여기가 한계라는 신호로 보고 직전 단계에서 확정한다.
      const finalLevel = stepToLevel(Math.max(1, step - 1))
      await speakKorean(`당신은 ${finalLevel} 레벨로 시작합니다.`)
      return { aborted: false, level: finalLevel, turns }
    }

    const result = await gradeAndContinue(level, history, transcript)
    history.push({ question: currentQuestion, answer: transcript })
    turns.push({
      question: currentQuestion,
      answer: transcript,
      correctedSentence: result.correctedSentence,
      errorCount: result.errorCount,
      level,
      noResponse: false,
      timestamp: Date.now(),
    })

    const wordCount = transcript.split(/\s+/).filter(Boolean).length
    const score = wordCount - 2 * result.errorCount
    if (score < 2) {
      const finalLevel = stepToLevel(Math.max(1, step - 1))
      await speakKorean(`당신은 ${finalLevel} 레벨로 시작합니다.`)
      return { aborted: false, level: finalLevel, turns }
    }

    currentQuestion = result.nextQuestion
    step += 1
  }

  const finalLevel = stepToLevel(7)
  await speakKorean(`당신은 ${finalLevel} 레벨로 시작합니다.`)
  return { aborted: false, level: finalLevel, turns }
}
