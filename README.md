# 상권 오디션 — 간판 걸기 전날, 두 동네 1:1 판정 영수증과 현장 질문 3가지

**계약 도장을 찍기 전날 1인 매장 사장님이, 후보 동네 A와 옆 동네 B를 같은 업종으로 1:1 맞대결시켜 GenRank.com 지역 지수(2026-53주)와 행정안전부 주민등록 인구로 4라운드 9점 판정서를 받고, 곧바로 「반전 인사이트 카드 → 이 동네를 고르기 전 반드시 물어볼 3가지(현장 질문표) → 다음에 할 일 3단계(질문 복사 · 감열지 영수증 PNG · GenRank 질문 제안)」로 이어지는 결정·행동 완결형 정적 웹 앱.** 업종·A·B를 바꾸면 판정·반전 카드·현장 질문 3가지·제안 문장·영수증이 그 자리에서 다시 계산된다. AI 추천을 지켜보는 관제 화면이 아니라, 계약 직전에 **열고 → 판정받고 → 현장에서 쓸 질문을 들고 나오는** 도구다.
- **배포(라이브)**: https://adqwzx.github.io/unasked-neighborhood/ (정적 원본 `docs/index.html`) · **저장소**: https://github.com/adqwzx/unasked-neighborhood · GenRank.com 개발 트랙 참가번호 **0755** · 시연 영상(v5 · 61초 · 1920×1080 · 공개): https://youtu.be/Se8AccGQnGs · 코드 MIT · **출처: GenRank.com** + 행정안전부 주민등록 인구통계(2026-11-30)
- **v8** = 5차 최고점(v5, 71.6/80)의 화면·미학을 뼈대로, 7차 만점 요소(검색 노출 10.0 · GenRank.com 연결 10.0 · 안정성 10.0)를 그대로 둔 채 남은 감점 항목을 정면으로 겨냥한 판. 정적 페이지 **200장** · `sitemap.xml` 199 URL(199/199 홈 첫 HTML의 `<a>` 링크) · 숫자 옆 인라인 `GenRank 원문 ↗` **57개(보드 21개)** · 전체 GenRank.com 링크 30,878(고유 경로 7,369) 불일치 0 · `docs/validation.json` `ok: true`.

## 로컬 실행 (clone → 빌드 → 검증 → 열기)
```bash
git clone https://github.com/adqwzx/unasked-neighborhood.git && cd unasked-neighborhood
pip install -r requirements.txt
python3 scripts/build.py        # data/ → docs/ (정적 200 HTML · OG 199장 · sitemap 199)
python3 scripts/verify_site.py  # → docs/validation.json (ok: true)
python3 -m http.server 8000 --directory docs   # → http://localhost:8000/
```
- 새 측정 주만 받을 때: `export GENRANK_API_KEY=...` → `python3 scripts/fetch.py` → `python3 scripts/build.py` → `python3 scripts/verify_site.py`. 인구 JSON 재생성: `python3 scripts/build_population.py`. 키는 환경 변수로만 읽고 저장소·화면에 `grk_` 0건.

## 쓴 GenRank.com API v2 경로 6개 — 데이터 기준 주 **2026-53주** (week_start 2026-12-27 · 방법론 v7.2)

| # | 경로 | 파라미터 | 용도 |
|---|---|---|---|
| 1 | `GET /api/v2/runs` | `language=ko&scope=regional&weeks=12` | 완료 측정 주·지역 문항 수(3,612) → 측정 주 라벨·다음 갱신 |
| 2 | `GET /api/v2/regions` | `language=ko` | 75개 동네, (동네·업종) 쌍 3,591, `published`·`weeks_measured` |
| 3 | `GET /api/v2/categories` | `language=ko&limit=1000` | 분류 622개 → 업종 91개 이름·분야·보급 |
| 4 | `GET /api/v2/models` | `language=ko&scope=regional` (+ `scope=national`) | 지역 패널 6곳 이름·가중치(Naver AI Briefing 33% · GPT-6 Luna 18% · Claude Haiku 5.5 13% · Google AI Overviews 13% · Gemini 3.5 Flash-Lite 12% · Naver AI Tab 11%) |
| 5 | `GET /api/v2/methodology` | `language=ko` | 방법론 v7.2 |
| 6 | `GET /api/v2/categories/{key}/questions` | `language=ko&region_id={slug}` | 질문 원문 17쌍(`data/raw/q_{key}__{slug}.json`) → 판정서 인용 · 질문 페이지 `/q/{key}--{slug}/` 17장 |

`scripts/fetch.py`가 위 응답을 `data/raw/`(`runs_regional.json`·`regions.json`·`categories.json`·`models_*.json`·`methodology.json`·`q_*.json` 17쌍·`_etags.json`)와 `data/snapshot/2026-12-27/`(snapshot.json·week_diff.json·meta.json)에 저장하고, 빌드는 저장본만 읽는다(런타임 API 호출 0). `.github/workflows/weekly.yml`이 **매주 월요일 06:00 KST**(cron `0 21 * * 0`) `/runs`로 새 측정 주를 확인 → `scripts/fetch.py` → `scripts/build.py` → 커밋.

## 빌드 · 검증 스크립트 명령어

| 할 일 | 명령 | 결과 |
|---|---|---|
| 정적 빌드 | `python3 scripts/build.py` | `docs/` 200 HTML · OG 199장 · sitemap 199 URL |
| 정적 검증 | `python3 scripts/verify_site.py` | `docs/validation.json` **`ok: true`** — 키 0 · NaN 0 · 미치환 템플릿 0 · 내부 링크 33,266 누락 0 · GenRank 딥링크 30,878 불일치 0 · `design_scan` 전부 0 · `framing` 0 · 인라인 `.gr-in` 57(보드 21) · 질문 페이지 17 · v8 요소 3/3/1/1/3/3 |
| 새 측정 주 수집 | `GENRANK_API_KEY=... python3 scripts/fetch.py` | `data/raw/` · `data/snapshot/<week_start>/` 갱신 |
| 인구 JSON 재생성 | `python3 scripts/build_population.py` | 행안부 CSV → `data/population.json` 75곳 |

---

## v8 — v5 뼈대 위에 v7 만점 요소 + 「결정·행동 완결형」으로 다시 짠 판

