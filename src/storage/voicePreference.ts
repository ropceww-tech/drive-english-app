const EN_KEY = 'drive-english:voice-en'
const KO_KEY = 'drive-english:voice-ko'

// 기기마다 설치된 음성이 달라 자동 선택만으로는 한계가 있다. 사용자가 직접 들어보고
// 고른 음성 이름을 저장해뒀다가 다음부터 최우선으로 쓴다.
export function getSavedVoice(lang: 'en' | 'ko'): string | null {
  try {
    return localStorage.getItem(lang === 'en' ? EN_KEY : KO_KEY)
  } catch {
    return null
  }
}

export function saveVoice(lang: 'en' | 'ko', voiceName: string): void {
  try {
    localStorage.setItem(lang === 'en' ? EN_KEY : KO_KEY, voiceName)
  } catch {
    // ignore
  }
}
