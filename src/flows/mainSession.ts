import { gradeAndContinue, explainQuestion, type ConversationTurn } from '../services/claude'
import { speak, speakKorean, slowDown, resetRateOverride } from '../services/tts'
import { getAnswer } from '../services/answerInput'
import { matchVoiceCommand } from '../services/voiceCommands'
import { stepDown, stepUp } from '../level'
import type { SessionUI } from '../ui/screens'
import type { Level, TurnRecord } from '../types'

export interface MainSessionOutcome {
  endLevel: Level
  turns: TurnRecord[]
}

const ROLLING_WINDOW = 4
const LEVEL_UP_THRESHOLD = 0.3
const LEVEL_DOWN_THRESHOLD = 1.5
const MAX_CONSECUTIVE_NO_RESPONSE = 2

// TTS 음성이 안 나오는 기기/상황(무음모드 등)에서도 진행 상황을 확인할 수 있도록
// 한국어 안내는 항상 화면 상태줄에도 같이 띄운다.
async function announceKorean(ui: SessionUI, text: string): Promise<void> {
  ui.setStatus(text)
  await speakKorean(text)
  ui.setStatus('학습 세션')
}

export async function runMainSession(initialLevel: Level, ui: SessionUI): Promise<MainSessionOutcome> {
  resetRateOverride()
  let level = initialLevel
  const turns: TurnRecord[] = []
  const history: ConversationTurn[] = []
  const errorWindow: number[] = []
  let noResponseStreak = 0

  ui.setStatus('학습 세션')
  ui.clearFeedback()
  ui.setHint(null)
  const opening = await gradeAndContinue(level, [], '(세션 시작, 첫 질문을 만들어줘)')
  let currentQuestion = opening.nextQuestion
  ui.setQuestion(currentQuestion)
  await speak(currentQuestion, level)

  while (true) {
    const { transcript, noResponse } = await getAnswer(ui)
    ui.setAnswer(transcript)

    if (noResponse) {
      noResponseStreak += 1
      turns.push({
        question: currentQuestion,
        answer: '',
        correctedSentence: '',
        errorCount: 0,
        level,
        noResponse: true,
        timestamp: Date.now(),
      })
      if (noResponseStreak < MAX_CONSECUTIVE_NO_RESPONSE) {
        await speak(currentQuestion, level)
        continue
      }
      // 두 번 연속 무응답 — 같은 질문을 계속 반복하지 않고 새 질문으로 넘어간다.
      const result = await gradeAndContinue(level, history, '(no response)')
      currentQuestion = result.nextQuestion
      noResponseStreak = 0
      ui.setHint(null)
      ui.setQuestion(currentQuestion)
      await speak(currentQuestion, level)
      continue
    }
    noResponseStreak = 0

    const command = matchVoiceCommand(transcript)
    if (command === 'stop') {
      return { endLevel: level, turns }
    }
    if (command === 'repeat') {
      await speak(currentQuestion, level)
      continue
    }
    if (command === 'slower') {
      const newRate = slowDown(level)
      ui.setStatus(`속도 조정 (${newRate.toFixed(2)}x)`)
      await speak(currentQuestion, level)
      continue
    }
    if (command === 'easier') {
      level = stepDown(level)
      await announceKorean(ui, '레벨을 조금 낮췄어요.')
      await speak(currentQuestion, level)
      continue
    }
    if (command === 'dontknow') {
      // 같은 질문을 한국어로 쉽게 설명해주고, 질문은 바꾸지 않은 채 다시 들려준다.
      ui.setStatus('설명하는 중...')
      const explanation = await explainQuestion(level, currentQuestion)
      ui.setHint(`${explanation.explanationKo} (예: "${explanation.exampleAnswerEn}")`)
      ui.setStatus('학습 세션')
      await speakKorean(explanation.explanationKo)
      await speak(currentQuestion, level)
      continue
    }

    ui.setHint(null)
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
    ui.setFeedback(result.correctedSentence, result.errorCount, result.teacherReply)

    errorWindow.push(result.errorCount)
    if (errorWindow.length > ROLLING_WINDOW) errorWindow.shift()
    if (errorWindow.length === ROLLING_WINDOW) {
      const avg = errorWindow.reduce((a, b) => a + b, 0) / errorWindow.length
      if (avg <= LEVEL_UP_THRESHOLD && level !== 'B1+') {
        level = stepUp(level)
        await announceKorean(ui, '레벨을 조금 높였어요.')
        errorWindow.length = 0
      } else if (avg >= LEVEL_DOWN_THRESHOLD && level !== 'A1') {
        level = stepDown(level)
        await announceKorean(ui, '레벨을 조금 낮췄어요.')
        errorWindow.length = 0
      }
    }

    currentQuestion = result.nextQuestion
    ui.setQuestion(currentQuestion)
    // 오류가 없으면 똑같은 문장을 그대로 다시 읽어주지 않는다 — 실제 대화처럼
    // 교정이 필요할 때만 고쳐 말하고, 그 외엔 리액션+다음 질문으로 자연스럽게 이어간다.
    const spokenReply =
      result.errorCount > 0 ? `${result.correctedSentence} ${result.teacherReply}` : result.teacherReply
    await speak(`${spokenReply} ${result.nextQuestion}`, level)
  }
}
