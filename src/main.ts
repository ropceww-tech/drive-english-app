import './style.css'
import { runApp } from './state/appMachine'
import { hasApiKey } from './services/claude'

const root = document.getElementById('app')
if (!root) throw new Error('#app root not found')

if (!hasApiKey()) {
  root.innerHTML = `
    <div class="screen screen-error">
      <h2>설정이 필요해요</h2>
      <p>drive-english/.env 파일에 VITE_ANTHROPIC_API_KEY를 채워주세요.</p>
    </div>
  `
} else {
  runApp(root)
}