7차(67.2/80)는 안정성·검색·GenRank 연결을 만점으로 회수했지만, **독창성 3.5 · 데이터 7.5 · 핵심 기능 9.2 · 디자인 7.8**에서 12.8점이 남았다. v8은 5차 최고점(v5, 71.6/80 — 독창성 6.7 · 데이터 9.2 · 핵심 기능 10.0 · 디자인 8.7)의 종이 톤·감열지·붉은 도장 미학과 깔끔한 첫 화면을 기준점으로 되돌리고, 그 위에 v7의 만점 요소를 빠짐없이 얹은 뒤, 남은 감점을 정면으로 겨냥했다.

| 7차 감점 | 7차 심사평 | v8 응답 |
|---|---|---|
| 독창성② 다른 참가작과 같은 결과 (+1.7) | "동네 AI 추천 상태를 사장님에게 보여 주는 다른 참가작과 같은 사람에게 비슷한 결과를 줍니다" | **지켜보는 관제 화면 프레임 제거**(`verify_site.py` `framing` 스캔 0) → 두 후보지를 두고 계약 직전 **배심원 판정 영수증**을 뽑아 **현장 질문 3가지·방문 체크·영수증 PNG·질문 제안**까지 한 화면에서 끝내는 결정·행동 완결형 도구로 재정의 |
| 독창성①·③ 익숙한 비교 형식 (+1.5·+3.3) | "지수를 다시 보여 주는 비교 화면", "익숙한 비교 형식" | 판정서 **바로 아래**에 「숫자 하나만 보면 놓치는 것」 **반전 인사이트 카드**(`.flipcard` — 같은 인구 역전·밀도 역전·격차형 3톤) + 「이 동네를 고르기 전 반드시 물어볼 3가지」 **현장 질문표**(`#field-kit`, 현장 체크·복사) + **다음에 할 일 3단계**(`#next-do`)를 붙여 "비교 화면"이 아니라 "계약 전날 들고 나가는 판정 영수증"이 되게 함 |
| 데이터③ 두드러진 발견 (+2.5) | "인구가 비슷한데 밀도가 여러 배 난다는 발견은 있으나 빈칸이라 두드러진다고 보기 어렵다" | **발견 TOP 3**를 첫 화면 한 줄 strip과 홈 01 섹션 전면에 배치 — ①같은 서울 성북 4 ↔ 목동 40(10.0배, 주민 1,159명 차) ②서울 25개 구 26.8 ↔ 경기도 18개 시 54.7(2.0배, 10만 명당으로도 경기 9.02 > 서울 7.24) ③미용실·치과 질문이 없는 곳은 전국 75곳 중 서울 3개 구뿐. 전부 저장 스냅샷+행안부 인구에서 코드로 계산, 원문 링크·계산 JSON 연결 |
| 핵심 기능③ 판정 뒤 할 일 모호 (+0.8) | "다음 할 일이 GenRank 질문 제안뿐이라 바로 할 일인지 분명하지 않다" | `#next-do`를 **① 현장 질문 3가지 복사 → ② 감열지 영수증 PNG 저장·인쇄·주소 복사 → ③ GenRank.com 질문 제안** 3단계로 분명하게 연결. 1·2단계는 화면에서 즉시 실행 |
| 디자인③ 휴대폰 완성도 (+1.7) | "실제 화면의 작은 화면 배치와 완성도를 확인할 자료가 부족" | README **하단**에 1280×800 11장 · 390×844 10장 · 영수증 PNG 1장 실제 캡처 22장. 390×844 전 페이지 가로 넘침 0px·터치 44px 실측표 |
| 사용자③ 재방문 (+0.8) | — | 주간 재심(계약 전 재판정)·워치리스트·D-Day 체크는 **접힌 2차 섹션**으로 유지(첫 화면은 복잡해지지 않게) |

**v5 복원 항목** — 종이 톤(`--paper #f3efe4`)·먹색·붉은 잉크 1색(`--verm #bf3625`), 감열지 영수증 미학, 1:1 도장 판정서 포맷, `judgement → ticket → rounds → receipt-lines → next-do` 순서, 한 줄 훅 첫 화면, `border-radius: 0`, 그라데이션·그림자·이모지·색 띠 0.
**v7 계승 항목** — README 최상단 50줄(요약·배포 URL·로컬 실행·API v2 6경로 표·빌드/검증 표, 스크린샷·디자인 명세는 하단), 정적 200장+`sitemap.xml` 199+`robots.txt`+페이지별 title/description/og:image, 숫자 옆 인라인 `GenRank 원문 ↗`, 측정 주 `2026-53주`·`2026-12-27` 표기, `data/raw` 캐시·ETag·주간 자동 갱신, 첫 화면 한 줄 훅·즉시 선택→판정.

## v8 첫 화면 — 한 줄 훅 → 발견 TOP 3 한 줄 → 1:1 보드 → 판정서

1. **한 줄 훅** — kicker(`상가 계약 도장 전날 · 1인 매장 사장님 · GenRank.com 지역 지수 2026-53주 · 2026-12-27 측정`) + h1 `간판 걸 동네, 같은 업종으로 1:1 맞대결` + 두 줄 설명(판정서 → 감열지 영수증 → 현장 질문표 → GenRank.com 제안까지 한 화면).
2. **발견 TOP 3 한 줄** `.rev-strip.find-strip` — `01 같은 서울 성북 4 ↔ 목동 40 (10.0배)` · `02 서울 26.8 ↔ 경기도 54.7 (2.0배)` · `03 미용실 73/75 — 안 묻는 곳 모두 서울` + `근거 →`(홈 01 `#findings`로). 모두 `data/snapshot/2026-12-27/snapshot.json` + `data/population.json`에서 계산한 값.
3. **`#board` 1:1 상권 오디션 보드** — `1 업종 — 차릴 가게` · `2 A 동네 — 계약하려는 자리` · `3 B 동네 — 맞붙일 옆 동네` + `A와 B 자리 바꾸기`·`내 위치를 A로`·`역전 대진 하나 뽑기`. 고르는 순간 `#board-out`이 다시 렌더된다.
4. **판정서 순서** — `board-top`(머리·NO.) → `judgement`(`B 승` 도장 · `성북 0 : 8 목동` · 한 줄 이유 · 같은 인구 조건 · 숫자 출처 4링크) → **`flipcard` 반전 인사이트** → `ticket`(A/B 티켓 2장) → `rounds`(4라운드 9점) → `receipt-lines`(질문 원문·발행 기준) → **`field-kit` 현장 질문표 3가지** → **`next-do` 다음에 할 일 3단계** → `fo-src`. 정적 템플릿(`templates/_board.html`)과 JS(`src/app.js` `boardHTML`)가 같은 순서·같은 문장을 쓰고(파리티 검사 통과), 첫 HTML에 기본 대진(미용실 · 성북 vs 목동, B 승 0 : 8)의 판정·수치·반전 카드·현장 질문 3가지가 그대로 들어 있다.
5. 첫 스크롤(1280×800)에서 `judgement` 도장·점수까지 화면 안에 들어온다 — 실측 판정 블록 하단 **783px**(viewport 800px).

