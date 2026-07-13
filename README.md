# 운전 중 영어회화 (drive-english)

정차 중 손 안 대고 쓰는 영어회화 연습 PWA. Vite + TypeScript, 서버 없이 클라이언트에서 Claude API를 직접 호출한다.

## 로컬 실행

```
npm install
cp .env.example .env   # VITE_ANTHROPIC_API_KEY 채우기
npm run dev
```

`localhost`는 보안 컨텍스트로 취급돼 마이크·화면잠금방지·서비스워커가 그대로 동작한다. 데스크톱 Chrome에서 먼저 확인할 것.

## 빌드 / 배포

```
npm run build      # dist/ 생성, PWA 매니페스트+서비스워커 포함
npm run preview    # 빌드 결과 로컬 확인
```

Netlify: 이 폴더(`drive-english`)를 base directory로 새 사이트 연결 → `netlify.toml`이 build/publish를 지정한다. 폰에서 실사용하려면 HTTPS 필요(로컬은 예외).

## 알려진 v1 한계

- **API 키가 클라이언트 번들에 노출됨** — 브라우저 직접 호출 구조라 빌드된 JS를 열어보면 키가 보인다. URL을 비공개로 유지하고, 이후 백엔드 프록시로 옮기면서 키를 로테이션할 것.
- **음성 명령(다시/더 쉽게/더 천천히/종료) 인식률** — STT는 답변 인식 정확도를 위해 `lang='en-US'`로 고정돼 있어 한국어 명령 인식이 완벽하지 않을 수 있다. 한/영 동시 매칭 사전으로 최대한 커버(`src/services/voiceCommands.ts`).
- **iOS Safari** — SpeechRecognition/Wake Lock 지원이 제한적. 1차는 Chrome(안드로이드/데스크톱) 기준.
- **STT/TTS 품질** — 브라우저 내장 Web Speech API 그대로 사용. Whisper·유료 TTS 교체는 다음 단계.
