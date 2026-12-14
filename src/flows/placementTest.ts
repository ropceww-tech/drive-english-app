import { gradeAndContinue, explainQuestion, type ConversationTurn } from '../services/claude'
import { speak, speakKorean, slowDown, resetRateOverride } from '../services/tts'
import { getAnswer } from '../services/answerInput'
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

// TTS 음성이 안 나오는 기기/상황(무음모드 등)에서도 진행 상황을 확인할 수 있도록
// 한국어 안내는 항상 채팅창에도 말풍선으로 같이 띄운다.
async function announceKorean(ui: SessionUI, text: string): Promise<void> {
  ui.addAiMessage(text)
  ui.setStatus('말하는 중...')
  await speakKorean(text)
  ui.setStatus('플레이스먼트 테스트')
}

export async function runPlacementTest(ui: SessionUI): Promise<PlacementOutcome> {
  resetRateOverride()
  const turns: TurnRecord[] = []
  const history: ConversationTurn[] = []

  ui.setStatus('플레이스먼트 테스트')
  await announceKorean(ui, '이건 시험이 아니라 그냥 대화예요. 편하게 답해주세요.')

  let step = 1
  let level = stepToLevel(step)
  let currentQuestion = FIRST_QUESTION
  ui.addAiMessage(currentQuestion)

  while (step <= 7) {
    level = stepToLevel(step)
    await speak(currentQuestion, level)

    const { transcript, noResponse } = await getAnswer(ui)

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
      await announceKorean(ui, `당신은 ${finalLevel} 레벨로 시작합니다.`)
      return { aborted: false, level: finalLevel, turns }
    }
    ui.addUserMessage(transcript)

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
      await announceKorean(ui, `당신은 ${finalLevel} 레벨로 시작합니다.`)
      return { aborted: false, level: finalLevel, turns }
    }
    if (command === 'dontknow') {
      // 같은 질문을 한국어로 쉽게 설명해주고, 질문/단계는 바꾸지 않은 채 다시 들려준다.
      ui.setStatus('설명하는 중...')
      const explanation = await explainQuestion(level, currentQuestion)
      ui.addAiMessage(`💡 ${explanation.explanationKo} (예: "${explanation.exampleAnswerEn}")`)
      ui.setStatus('플레이스먼트 테스트')
      await speakKorean(explanation.explanationKo)
      continue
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
      await announceKorean(ui, `당신은 ${finalLevel} 레벨로 시작합니다.`)
      return { aborted: false, level: finalLevel, turns }
    }

    currentQuestion = result.nextQuestion
    ui.addAiMessage(currentQuestion)
    step += 1
  }

  const finalLevel = stepToLevel(7)
  await announceKorean(ui, `당신은 ${finalLevel} 레벨로 시작합니다.`)
  return { aborted: false, level: finalLevel, turns }
}