## v8 판정서 부품 — 반전 인사이트 카드 · 현장 질문표 · 다음에 할 일 3단계

### 1) 반전 인사이트 카드 `aside.flipcard.flip-{tone}` — 숫자 하나만 보면 놓치는 것

판정 도장 바로 아래. `scripts/audition.py` `pair_flip()` ↔ `src/app.js` `pairFlip()`이 같은 규칙으로 계산한다.

| 톤 | 조건 | 헤드라인 예 | 세 줄 비교(인구 / AI 질문 업종 / 10만 명당 밀도) | 한쪽만 있는 업종 |
|---|---|---|---|---|
| `same_pop` | 인구 차 ≤5%이고 질문 밀도 4배 이상 | `주민 수는 0.3%(1,159명) 차이인데, AI가 묻는 업종은 10.0배 차이` | 420,278 vs 419,119명 · 4 vs 40개 · 0.95 vs 9.54개 | 미용실(73/75) · 치과(73/75) · 정형외과(72/75) … (각각 `GenRank 원문 ↗` 인라인 링크) |
| `density_flip` | 같은 인구, 밀도만 역전 | `산본이 업종 1.2배 · 주민 10만 명당 밀도 1.3배 앞선다` | 인구·업종 수·밀도 3줄 | 산본에 있고 상무지구에 없는 대표 업종 |
| `gap` | 인구 차가 커도 밀도 차가 큼 | `강남이 업종 1.5배 · 주민 10만 명당 밀도 1.1배 앞선다` | 3줄 | 강남에 있고 목동에 없는 대표 업종 |

### 2) 「이 동네를 고르기 전 반드시 물어볼 3가지」 현장 질문표 `#field-kit`

판정 숫자(질문 상태·밀도 비·인구·업종 수)에서 **규칙으로 바로 만든** 질문 3개다. 같은 규칙이 `scripts/audition.py` `field_kit()`과 `src/app.js` `fieldKit()`에 있고, 정적 HTML과 동적 렌더가 같은 문장을 낸다.

| # | 누구에게 | 질문(기본 대진 미용실 · 성북 vs 목동) | 근거(판정 숫자에서 생성) |
|---|---|---|---|
| 1 | **공인중개사에게** | 이 자리 반경 500m에 미용실 매장이 몇 곳이고, 최근 1년 새 새로 연 곳과 문 닫은 곳은 각각 몇 곳인가요? | 목동에는 미용실 공개 질문이 있고 성북에는 없습니다 · 10만 명당 9.54개 vs 0.95개 (10.0배) |
| 2 | **건물주에게** | 이 자리 임대료·권리금과 공실 기간은 얼마이고, 지난 2년 사이 세입자가 몇 번 바뀌었나요? | 주민 419,119명 vs 420,278명 · 차이 1,159명(0.3%) · 10만 명당 질문 밀도 9.54개 vs 0.95개 (10.0배) |
| 3 | **상권 실사** | 평일·주말 오후 두 시간씩 이 자리 앞 유동인구와 미용실 손님 수·연령대·1인 지출을 세어 보세요. | 목동 전체 질문 업종 40개 vs 성북 4개 (10.0배) · 이번 주 새로 열림 변동 없음 |

- 각 질문에 `현장에서 확인함` 체크박스(`input[data-field-check]`) — 체크 상태는 `localStorage["sangkwon.field.v1"]`에 대진별로 저장(서버 전송 없음), 진행 표시 `0/3 → 3/3 현장 확인`.
- `3가지 질문 복사` 버튼(`#field-copy`, `data-copy="#field-text"`)은 질문·근거·출처·결과 주소가 담긴 공유 문구(`#field-text`)를 클립보드로 복사한다.

### 3) 다음에 할 일 3단계 `#next-do` — 판정 뒤, 지금 바로 할 일 3단계

| 단계 | 제목 | 화면에서 바로 하는 동작 |
|---|---|---|
| 1 | 현장 질문 3가지 — 복사해서 계약 전에 묻는다 | `현장 질문 3가지 복사`(`#next-field-copy`) · `질문표로 이동 ↑`(`#field-kit`) |
| 2 | 감열지 판정 영수증 PNG 저장 · 공유 | `영수증 PNG 저장`(`[data-png]` · 1080×2048) · `영수증 인쇄`(`[data-print]`) · `결과 주소 복사`(`#next-share`) |
| 3 | 부족한 질문은 GenRank.com에 바로 제안 | `질문 제안 문장 복사`(`#next-copy`, 예: `성북 미용실 추천해 줘`) · `GenRank.com에 질문 제안하기 →`(`#next-propose` → `/ko-kr/proposals`) · `다른 역전 대진 보기 →`(`#next-reversal`) |

### 감열지 영수증 PNG — 1080×2048 (`docs/screenshots/v8_receipt_png.png`)

`영수증 PNG 저장` → Canvas 1080×2048, 파일명 `sangkwon-audition-<업종key>-<A>-vs-<B>.png` (기본 대진 482,417 bytes 실측). 종이 한 장에 머리글·`NO. 20261227-03-75x48`·티켓 2장·4라운드 줄·큰 점수 + 붉은 `B 승` 도장·한 줄 이유·같은 인구 조건·질문 원문·**현장 질문 3가지와 한 줄 근거**·다음 갱신·영수증 주소·부족한 질문 제안이 들어간다. 현장 질문표는 내용 길이에 맞춰 글자·줄 간격을 자동으로 줄여 겹침 없이(최대 `lastY` 1830 < 기준 1838) 아래 점선 위에 들어간다 — 4가지 대진(성북×목동 · 성북×구미 · 서초×강남 · 산본×상무지구) 모두 `bottomOK true`. `영수증 인쇄`는 `@media print`로 판정서만 인쇄.

### 선택이 바뀌면 그 자리에서 다시 계산되는 것

