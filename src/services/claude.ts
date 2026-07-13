import type { Level, VocabTier } from '../types'

const API_URL = 'https://api.anthropic.com/v1/messages'
const API_KEY = import.meta.env.VITE_ANTHROPIC_API_KEY as string | undefined
const MODEL = (import.meta.env.VITE_ANTHROPIC_MODEL as string | undefined) ?? 'claude-sonnet-5'

const VOCAB_TIER_BY_LEVEL: Record<Level, VocabTier> = {
  A1: 'A1',
  A2: 'A2~B1',
  B1: 'A2~B1',
  'B1+': 'B1+',
}

const VOCAB_TIER_INSTRUCTIONS: Record<VocabTier, string> = {
  A1: '상위 1000개 최빈출 영단어만 사용하고, 짧은 단문(5~8단어) 위주로 말한다. 복문/종속절 금지.',
  'A2~B1': '상위 3000개 영단어까지 사용 가능하고, 복문을 일부 섞어도 된다.',
  'B1+': '어휘·문장구조 제한 없음. 자연스러운 일상 영어로 말한다.',
}

export interface GradeAndContinueResult {
  correctedSentence: string
  errorCount: number
  nextQuestion: string
}

export interface ConversationTurn {
  question: string
  answer: string
}

function buildSystemPrompt(targetLevel: Level): string {
  const tier = VOCAB_TIER_BY_LEVEL[targetLevel]
  return [
    '너는 운전 중인 한국인 사용자와 영어회화를 연습시키는 튜터다.',
    `다음 질문(next_question)은 반드시 이 제약을 지켜라: ${VOCAB_TIER_INSTRUCTIONS[tier]}`,
    '질문은 짧고 자연스러운 대화체 1문장으로만 낸다.',
    '직전 사용자 답변이 주어지면 문법을 교정한 완전한 문장(corrected_sentence)과 오류 개수(error_count)를 함께 반환한다.',
    '오류가 없으면 error_count는 0이고 corrected_sentence는 원문과 같아도 된다.',
    'grade_and_continue 도구를 반드시 호출해서 응답한다. 다른 텍스트는 출력하지 않는다.',
  ].join('\n')
}

const TOOL_SCHEMA = {
  name: 'grade_and_continue',
  description: '사용자의 직전 답변을 채점하고 다음 질문을 생성한다.',
  input_schema: {
    type: 'object',
    properties: {
      corrected_sentence: { type: 'string', description: '문법을 교정한 완전한 영어 문장' },
      error_count: { type: 'integer', description: '문법 오류 개수 (0 이상)' },
      next_question: { type: 'string', description: '다음으로 물어볼 영어 질문 1문장' },
    },
    required: ['corrected_sentence', 'error_count', 'next_question'],
  },
} as const

interface AnthropicToolUseBlock {
  type: 'tool_use'
  input: {
    corrected_sentence: string
    error_count: number
    next_question: string
  }
}

interface AnthropicResponse {
  content: Array<AnthropicToolUseBlock | { type: string }>
}

export function hasApiKey(): boolean {
  return !!API_KEY
}

export async function gradeAndContinue(
  targetLevel: Level,
  history: ConversationTurn[],
  lastAnswer: string,
): Promise<GradeAndContinueResult> {
  if (!API_KEY) throw new Error('VITE_ANTHROPIC_API_KEY가 설정되지 않았습니다')

  const recentContext = history
    .slice(-4)
    .map((t) => `Q: ${t.question}\nA: ${t.answer}`)
    .join('\n\n')
  const userPrompt = [
    recentContext ? `이전 대화:\n${recentContext}` : '(첫 대화)',
    `이번 사용자 답변: "${lastAnswer}"`,
    '이 답변을 채점하고 다음 질문을 생성해줘.',
  ].join('\n\n')

  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': API_KEY,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 512,
      system: buildSystemPrompt(targetLevel),
      messages: [{ role: 'user', content: userPrompt }],
      tools: [TOOL_SCHEMA],
      tool_choice: { type: 'tool', name: 'grade_and_continue' },
    }),
  })

  if (!res.ok) {
    const body = await res.text()
    throw new Error(`Claude API 오류 ${res.status}: ${body}`)
  }

  const data = (await res.json()) as AnthropicResponse
  const toolUse = data.content.find((b): b is AnthropicToolUseBlock => b.type === 'tool_use')
  if (!toolUse) throw new Error('Claude 응답에 tool_use 블록이 없습니다')

  return {
    correctedSentence: toolUse.input.corrected_sentence,
    errorCount: toolUse.input.error_count,
    nextQuestion: toolUse.input.next_question,
  }
}
