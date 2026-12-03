export type Level = 'A1' | 'A2' | 'B1' | 'B1+'

export type VocabTier = 'A1' | 'A2~B1' | 'B1+'

export interface TurnRecord {
  question: string
  answer: string
  correctedSentence: string
  errorCount: number
  level: Level
  noResponse: boolean
  timestamp: number
}

export type SessionType = 'placement' | 'main'

export interface SessionLog {
  id?: number
  type: SessionType
  startedAt: number
  endedAt: number
  startLevel: Level | null
  endLevel: Level | null
  turns: TurnRecord[]
}

export type VoiceCommand = 'repeat' | 'easier' | 'slower' | 'stop' | 'dontknow'