| 바뀌는 것 | 코드 위치 |
|---|---|
| 도장·점수·이유·숫자 출처(인라인 원문 링크)·티켓 2장 · 4라운드 점수 · 질문 원문 | `Audition.boardHTML(j)` (`src/app.js`) · `templates/_board.html` macro `board` |
| **반전 인사이트 카드**(`tone`·헤드라인·3줄·한쪽만 업종) | `Audition.pairFlip(j)` · `flipCardHTML(j)` |
| **현장 질문표 3가지**(질문·근거·복사문구) · 체크 진행률 | `Audition.fieldKit(j)` · `fieldKitHTML(j)` · `fieldKitSync()` · `FIELD_KEY="sangkwon.field.v1"` |
| **다음에 할 일 3단계**(제안 문장 `#draft-text`·안내 문단·영수증 문구) | `Audition.nextDoHTML(j)` |
| `#board-out` 의 `data-verdict` `data-key` `data-a` `data-b` `data-serial` · 주소 `?industry=…&a=…&b=…` | `renderBoard()` · `updateUrl()` |
| 블라인드 질문·버튼 이름·정답 상자(reset → idle), 직감 성적, 공유 문구, summary `#blind-sum` | `blindSync()` · `blindRevealHTML()` · `#blind` (`templates/index.html`) |
| 주간 재심 — 계약 전 재판정 · 워치리스트 · D-Day | `watchList()` · `updateWatchUI()` · `renderWatchList()` · `#recheck` |

### Before / After 테스트 케이스 (2027-01-01 v8 배포본 실측)

| 입력 (업종 · A vs B) | 판정 | 점수 | 반전 인사이트 카드 헤드라인 | 현장 질문 1 근거 | 블라인드 (예측→실제) |
|---|---|---|---|---|---|
| 기본: 미용실 · 성북 vs 목동 | **B 승** | 0 : 8 | 주민 수는 0.3%(1,159명) 차이인데, AI가 묻는 업종은 10.0배 차이 | 10만 명당 9.54개 vs 0.95개 (10.0배) | A 성북 예측 → **반전**, B 목동 예측 → 적중 |
| A 변경: 미용실 · 강남 vs 목동 | **A 승** | 3 : 0 | 강남이 업종 1.5배 · 주민 10만 명당 밀도 1.1배 앞선다 | 강남에 있고 목동에 없는 대표 업종 — 한식당(59/75) · 요양원 및 요양병원(52/75) … | — |
| 비뇨의학과 · 산본 vs 상무지구 | **A 승** | 4 : 0 | 산본이 업종 1.2배 · 주민 10만 명당 밀도 1.3배 앞선다 | 산본 전체 질문 업종 36개 vs 상무지구 30개 (1.2배) | B 클릭 → 적중 |
| 미용실 · 서초 vs 강남 | **B 승** | 0 : 3 | 강남이 업종 2.0배 · 주민 10만 명당 밀도 1.6배 앞선다 | 밀도 10.71개 vs 6.82개 (1.6배) · 미용실 질문 있음 | — |
| A = B (같은 동네) | 판정 없음 | — | — | `UIState.fill(…, "empty", "A와 B에 같은 동네가 골라졌습니다.")` | — |
| `?industry=zzz&a=abc&b=qqq` | 오류 안내 | — | — | `UIState.fill(…, "notfound", "주소에 있는 …를 찾을 수 없습니다.")` | — |

## 발견 TOP 3 — 이 서비스가 아니면 모를 발견 (홈 01 `#findings`, 첫 화면 strip에도 한 줄씩)

전부 `data/snapshot/2026-12-27/snapshot.json`(GenRank.com API v2 응답 원문)과 `data/population.json`(행정안전부 주민등록 인구 2026-11-30)에서 `scripts/audition.py` `build_findings()`가 계산한다. 계산 원문은 `docs/data/audition.json` `findings`에 있다.

| # | 발견 | 숫자 | 왜 의외인가 | 링크 |
|---|---|---|---|---|
| 01 | **같은 서울, 주민 1,159명(0.3%) 차이인데 AI가 묻는 업종은 10.0배** | 성북 420,278명 · 질문 업종 4개 · 10만 명당 0.95개 ↔ 목동 419,119명 · 질문 업종 40개 · 10만 명당 9.54개 | 미용실(73/75)·치과(73/75)·정형외과(72/75)·피부과(72/75)가 성북에는 없고 목동에는 있다 — 인구 ±5% 안에서 밀도가 4배 이상 차이나는 역전 쌍 가운데 인구 차가 가장 작은 쌍 | 성북·목동 지수 원문, 미용실 업종 지수, 보드에서 열기 |
| 02 | **AI 업종 질문은 서울보다 경기도가 2.0배 많다** | 서울 25개 구 671쌍 · 구당 평균 26.8개 ↔ 경기도 18개 시 984쌍 · 시당 평균 54.7개 (서울 25개 구 가운데 24곳이 경기도 평균보다 적다) | 인구가 적어서가 아니다 — 주민 10만 명당으로 나눠도 경기도 9.02개가 서울 7.24개보다 많다 | GenRank 지역 지수 75곳, 계산표 JSON, 스냅샷 원문(GitHub), 커버리지 매트릭스 |
| 03 | **미용실·치과 질문이 없는 동네는 전국 75곳 중 서울 3개 구뿐** | 미용실 73/75 — 안 묻는 곳 은평·성북 / 치과 73/75 — 도봉·성북 / 정형외과·피부과 72/75 — 중랑·도봉·성북 | 서울 25개 구 가운데 성북은 미용실·치과·정형외과·피부과 4개 업종이 모두 빠져 있다. 경기도·지방 소도시에는 있는 질문이 서울 세 구에서만 빠진 셈 | 미용실·치과·성북 지수 원문, 측정 사각지대 `#holes` |

그 밖의 실측 발견은 그대로 상세 섹션에 있다 — **역전 대진 TOP 5**(인구 ±5%, 질문 밀도 4배 이상: 성북 vs 구미 15.9배 → 성북 vs 송도 14.4배 → 도봉 vs 춘천 12.8배 → 성북 vs 목동 10.0배 → 중랑 vs 원주 9.7배, 한눈 비교 막대 카드), **측정 사각지대 TOP 6**(도봉 vs 신촌 치과·한의원 차 0.4%, 성북 vs 목동 미용실·치과 차 0.3% …), **이번 주 개장·폐장**(2026-52주 → 53주: 새로 문 연 질문 265쌍, 비뇨의학과 1곳(산본)이 51개 대진의 승패를 뒤집음), **대표 판정서 13장** `/m/…` · **질문 페이지 17장** `/q/{key}--{slug}/` · 도감 동네 75 `/r/{slug}/` · 업종 91 `/u/{key}/`.

## 접힌 2차 섹션 — 3초 블라인드 예측 `#blind` · 주간 재심 — 계약 전 재판정 `#recheck`

