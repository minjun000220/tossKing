# G2 번역 앱용 자체 AI

Even G2 안경 번역 앱의 두뇌입니다. GPT 같은 외부 AI API 를 부르지 않고 **내 컴퓨터에서** 돕니다. API 요금이 없고, 대화와 학습 내용이 컴퓨터 밖으로 나가지 않습니다.

| 기능 | 방법 |
|---|---|
| 음성 인식 (중·스·영·일·프·독·러·한, 언어 자동 감지) | 공개 모델 Parakeet v3(유럽어) + SenseVoice(한국어·중국어·일본어), 메모리가 넉넉하면 Whisper 도 함께|
| 목소리만 골라 듣기, 작은 소리 키우기, 말이 끝나면 저절로 글자로 (`engine/live.js`) | 공개 모델 Silero VAD + 직접 제작 |
| 한국어 번역, 추천 답변 4개, 내 말을 영어로 | 공개 모델 Gemma 4 E4B |
| 내 말 학습 (`engine/memory.js`, `engine/style.js`) | 직접 제작. 어떤 상황에서 무슨 말을 했는지, 존댓말/반말·길이·자주 쓰는 첫마디와 끝맺음·되묻는 습관을 추천에 반영 |
| 소리 나는 대로 한글 발음 (`engine/pronounce.js`) | 직접 제작. 발음 사전 + 연음 규칙 (`What are you doing?` → `와러유 두잉?`) |

모델 자체를 새로 훈련하는 것은 아닙니다. "학습"은 내 답을 기억해 두었다가 비슷한 상황에서 꺼내 쓰는 방식이라, 한 번 말한 것도 바로 반영되고 언제든 지울 수 있습니다.

## 실행

Node.js 22.13 이상, 여유 메모리 8GB 이상, 디스크 7GB.

```bash
npm install
npm run models     # 처음 한 번만, 약 5.7GB
npm start          # http://127.0.0.1:8787
```

휴대폰·안경에서 접속하려면 접속 암호를 정해서 실행합니다.

```bash
AI_TOKEN=길고-어려운-암호 npm start
```

| 환경 변수 | 설명 |
|---|---|
| `AI_TOKEN` | 접속 암호. 있어야 다른 기기에서 접속할 수 있음 |
| `AI_SIZE` | `small` 이면 가벼운 모델 (빠르지만 번역 정확도가 낮음). `npm run models` 때도 같이 지정 |
| `AI_GPU` | `off` 면 그래픽카드를 쓰지 않음. 기본은 자동 |
| `AI_THREADS`, `PORT`, `HOST`, `AI_MODELS`, `AI_MEMORY` | CPU 스레드 수, 포트, 주소, 모델 폴더, 기억 파일 |

## 내 말투 미리 가르치기

쓰면서 저절로 배우지만, 카카오톡 대화를 넣으면 처음부터 내 말투로 추천합니다. 카카오톡 대화방 → 설정 → 대화 내용 내보내기(텍스트)로 받은 파일을 씁니다. 내 말은 말투로만 쓰고, 옛 대화 내용을 사실처럼 추천하지 않습니다. 직전 상대방 말도 함께 이 컴퓨터의 기억 파일에 저장됩니다.

```bash
node scripts/learn-kakao.js 대화.txt "카톡에 보이는 내 이름"
```

(서버가 꺼져 있을 때 실행하세요.)

## 실시간 통로 (안경 앱이 쓰는 방식)

`ws://주소/live` 에 마이크 소리를 계속 흘려보내면 결과가 저절로 옵니다. 자세한 형식은 `live-server.js` 맨 위에 있습니다.

1. `{ type: "auth", token, lang }` → `ready`
2. 16kHz 16비트 PCM 을 계속 보냄 → 말하는 도중에는 `hearing`(지금까지의 번역, 계속 갱신) → 말이 끝나면 `heard`(원문 + 한국어) → `reply` 가 하나씩 → `replies`(4개)
3. `{ type: "choose", ko }` 또는 `{ type: "say_start" }` 후 한국어로 말하기 → `answer`(`ko`, `en`, `pron`)

## API

`/hear`, `/suggest` 는 `stream=1` 을 붙이면 준비되는 대로 한 줄씩(NDJSON) 보냅니다.

`Authorization: Bearer <AI_TOKEN>`. 음성은 16kHz 16비트 모노 PCM(안경 마이크 형식) 또는 WAV 를 본문에 그대로, 글자는 JSON `{ "text": "..." }`.

| 주소 | 하는 일 |
|---|---|
| `POST /hear?lang=` | 상대방 말 → `{ text, lang, langName, ko, mine }`. `lang` 을 비우면 자동 감지. 한국어가 들리면 `mine: true` 로 배우기만 함 |
| `POST /suggest` | 추천 답변 4개 `{ replies: [{ ko, learned }] }`. `learned` 는 예전에 내가 한 답. 그 사이 새 말이 들려 다시 부르면 이전 요청은 409 |
| `POST /choose` `{ ko }` | 고른 답 → `{ ko, en, pron }` |
| `POST /say` | 내가 말한 한국어 → `{ ko, en, pron }` |
| `POST /learn` `{ texts }` 또는 `{ kakao, name }` | 말투 미리 가르치기 |
| `POST /reset` | 새 대화 시작 (10분 동안 말이 없으면 자동) |
| `GET /memory`, `DELETE /memory?id=` / `?all=1` | 배운 내용 보기, 지우기 |

## 시험

```bash
npm test                              # 모델 없이 도는 시험
npm run eval                          # 7개 언어 번역
npm run eval -- talk                  # 듣기 → 추천 → 고르기 → 배우기
npm run eval -- suggest                # 여러 상황의 추천 답변
npm run eval -- persona                # 말투가 다른 세 사람에게 각자 말투로 추천하는지
npm run eval -- speech 음성폴더        # 파일 이름이 언어 코드로 시작하는 WAV (en1.wav, ja.wav)
node scripts/live-test.js ws://127.0.0.1:8787/live 상대방.wav 내한국어.wav   # 켜진 서버에 실시간으로
```
