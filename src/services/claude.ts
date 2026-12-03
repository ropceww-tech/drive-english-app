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
  teacherReply: string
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
    '실제 사람과 대화하듯 자연스럽게 진행한다 — 기계적인 퀴즈처럼 느껴지면 안 된다.',
    `다음 질문(next_question)은 반드시 이 제약을 지켜라: ${VOCAB_TIER_INSTRUCTIONS[tier]}`,
    '질문은 짧고 자연스러운 대화체 1문장으로만 낸다.',
    '직전 사용자 답변이 주어지면:',
    '1) 문법을 교정한 완전한 문장(corrected_sentence)과 오류 개수(error_count)를 반환한다. 오류가 없으면 error_count는 0이고 corrected_sentence는 원문과 같아도 된다.',
    '2) 사용자가 답한 내용 자체에 자연스럽게 반응하는 1문장(teacher_reply)을 쓴다 — 공감, 맞장구, 짧은 코멘트 등. 문법 지적이 아니라 대화 상대로서의 리액션이다. 질문은 포함하지 않는다.',
    'grade_and_continue 도구를 반드시 호출해서 응답한다. 다른 텍스트는 출력하지 않는다.',
  ].join('\n')
}

const TOOL_SCHEMA = {
  name: 'grade_and_continue',
  description: '사용자의 직전 답변을 채점하고, 자연스럽게 반응하고, 다음 질문을 생성한다.',
  input_schema: {
    type: 'object',
    properties: {
      corrected_sentence: { type: 'string', description: '문법을 교정한 완전한 영어 문장' },
      error_count: { type: 'integer', description: '문법 오류 개수 (0 이상)' },
      teacher_reply: {
        type: 'string',
        description: '사용자 답변 내용에 자연스럽게 반응하는 영어 1문장 (공감/맞장구/코멘트, 질문 아님)',
      },
      next_question: { type: 'string', description: '다음으로 물어볼 영어 질문 1문장' },
    },
    required: ['corrected_sentence', 'error_count', 'teacher_reply', 'next_question'],
  },
} as const

interface AnthropicToolUseBlock {
  type: 'tool_use'
  input: {
    corrected_sentence: string
    error_count: number
    teacher_reply: string
    next_question: string
  }
}

interface AnthropicResponse {
  content: Array<AnthropicToolUseBlock | { type: string }>
}

export function hasApiKey(): boolean {
  return !!API_KEY
}

export interface ExplainResult {
  explanationKo: string
  exampleAnswerEn: string
}

const EXPLAIN_TOOL_SCHEMA = {
  name: 'explain_question',
  description: '사용자가 영어 질문을 이해하지 못했을 때, 한국어로 쉽게 설명하고 답변 예시를 준다.',
  input_schema: {
    type: 'object',
    properties: {
      explanation_ko: { type: 'string', description: '질문을 한국어로 쉽고 친절하게 설명 (2~3문장 이내)' },
      example_answer_en: { type: 'string', description: '답할 때 쓸 수 있는 아주 간단한 영어 답변 예시 1문장' },
    },
    required: ['explanation_ko', 'example_answer_en'],
  },
} as const

interface ExplainToolUseBlock {
  type: 'tool_use'
  input: { explanation_ko: string; example_answer_en: string }
}

interface ExplainResponse {
  content: Array<ExplainToolUseBlock | { type: string }>
}

// "모르겠어요" 명령에 대한 응답: 질문을 한국어로 쉽게 설명하고 답변 예시를 준다.
export async function explainQuestion(targetLevel: Level, question: string): Promise<ExplainResult> {
  if (!API_KEY) throw new Error('VITE_ANTHROPIC_API_KEY가 설정되지 않았습니다')

  const tier = VOCAB_TIER_BY_LEVEL[targetLevel]
  const system = [
    '너는 운전 중인 한국인 사용자와 영어회화를 연습시키는 친절한 튜터다.',
    '사용자가 방금 "모르겠어요"라고 답했다. 아래 영어 질문의 의미를 한국어로 쉽게 설명해줘.',
    `사용자의 영어 수준: ${VOCAB_TIER_INSTRUCTIONS[tier]}`,
    '그 질문에 답할 때 쓸 수 있는 아주 간단한 영어 예시 문장도 하나 함께 준다.',
    'explain_question 도구를 반드시 호출해서 응답한다. 다른 텍스트는 출력하지 않는다.',
  ].join('\n')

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
      max_tokens: 300,
      system,
      messages: [{ role: 'user', content: `영어 질문: "${question}"` }],
      tools: [EXPLAIN_TOOL_SCHEMA],
      tool_choice: { type: 'tool', name: 'explain_question' },
    }),
  })

  if (!res.ok) {
    const body = await res.text()
    throw new Error(`Claude API 오류 ${res.status}: ${body}`)
  }

  const data = (await res.json()) as ExplainResponse
  const toolUse = data.content.find((b): b is ExplainToolUseBlock => b.type === 'tool_use')
  if (!toolUse) throw new Error('Claude 응답에 tool_use 블록이 없습니다')

  return {
    explanationKo: toolUse.input.explanation_ko,
    exampleAnswerEn: toolUse.input.example_answer_en,
  }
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
    teacherReply: toolUse.input.teacher_reply,
    nextQuestion: toolUse.input.next_question,
  }
}