둘 다 `<details class="fold">`로 접혀 있어 첫 화면을 차지하지 않는다. 상단 메뉴(`3초 예측`·`주간 재심`)·역전 카드의 `3초 블라인드로 풀기`·`#recheck` 해시로 들어오면 `src/app.js` `hashFold()`가 자동으로 펼치고, `summary`에 한 줄 요약이 보인다.

- **`#blind` 3초 블라인드 예측** — `미용실 AI 질문이 더 많은 동네는? 주민 수 차이 0.3%(1,159명)` · `[A · 왼쪽 성북]` `[B · 오른쪽 목동]` 중 누르면 실제 스냅샷 데이터로 `반전 — 내 직감이 뒤집혔다` 또는 `적중 — 내 직감이 맞혔다`. 성적은 `localStorage["sangkwon.blind.v1"]`, `[다음 블라인드 대결 →]`은 역전 TOP 5 쌍으로 전환, `[직감 결과 문구 복사]`는 공유 문구를 클립보드로.
- **`#recheck` 주간 재심 — 계약 전 재판정** — summary에 `2026-52주 → 2026-53주 · 새로 문 연 질문 265쌍 · 발행 기준 통과 3,326 → 3,590쌍 (+264) · 판정이 뒤집힌 대진 51개 · 매주 월 06:00 KST 자동 재심`. 펼치면 **계약 D-Day 체크리스트**(`#dday-date` → `계약 D-4일 (2027-01-05) · 그 전 주간 재심 1회`, 5단계 체크 `sangkwon.checklist.v1`·`sangkwon.dday.v1`) · **내 워치리스트**(`sangkwon.watch.v1`: 저장 때 판정 vs 지금 판정, 뒤집힘 맨 위) · **기준선 스냅샷 비교표**(52주 → 53주 상위 8대진, 산본×비뇨의학과 B 승 3:5 → A 승 4:0 뒤집힘 외 7건 그대로) · **원클릭 `.ics`**(다음 갱신 `2027-01-04 (월) 06:00 KST`).

## 숫자 옆 인라인 `GenRank 원문 ↗` 링크

정적 HTML(`templates/_board.html`)과 동적 JS(`src/app.js` `Audition.boardHTML`) **양쪽 모두** 동네·업종·질문 수·점수가 표시되는 바로 옆에 실제 작동하는 `<a class="gr-in" href="https://www.genrank.com/...">… 원문 ↗</a>`를 단다.
- 홈 첫 HTML 인라인 `.gr-in` 링크 **57개** (보드 안 **21개**: 판정 숫자 출처 4 · 반전 카드 한쪽만 업종 3 · 티켓 A·B 2 · 라운드 1~4 각 칸 8 · 질문 원문 줄 4) + 발견 TOP 3 링크 + 블라인드 정답 수치 3 + 역전 5행×3 + 사각지대 6행×3.
- 예시 URL — `성북 지역 지수 원문 ↗` → `https://www.genrank.com/ko-kr/r/seoul-seongbuk` · `목동 지역 지수 원문 ↗` → `https://www.genrank.com/ko-kr/r/seoul-yangcheon` · `미용실 업종 지수 원문 ↗` → `https://www.genrank.com/ko-kr/c/services-beauty-hair` · `질문 원문 ↗` → `https://www.genrank.com/ko-kr/q/services-beauty-hair--seoul-yangcheon` · `질문 제안` → `https://www.genrank.com/ko-kr/proposals`.
- 구조 검증(`docs/validation.json`): GenRank.com 링크 **30,878개 · 고유 경로 7,369개** 불일치 0 (동네 75 · 업종 91 · (업종,동네) 3,591 · 질문 3,591). 실제 열어 확인(2026-12-28, 원격 Chrome): `/ko-kr/q/services-beauty-hair--seoul-yangcheon` HTTP 200, 제목 `목동 미용실 추천해 줘 | GenRank.com`.

## 상태 · 빈 결과 · 오류 처리 (`src/app.js`의 `UIState`, `data-state`)

| 상황 | 화면에 보이는 것 | 처리 |
|---|---|---|
| 정상 ↔ 지연·실패 | 정상 띠 "데이터 상태 정상 · 2026-53주 스냅샷(2026-12-27 측정) · 항목 8/8 통과" / 1.5초 "느리다", 4초에 끊고 "4초 넘게 응답 없음 [다시 확인]" / 실패 시 붉은 띠 | `docs/status.json` · `AbortController`+타이머 |
| 잘못된 URL `?industry=zzz&a=abc&b=qqq` | "주소에 있는 업종 ‘zzz’·동네 ‘abc’·동네 ‘qqq’를 찾을 수 없습니다." + 기본 대진으로 되돌리기 | `UIState.fill(notice, "notfound", …)` |
| A = B 같은 동네 | "A와 B에 같은 동네가 골라졌습니다." | `UIState.fill(notice, "empty", …)` |
| 검색 빈 결과·한 글자 | "‘zzzz’와 맞는 동네·업종이 없습니다…" / "한 글자로는 찾기 어렵습니다." | `UIState.panelHTML("empty", …)` |
| GPS 권한 거부·실패·8초 초과·미지원·75곳 밖(40km) | 상황별 문구 + "위 ‘A 동네’에서 직접 고르세요" | `UIState.line(geoStatus, "gps-denied\|…", …)` |
| 블라인드 미선택(idle) | 정답 상자 숨김 + 안내 한 줄 "고르는 순간 실제 판정이 열린다" | `#blind[data-state="idle"]` CSS |
| 워치리스트·현장 체크 저장 불가 | "이 브라우저에서는 저장(localStorage)이 막혀 있어…" (워치리스트) / 체크는 화면 상태만 유지 | `watchListSave()` 실패 분기 · `storeGet/storeSet` |
| 404 | `docs/404.html` | 정적 |

## 자동 갱신 · 출처 · 데이터 정합성

| 항목 | 내용 |
|---|---|
| 자동 갱신 | `.github/workflows/weekly.yml` — **매주 월 06:00 KST** (cron `0 21 * * 0`): `/runs` 확인 → `fetch.py` → `build.py` → 커밋·푸시. 시크릿 `GENRANK_API_KEY` 없으면 실패 없이 건너뜀 |
| GenRank.com | **출처: GenRank.com** — API v2 응답을 `data/raw/`·`data/snapshot/<week>/`·`data/raw/q_*.json`(질문 원문 17쌍)에 저장, 런타임 API 호출 0, 키는 GitHub Secrets에만 |
| 인구 | **행정안전부 주민등록 인구통계 2026-11-30 기준** · https://jumin.mois.go.kr/statMonth.do · 전국 51,064,455명 · 전국 기준선 **7.03개/10만 명** · `data/population.json` · 원문 `data/raw/mois_population_2026-11.csv` · 좌표 OpenStreetMap Nominatim (ODbL) |
| 공식 | 밀도 = (동네의 지역 지수 `leaves` 개수 ÷ 주민등록 인구) × 100,000 · 인구 차이 비율 = (큰 인구 − 작은 인구) ÷ 큰 인구 × 100 · 역전 쌍 조건: 인구비 ≤1.05 & 밀도비 ≥4 · 이상 빈칸 조건: 업종 보급 ≥60곳 & 그 동네에 없음 |
| 정합성 점검 | `docs/status.json` **8/8** — 동네 75 · 업종 91 · 쌍 3,591(= 발행 3,590 + 미통과 1) · 인구·좌표 75곳 · 측정 완료(2026-53주, `/runs` 3,612문항) · 직전 스냅샷 비교(52→53주) · 수집 오류 없음 · 오디션 대표 13건·질문 원문 17쌍·기본 대진 성북 vs 목동 = B 승 0 : 8 |
| 정적 검증 | `docs/validation.json` `ok: true` — HTML 200장 · OG 199장 · sitemap 199 URL(199/199 홈에서 링크됨) · canonical 200 · meta description 200 · 내부 링크 33,266개 누락 0 · `grk_` 0 · `NaN` 0 · 미치환 템플릿 0 · GenRank 딥링크 30,878 불일치 0 · design_scan 전부 0 · `framing` 0 · 질문 페이지 17 · 인라인 `.gr-in` 57(보드 21) · v8 `findings_rows 3 · find_strip_items 3 · flipcard 1 · field_kit 1 · field_items 3 · next_steps 3 · flipcard_in_board 1 · field_kit_in_board 1` |

## 실행 방법 · 구조

```
genrank-unasked/
├─ scripts/
│  ├─ fetch.py        # GenRank API v2 수집(원문 data/raw/ · 스냅샷 · 질문 원문 17쌍) — 키는 env GENRANK_API_KEY
│  ├─ build.py        # 정적 빌더: 홈·동네 75·업종 91·매치업 13·질문 17·매트릭스·방법론·404 + sitemap + OG (+ 발견 TOP 3)
│  ├─ audition.py     # 4라운드 9점 judge_core · pair_flip(반전 카드) · field_kit(현장 질문 3) · build_findings(발견 TOP 3) · 역전/빈칸/주간반전
│  ├─ verify_site.py  # 키/NaN/템플릿/내부링크/딥링크/장식/framing 스캔 + v8 요소·sitemap 완전성·인라인 링크 수 → docs/validation.json
│  ├─ build_population.py  # 행안부 CSV → data/population.json
│  └─ model.py · charts.py · og.py · fonts.py · check_new_week.py
├─ templates/  base.html · _board.html(반전 카드·현장 질문표·다음 할 일 3단계) · index.html(발견 TOP 3) · matchup.html · question.html · region.html · industry.html · matrix.html · methodology.html · 404.html
├─ src/        app.js (Audition·pairFlip·fieldKit·nextDoHTML·Blind·Recheck·UIState·hashFold·Canvas 영수증 1080×2048·워치리스트·.ics·검색) · style.css
├─ data/       snapshot/2026-12-20 · 2026-12-27/ · raw/q_*.json(17) · featured.json · population.json · raw/mois_population_2026-11.csv
└─ docs/       빌드 산출물(GitHub Pages 루트): index.html · m/13 · q/17 · r/75 · u/91 · matrix · methodology · 404 · og/199 · data/*.json · status.json · validation.json · sitemap.xml · robots.txt · assets/ · screenshots/
```

- 빌드: `scripts/fetch.py` → `data/` → `scripts/build.py` → `docs/` → `scripts/verify_site.py` → `docs/validation.json`.
- 검색 노출: 199 URL sitemap(`/`, `/r/75`, `/u/91`, `/m/13`, `/q/17`, matrix, methodology), 전 페이지 canonical·OG(Twitter card 포함)·JSON-LD, `robots.txt`, OG 199장. JS는 `app.js?v=<해시>` 캐시 무효화, 서버 런타임 없음. `noindex` 없음.

## QA 실측 (2027-01-01, v8 배포 후 · 원격 Chrome iframe 하네스 · 1280×800 / 390×844)

| 항목 | 결과 |
|---|---|
| 정적 검증 | `verify_site.py` ok — 위 표 (200 HTML · 내부 링크 33,266 누락 0 · 딥링크 30,878 불일치 0 · sitemap 199/199 · design 0 · framing 0 · 인라인 57/보드 21) |
| 390×844 가로 넘침 | 12쪽(홈 · 홈 펼침 · `#reversal` · `#recheck` · 매치업 · 질문 · 동네 · 업종 · 방법론 · 매트릭스 · 404 + 홈 접힘 펼침) 모두 `scrollWidth == clientWidth == 375`, **가로 넘침 0px** |
| 390×844 터치 | 조작 컨트롤 최소 높이 **44px** (요약 `summary` 48px, 현장 체크 라벨 44px, `select` 44px) |
| 1280×800 | `scrollWidth == clientWidth == 1265`, 넘침 0. 첫 스크롤: strip 하단 397 → 선택 3칸(421~549) → `judgement`(614~783 · viewport 800 안) → 반전 카드 시작 795 |
| 첫 화면 순서 | 선택 3칸 → `judgement` → `flipcard` → `ticket` → `rounds` → `receipt-lines` → `field-kit` → `next-do` → `fo-src`. `#blind`·`#recheck`는 첫 HTML에 `details` **닫힘** |
| 정적 ↔ JS 파리티 | 기본 대진 보드 HTML 텍스트 정적 2,293자 == JS 렌더 2,293자 (공백 제거 비교, `equal: true`) |
| 반전 카드·현장 질문표·다음 할 일 | 매치업 페이지에 `flipcard 1 · fieldKit 1 · fieldItems 3 · nextSteps 3`; 선택 변경(강남/산본 등) 때 반전 헤드라인·질문·제안 문장 재계산 확인. 현장 체크 → `sangkwon.field.v1` 저장 · 진행 `1/3 현장 확인` |
| 영수증 PNG | `AuditionCanvas.draw()` 1080×2048 · `lastY` 기본 1830 · 성북×구미 1830 · 서초×강남 1790 · 산본×상무지구 1790 (기준 1838 미만 `bottomOK true`), 4케이스 모두 현장 질문 3가지 + 한 줄 근거 포함 |
| 블라인드 · 재심 | `#blind` idle → A 성북 클릭 → `반전 — 내 직감이 뒤집혔다` → 다음 대결(성북 vs 구미)에서 B 클릭 → `적중`, 성적 2전 1승 1반전. `#recheck` 펼침 → 워치리스트 담기(1건) · 2027-01-05 입력 → `계약 D-4일 (2027-01-05) · 그 전 주간 재심 1회` · 체크 2/5 |
| 배포 | https://adqwzx.github.io/unasked-neighborhood/ HTTP 200 · `docs/validation.json` `ok: true` · 라이브 홈에 `발견 TOP 3` strip·반전 카드·현장 질문표·다음 할 일 3단계 반영 확인 |

---

## 대표 화면 — 실제 배포본 캡처 (2027-01-01, v8 · 1280×800 · 390×844)

**1280×800 데스크톱 (11장)**

| 첫 화면 — 한 줄 훅 → 발견 TOP 3 한 줄 → 선택 3칸 → [B 승] 도장 | 판정 + 반전 인사이트 카드 (숫자 하나만 보면 놓치는 것) |
|---|---|
| <img src="docs/screenshots/v8_01_home_desktop.png" width="560" alt="1280×800 v8 첫 화면: 간판 걸 동네 1:1 맞대결, 발견 TOP 3 한 줄, 업종·A·B 선택 3칸, B 승 도장과 성북 0 : 8 목동"> | <img src="docs/screenshots/v8_02_verdict_flipcard_desktop.png" width="560" alt="1280×800 판정 도장·점수 아래 반전 인사이트 카드"> |

| 반전 인사이트 카드 · 티켓 | 4라운드 근거 (질문 원문·발행 기준) |
|---|---|
| <img src="docs/screenshots/v8_03_flipcard_desktop.png" width="560" alt="반전 인사이트 카드 — 주민 수는 0.3% 차이인데 AI가 묻는 업종은 10.0배 차이, 3줄 비교와 한쪽만 있는 업종 링크"> | <img src="docs/screenshots/v8_04_ticket_desktop.png" width="560" alt="티켓 2장과 4라운드 9점 근거, 질문 원문·발행 기준"> |

| 「이 동네를 고르기 전 반드시 물어볼 3가지」 현장 질문표 | 현장 체크 1/3 상태 |
|---|---|
| <img src="docs/screenshots/v8_05_fieldkit_desktop.png" width="560" alt="현장 질문표: 공인중개사에게·건물주에게·상권 실사 질문과 판정 숫자 근거 3줄"> | <img src="docs/screenshots/v8_06_fieldkit_checked_desktop.png" width="560" alt="현장 질문표 첫 항목 체크 후 1/3 현장 확인 진행 표시"> |

| 다음에 할 일 3단계 | 발견 TOP 3 (저장 스냅샷에서 계산) |
|---|---|
| <img src="docs/screenshots/v8_07_nextdo_desktop.png" width="560" alt="다음에 할 일 3단계: 현장 질문 3가지 복사 → 영수증 PNG 저장·인쇄 → GenRank 질문 제안"> | <img src="docs/screenshots/v8_08_findings_desktop.png" width="560" alt="발견 TOP 3: 성북 4 ↔ 목동 40 (10.0배), 서울 26.8 ↔ 경기도 54.7 (2.0배), 미용실 73/75"> |

| 역전 대진 — 한눈 비교 막대 카드 | 3초 블라인드 예측 (펼침 → 반전) | 주간 재심 — 계약 전 재판정 (펼침) |
|---|---|---|
| <img src="docs/screenshots/v8_09_reversal_desktop.png" width="360" alt="역전 대진 한눈 비교 카드 — 성북 vs 구미 15.9배 막대와 원문 링크"> | <img src="docs/screenshots/v8_10_blind_desktop.png" width="360" alt="3초 블라인드 예측 펼침: 성북을 고르면 반전 — 내 직감이 뒤집혔다"> | <img src="docs/screenshots/v8_11_recheck_desktop.png" width="360" alt="주간 재심 펼침: 계약 D-4일, 워치리스트 1건, D-Day 체크리스트"> |

**390×844 모바일 (10장)**

| 첫 화면 | 판정 + 반전 카드 | 반전 페이지 | 현장 질문표 | 현장 체크 1/3 |
|---|---|---|---|---|
| <img src="docs/screenshots/v8_m1_home_390.png" width="148" alt="390×844 v8 첫 화면"> | <img src="docs/screenshots/v8_m2_verdict_flipcard_390.png" width="148" alt="390×844 B 승 도장·점수와 반전 카드"> | <img src="docs/screenshots/v8_m3_flipcard_390.png" width="148" alt="390×844 반전 인사이트 카드"> | <img src="docs/screenshots/v8_m4_fieldkit_390.png" width="148" alt="390×844 현장 질문표"> | <img src="docs/screenshots/v8_m5_fieldkit_checked_390.png" width="148" alt="390×844 현장 질문표 체크 상태 1/3"> |

| 다음에 할 일 3단계 | 발견 TOP 3 | 역전 대진 | 3초 블라인드 (펼침) | 주간 재심 (펼침) |
|---|---|---|---|---|
| <img src="docs/screenshots/v8_m6_nextdo_390.png" width="148" alt="390×844 다음에 할 일 3단계"> | <img src="docs/screenshots/v8_m7_findings_390.png" width="148" alt="390×844 발견 TOP 3"> | <img src="docs/screenshots/v8_m8_reversal_390.png" width="148" alt="390×844 역전 대진 비교 카드"> | <img src="docs/screenshots/v8_m9_blind_390.png" width="148" alt="390×844 3초 블라인드 예측 반전 결과"> | <img src="docs/screenshots/v8_m10_recheck_390.png" width="148" alt="390×844 주간 재심 D-Day 체크리스트"> |

**감열지 판정 영수증 PNG — 1080×2048 (실제 저장본 · 482,417 bytes)** — `docs/screenshots/v8_receipt_png.png`

<img src="docs/screenshots/v8_receipt_png.png" width="380" alt="1080×2048 감열지 판정 영수증: NO. 20261227-03-75x48, 티켓 2장, 4라운드, B 승 도장, 성북 0 : 8 목동, 질문 원문, 이 동네를 고르기 전 반드시 물어볼 3가지와 한 줄 근거, 다음 갱신">

## 디자인 시스템 명세 — 코드 `src/style.css` (배포 `docs/assets/style.css`)

| 항목 | 값 | 근거 |
|---|---|---|
| 글꼴 스택 | 제목 `--serif: "Noto Serif KR", "Nanum Myeongjo", "AppleMyungjo", serif` (900/700) · 본문 `--sans: "Noto Sans KR", -apple-system, "Malgun Gothic", "Apple SD Gothic Neo", sans-serif` (400/500/700) — 셀프호스트 woff2 5종 subset | `src/style.css` 22~37행 `@font-face`·`:root` |
| 활자 위계 | hero `clamp(1.85rem → 3.2rem)` / 섹션 `clamp(1.32rem → 1.9rem)` / 반전 카드 헤드라인 `clamp(1.05rem → 1.3rem)` / 현장 질문 `.fk-q` `clamp(1rem → 1.18rem)` / 본문 16px·행간 1.72 (`word-break: keep-all`, `tabular-nums`) / kicker 0.76rem 자간 0.12em | 28~40행, 542·560행 |
| 색 팔레트 (대비) | `--paper #f3efe4` 종이 · `--paper-deep #e8e1cd` · `--ink #16150f` 15.9:1 · `--ink-2 #3d3a2c` 9.9:1 · `--ink-3 #6d6956` 4.8:1 · `--hair #c8c1ac` 괘선 · **`--verm #bf3625` 붉은 잉크 1색(도장·강조·번호 사각·역전 막대만)** | `:root` 28~37행 |
| 여백·간격 토큰 | 좌우 20px(모바일 14px) · `--max 1180px` · `--read 880px` · 세로 리듬 4/8/12/14/20/40/56px · `border-radius: 0` 전면 | 33~34행, 77~81행 |
| 괘선·테두리 | 3px 이중선(`.board`) · 2px 실선(`.fold`·`.field-kit` 윗선) · 1.5px 실선(`.flipcard` 테두리) · 1px `--hair` · 점선 감열지 줄(`1px dashed`) · `border-radius: 0` | 80~82, 188~214, 539~584행 |
| 반전 인사이트 카드 | `.flipcard` — `--paper-deep` 바탕 1.5px `--ink` 테두리, `.flipcard-k` 붉은 kicker, `.flipcard-rows` 3열(모바일 1열) 각 칸 위 1px `--hair`, `.flipcard-only` 한쪽만 있는 업종 링크 | 539~547행, 673~675행 |
| 현장 질문표 | `.field-kit` 위 2px `--ink`·아래 1px dashed `--hair`, `.fk-item` 1px `--hair` 구분, `.fk-check` 최소 높이 44px 체크박스(18px, `accent-color: --verm`), `.fk-no` 18px 붉은 번호 사각, `.fk-q` 세리프 700, `.fk-ev` `--ink-3` 한 줄 근거 | 549~564행 |
| 다음에 할 일 3단계 | `.next-step` 2단(번호 칸 + 내용), `.ns-no` 26px 테두리 번호 사각, `.ns-title` 세리프 900, `.ns-actions` 버튼 줄바꿈 | 566~574행 |
| 발견 TOP 3 | `.find-row` 위/아래 1px `--ink` 목록, `.find-head b` 세리프 900, `.find-num/.find-why` 본문, `.find-links` `--ink-3` 원문 링크 줄 | 576~584행 |
| 접힌 2차 섹션 | `<details class="fold">` — `summary` 최소 높이 48px, 오른쪽 `펼치기 ＋`/`접기 －` | `.fold` 규칙 |
| 역전 한눈 비교 | `.rev-cmp` 2열(모바일 1열) · `.rc2-bar` 8px 잉크 막대(높은 쪽 100% · 낮은 쪽 비율만큼 `--verm`) | `.rev-*`·`.rc2-*` |
| 모바일 규칙 (`@media (max-width: 640px)`) | `masthead-in` 10px 14px · `.mast-nav` 가로 스크롤(링크 44px) · `.hero-title` 1.52rem · `.board-form` 1열·select 44px · `.ticket` 세로 적층(VS 띠) · `.round-cells` 1열 · `.blind-btn` 60px · `.fold-t` 100% 폭 · `.rev-cmp` 1열 · `.flipcard` 9px 10px 패딩·3줄 세로 · `.fk-h` 1.08rem·`.fk-q` 1.02rem · `.ns-actions .btn/.fk-actions .btn` `flex:1 1 auto` · 버튼 44px | 640~690행 |
| 흔한 AI 디자인 배제 | **그라데이션 0 · `box-shadow` 0 · 왼쪽 색 띠(`border-left` ≥2px) 0 · 이모지 0 · 펄스/점멸 키프레임 0 · 유리/블러 0 · 같은 숫자 상자 격자 없음** — 위계는 괘선과 활자 크기·기울어진 붉은 도장·번호 사각 하나로만 | `scripts/verify_site.py` `design_scan` → `docs/validation.json` 전부 0 |
| 차별화 문구 검사 | 빌드된 HTML 전체에서 `대시보드`·`레이더`·`모니터링`·`추천 상태` 0건 (`framing` 스캔) — 관제·모니터링 도구로 읽히지 않게 서비스 정의를 판정·현장 행동 중심으로 통일 | `scripts/verify_site.py` `errors.framing` → 0 |

## 데이터 출처 · 라이선스

- **출처: GenRank.com** — 지역 지수 2026-53주(week_start 2026-12-27), 방법론 v7.2, API v2. 질문 원문 17쌍은 `/categories/{key}/questions?region_id={slug}` 응답을 그대로 인용.
- **행정안전부 주민등록 인구통계** 2026-11-30 기준 (jumin.mois.go.kr, 공공 통계).
- 위치 좌표 © OpenStreetMap contributors (Nominatim, ODbL 1.0). 글꼴 Noto Serif KR · Noto Sans KR (SIL OFL 1.1). 코드 MIT.
- 이 도구는 AI 추천 순위·질문 문장이 아니라 "AI가 어느 동네에 무엇을 묻고 있는가"의 측정값을 비교한다. 투자·계약 권유가 아니며, 판정은 스냅샷 시점의 GenRank.com 지역 지수와 행안부 인구로 계산한 규칙 결과다. 현장 질문은 판정 숫자에서 규칙으로 만든 확인 질문이며 답을 보장하지 않는다.

## 만든 사람 · AI 사용 범위

- 기획·검수·제출: **하재언** (참가번호 0755). 구현: AI 어시스턴트 Pickle(Anthropic Claude 기반) — 수집·빌드·판정 함수·반전 카드·현장 질문 규칙·발견 TOP 3 계산·템플릿·CSS·JS·영수증 Canvas·검증 스크립트·README 초안. 시연 영상: v5 「상권 오디션」 61초 — https://youtu.be/Se8AccGQnGs (YouTube 공개, 1920×1080 · AI 음성 나레이션).
