# 상권 오디션 — 간판 걸기 전날, 두 동네 1:1 AI 질문 승부

**계약 도장을 찍기 전날 1인 매장 사장님이, "이 동네로 갈까? 옆 동네로 갈까?"를 같은 업종으로 1:1 맞대결시켜 4라운드 9점으로 판정받고, 그 결과를 감열지 영수증(PNG)으로 뽑아 드는 정적 웹 앱.** 업종·A 동네·B 동네 세 칸을 고르면 티켓 2장·4라운드 점수·붉은 승패 도장·일련번호·GenRank.com 딥링크·공유 주소·영수증 PNG가 그 자리에서 다시 계산되고, 판정서·영수증 바로 아래 **다음에 할 일**(빠진 질문 문장 복사 → GenRank.com에 질문 제안 → 다른 역전 대진 보기)이 이어진다. 결과지(리포트)·순위표·차트가 아니라 **오디션 보드 + 감열지 판정 영수증 + 매주 월요일 06:00 KST 재심**이다.

- 배포: https://adqwzx.github.io/unasked-neighborhood/ · 정적 원본: `docs/index.html` (183 HTML = 홈 `/` · 동네 `/r/{slug}/` 75 · 업종 `/u/{key}/` 91 · 대표 판정서 `/m/{key}/{a}-vs-{b}/` 13 · `/matrix/` · `/methodology/` · `404.html`)
- 데이터: **출처 GenRank.com** API v2 — 지역 지수 2026-53주(week_start 2026-12-27, 방법론 v7.2) + **행정안전부 주민등록 인구통계** 2026-11-30. 런타임 API 호출 0(정적 빌드).
- GenRank.com 공모전 개발 트랙 참가번호 **0755** · 저장소 `adqwzx/unasked-neighborhood` · 코드 MIT
- 시연 영상(v5 · 61초 · 1920×1080 · 공개): https://youtu.be/Se8AccGQnGs

## 대표 화면 — 실제 배포본 캡처 (2026-12-29)

| 데스크톱 1920×945 첫 화면 | 모바일 390×845 첫 화면 | 감열지 영수증 PNG 1080×1920 |
|---|---|---|
| <img src="docs/screenshots/v5_01_home_board_desktop.png" width="560" alt="데스크톱 첫 화면: 1:1 상권 오디션 보드"> | <img src="docs/screenshots/v5_05_mobile_390.png" width="150" alt="모바일 390px 첫 화면"> | <img src="docs/screenshots/v5_06_receipt_png.png" width="230" alt="감열지 판정 영수증 PNG 1080×1920"> |

**판정서·영수증 직후의 다음에 할 일** — `[빠진 질문 문장 복사]` · `[GenRank.com에 이 동네 질문 제안하기 →]` · `[다른 역전 대진 바로 보기 →]` (`#next-do`, `src/app.js` `Audition.boardHTML(j)` · `templates/_board.html`):

<img src="docs/screenshots/v5_02_board_verdict_nextdo.png" width="880" alt="판정서(성북 0:8 목동) 아래 다음에 할 일 버튼">

## 쓴 GenRank.com API v2 경로 — 전부 저장해 두고 빌드에서 다시 읽는다

| 경로 | 파라미터 | 쓰임 |
|---|---|---|
| `GET /api/v2/runs` | `language=ko&scope=regional&weeks=12` | 완료 측정 주·지역 문항 수(3,612) |
| `GET /api/v2/regions` | `language=ko` | 75개 동네, (동네·업종) 쌍 3,591, `published`·`weeks_measured` |
| `GET /api/v2/categories` | `language=ko&limit=1000` | 분류 622개 → 업종 91개 이름·분야 |
| `GET /api/v2/models` | `language=ko&scope=regional` (+`scope=national`) | 지역 패널 6곳 이름·가중치(Naver AI Briefing 33% · GPT-6 Luna 18% · Claude Haiku 5.5 13% · Google AI Overviews 13% · Gemini 3.5 Flash-Lite 12% · Naver AI Tab 11%) |
| `GET /api/v2/methodology` | `language=ko` | 방법론 v7.2 |
| `GET /api/v2/categories/{key}/questions` | `language=ko&region_id={slug}` | 질문 원문 17쌍 (`data/raw/q_{key}__{slug}.json`) — 판정서에 실제 문장 인용 |

**응답 저장·주간 갱신(코드 위치)** — `scripts/fetch.py`가 위 경로를 호출해 원문을 `data/raw/`(`runs_regional.json`·`regions.json`·`categories.json`·`models_*.json`·`methodology.json`·`q_*.json` 17쌍·`_etags.json`)에, 주 스냅샷을 `data/snapshot/<week_start>/`(snapshot.json·week_diff.json·meta.json)에 저장한다. 키는 환경 변수 `GENRANK_API_KEY`로만 읽고(GitHub Secrets), 저장소·화면에 `grk_` 문자열 0건. `.github/workflows/weekly.yml`이 **매주 월요일 06:00 KST(cron `0 21 * * 0`)** `/runs`로 새 측정 주를 확인 → `scripts/fetch.py` → `scripts/build.py` → 커밋·푸시.

## 모바일 390px 실측 — Chrome 390×844 iframe 하네스 9쪽 (2026-12-29)

| 페이지 | viewport | scrollWidth | clientWidth | 가로 넘침(스크롤 컨테이너 제외) | 조작 컨트롤 최소 높이 | 보드 시작 · 높이 / 다음에 할 일 |
|---|---|---|---|---|---|---|
| `/` (기본 미용실 · 성북 vs 목동) | 390 | 375 | 375 | **0** | **44px** (최대 48) | 792px · 1,880px / 2,222px |
| `/?industry=services-health-urology&a=gg-gunpo&b=gwangju-sangmu` | 390 | 375 | 375 | 0 | 44px | 792px · 1,907px / 2,200px |
| `/?industry=services-beauty-hair&a=seoul-seongbuk&b=seoul-yangcheon` | 390 | 375 | 375 | 0 | 44px | 792px · 1,880px / 2,222px |
| `/m/services-beauty-hair/seoul-seongbuk-vs-seoul-yangcheon/` | 390 | 375 | 375 | 0 | 44px | 468px · 1,880px / 1,898px |
| `/r/seoul-seongbuk/` · `/u/services-beauty-hair/` · `/methodology/` · `/matrix/` · `/404.html` | 390 | 375 | 375 | 0 | 44px | – |

- `scrollWidth == clientWidth == 375` 9쪽 모두, **가로 넘침 0**. 넘치는 자식 요소는 ① 상단 메뉴 `.mast-nav` ② `/matrix/`의 91×75 표 `.mx-wrap` 뿐이고 둘 다 `overflow-x:auto` 가로 스크롤 래퍼 안이다. 상단 훅 `.hero-hook` 시작 405px, 홈 보드 시작 792px(390×844 첫 화면 안), 대표 판정서 468px.
- `@media (max-width: 640px)`: 티켓 2장 세로 적층(사이 VS 띠), 선택 상자·버튼 폭 100%, `.next-do-actions .btn` 줄바꿈. 터치 높이 44px 이상(select·btn·summary·linkbtn·sg-item·모바일 상단 메뉴 링크 — `min 44px`). 캡처: `docs/screenshots/v5_05_mobile_390.png` (390×845).

## 디자인 — 흔한 AI 장식을 쓰지 않는다 (`src/style.css` 상단 주석 · `docs/validation.json` `design_scan`)

- **그라데이션 0 · box-shadow 0 · 왼쪽 색 띠(`border-left` ≥2px) 0 · 이모지 0 · 펄스/점멸 애니메이션 0** — 매 빌드 `scripts/verify_site.py` `design_scan`이 CSS·전 HTML을 스캔해 0을 확인.
- 색·활자 토큰(`src/style.css` `:root`): 종이 `--paper #f3efe4` · 먹 `--ink #16150f`(대비 15.9:1) · `--ink-2 #3d3a2c`(9.9:1) · `--ink-3 #6d6956`(4.8:1) · 괘선 `--hair #c8c1ac` · **붉은 잉크 1색 `--verm #bf3625`(도장·강조만)** · 제목 Noto Serif KR 900/700 · 본문 Noto Sans KR 400/500/700 · `border-radius: 0`.
- 카드 격자·숫자 상자 나열 없이 **괘선(실선·점선 영수증 줄·3px 이중선)과 활자 크기 차**로만 위계를 잡는다. 판정서는 티켓 2장 ↔ VS, 4라운드 점수 줄, 큰 점수 + 기울어진 붉은 도장, `NO.` 일련번호.
- 첫 화면에서 지도·TOP10·산점도·주간 차트를 걷어냈다. "리포트/순위표"가 아니라 **티켓·라운드·도장·영수증**이다.

## 빠른 실행 (3줄)
```bash
pip install -r requirements.txt && python3 scripts/build.py && python3 scripts/verify_site.py
python3 -m http.server 8000 --directory docs   # → http://localhost:8000/
```
새 측정 주만 받을 때: `export GENRANK_API_KEY=...` → `python3 scripts/fetch.py` → `python3 scripts/build.py` → `python3 scripts/verify_site.py`. 인구 JSON 재생성: `python3 scripts/build_population.py`.

---

## 1. 첫 화면 — 1:1 상권 오디션 보드

첫 화면(`/`) 맨 위가 곧 도구다. hero 아래 한 줄 **이번 주 재심 훅**("2026-52주 → 2026-53주 · 새로 문 연 질문 265쌍 · 발행 기준 통과 3,326 → 3,590쌍 (+264) · 판정이 뒤집힌 대진 51개 — 대표 산본 × 비뇨의학과 · 매주 월 06:00 KST 자동 재심 · 주간 피드 · 내 대진 워치리스트")이 매주 바뀌는 재방문 이유를 바로 보여 주고, 세 개의 선택 상자 **① 업종 — 차릴 가게 ② A 동네 — 계약하려는 자리 ③ B 동네 — 맞붙일 옆 동네** + `A와 B 자리 바꾸기` · `내 위치를 A로` · `역전 대진 하나 뽑기` + 판정서 도구 `영수증 이미지 저장 (PNG)` · `영수증 인쇄` · `결과 주소 복사` · `워치리스트에 담기`가 이어진다.

### 판정 규칙 — 4라운드 9점 (`scripts/audition.py` `judge_core` ↔ `src/app.js` `Audition.judge`)

| 라운드 | 잣대 | 점수 | 이기는 쪽 |
|---|---|---|---|
| 1 공개 질문 | 그 동네에 이 업종 질문이 공개됐나 | **5** | 발행 기준 통과 > 공개 전(발행 기준 미통과) > 없음 |
| 2 주민 10만 명당 질문 밀도 | (지역 지수 업종 수 ÷ 주민등록 인구) × 100,000 | **2** | 높은 쪽 |
| 3 전체 질문 업종 수 | 동네의 지역 지수 `leaves` 개수 | **1** | 많은 쪽 |
| 4 이번 주 새로 열림 | 지난주 스냅샷 대비 공개 상태가 올라갔나 | **1** | 오른 쪽 (새로 열림 > 변동 없음 > 공개 중단) |

동점 라운드는 양쪽 0점. 합계 9점이 높은 쪽이 승, 같으면 무승부. 합계 1점 차 이내는 `close_call`. 같은 인구 조건(±5% 안)이면 판정서에 "같은 인구 조건 — A 420,278명 vs B 419,119명 · 차이 1,159명(0.3%)" 줄이 붙는다.
판정서 일련번호 `NO.` = `측정일 YYYYMMDD - 업종 순번(2자리) - A 동네 번호(2자리) × B 동네 번호(2자리)` (동네 번호 = 밀도 높은 순 번호 `o`). 예: 기본 대진 `NO. 20261227-03-75x48`.

### 다음에 할 일 — 판정·영수증으로 끝나지 않는다 (v5)

판정서·영수증(`#board-out`) 안, 질문 원문 줄 바로 아래에 `#next-do`가 **항상** 렌더된다. 안내 문장과 제안 문장(`#draft-text`)은 고른 업종·동네에 따라 다시 계산된다(A에 질문이 없으면 A 문장, B에 없으면 B 문장, 둘 다 있으면 A 문장 + "다른 업종을 제안" 안내).

| 버튼 | id | 동작 | 링크·함수 |
|---|---|---|---|
| `빠진 질문 문장 복사` | `#next-copy` | `성북 미용실 추천해 줘` 같은 제안 문장을 클립보드로 (`data-copy="#draft-text"`, 성공 시 "복사됨 — 붙여넣기") | `copyText()` · `flash()` |
| `GenRank.com에 이 동네 질문 제안하기 →` | `#next-propose` | GenRank.com 질문 제안 페이지 새 탭 | `https://www.genrank.com/ko-kr/proposals` |
| `다른 역전 대진 바로 보기 →` | `#next-reversal` | 아래 03 역전 대진 5쌍으로 이동(판정서 페이지에선 `../../../#reversal`) | `{{ v.root }}#reversal` |

### 선택이 바뀌면 그 자리에서 다시 계산되는 것

| 바뀌는 것 | 코드 위치 |
|---|---|
| 티켓 2장(A·B 이름·질문 유무·인구·업종 수·밀도·75곳 중 순위) · 4라운드 점수 · 승패 도장(좌우 기울기) · 한 줄 이유 · 같은 인구 조건 · 질문 원문/제안 문장 · **다음에 할 일 문장·안내·버튼** · GenRank.com 딥링크 6개 · 동네/업종 카드 링크 | `Audition.boardHTML(j)` (`src/app.js`) · `templates/_board.html` macro `board` |
| `#board-out` 의 `data-key` `data-a` `data-b` `data-verdict` `data-serial` | `renderBoard()` |
| 주소 `?industry=<업종 key>&a=<A slug>&b=<B slug>` (`history.replaceState`, 새로고침·공유에도 같은 대진) | `updateUrl()` · `paramsOf()` |
| 영수증 PNG 1080×1920 (같은 판정을 Canvas로 · 하단 "다음 할 일 — genrank.com/ko-kr/proposals 에 이 문장을 제안") | `drawReceiptCanvas(j)` · `window.AuditionCanvas.draw()` |
| 통계·딥링크·제안 문장(성북 → `성북 미용실 추천해 줘`) | `Audition.judge(key, a, b)` · `qOf()` |

### Before / After 테스트 케이스 (2026-12-28~29 브라우저·Python 실측)

| 입력 (업종 · A vs B) | 판정 | 점수 | 라운드 | 일련번호 | 판정서 한 줄 |
|---|---|---|---|---|---|
| 기본: 미용실 · 성북 vs 목동 | **B 승** | 0 : 8 | B+5, B+2, B+1, 무 | `20261227-03-75x48` | 성북에는 미용실 공개 질문이 없고 목동에는 있습니다, … 9.54개 대 0.95개, 40개 대 4개, 주민 수 차이 1,159명(0.3%) · 다음에 할 일 = `성북 미용실 추천해 줘` (A 성북) |
| `A와 B 자리 바꾸기` → 미용실 · 목동 vs 성북 | **A 승** | 8 : 0 | A+5, A+2, A+1, 무 | `20261227-03-48x75` | (같은 근거, 도장만 A 목동으로) URL `?industry=services-beauty-hair&a=seoul-yangcheon&b=seoul-seongbuk` · 다음에 할 일 = `성북 미용실 추천해 줘` (B 성북) |
| `역전 대진 하나 뽑기` → 미용실 · 성북 vs 구미 | **B 승** | 0 : 8 | B+5, B+2, B+1, 무 | `20261227-03-75x21` | …15.15개 대 0.95개, 61개 대 4개, 주민 수 차이 17,528명(4.2%) |
| 비뇨의학과 · 산본 vs 상무지구 | **A 승** | 4 : 0 | 무, A+2, A+1, A+1 | `20261227-17-51x57` | 두 동네 모두 비뇨의학과 질문이 공개돼 있고, … 14.48개 대 10.96개, 36개 대 30개 (이번 주 새로 열려 51개 대진 승패가 뒤집힘) · 다음에 할 일 안내 "두 동네 모두 … 공개돼 있습니다" |
| 미용실 · 서초 vs 강남 | **B 승** | 0 : 3 | 무, B+2, B+1, 무 | — | 두 동네 모두 … 질문 밀도 10.71개 대 6.82개, 전체 질문 업종 59개 대 29개 |
| 치과 · 도봉 vs 신촌 | **B 승** | 0 : 8 | B+5, B+2, B+1, 무 | — | 도봉에는 치과 공개 질문이 없고 신촌에는 있습니다, … 10.06개 대 1.68개, 30개 대 5개, 주민 수 차이 1,088명(0.4%) |
| A = B (같은 동네) | 판정 없음 | — | — | — | `UIState.fill(…, "empty", "A와 B에 같은 동네가 골라졌습니다.")` |
| `?industry=zzz&a=abc&b=qqq` | 오류 안내 | — | — | — | `UIState.fill(…, "notfound", "주소에 있는 …를 찾을 수 없습니다.")` |

같은 규칙이 서버 빌드(`judge_core`)와 브라우저(`Audition.judge`)에 한 벌씩 있고, 13개 대표 판정서 정적 페이지와 `docs/data/audition.json`도 같은 함수로 계산한다. 정적 빌드 `docs/data/audition.json`의 `default` 값(미용실·성북 vs 목동 → `B 승 0 : 8`)이 HTML 첫 화면(`#board-out`)에도 그대로 들어 있다.

### 결과물 — 감열지 영수증 (PNG · 인쇄)

`영수증 이미지 저장 (PNG)` → Canvas 1080×1920, 파일명 `sangkwon-audition-<업종key>-<A>-vs-<B>.png` (예: `sangkwon-audition-services-beauty-hair-seoul-seongbuk-vs-seoul-yangcheon.png`, 415,008 bytes 실측 · 2026-12-29 v5). 종이 한 장에 머리글·`NO.`·티켓 2장(성북 ↔ 목동, 가운데 VS)·4라운드 줄·큰 점수 + 붉은 `B 승` 도장·한 줄 이유·같은 인구 조건·질문 원문·**다음 할 일 — genrank.com/ko-kr/proposals 에 이 문장을 제안 (A 성북) · `성북 미용실 추천해 줘`**·다음 갱신·영수증 주소가 들어간다. `영수증 인쇄`는 `@media print`로 판정서만 인쇄한다.

### 재방문 루프 — 매주 월요일 06:00 KST 오디션 재심

1. **이번 주 개장·폐장 (02)** — 2026-52주 → 2026-53주 실제 응답 비교: 새로 문 연 질문 **265쌍**(식당 75 · 한식당 59 · 양식당 47 · 중식당 46 · 일식당 37 · 비뇨의학과 1(군포시)), 닫힌 질문 **1쌍**(포항 산후조리원 및 산후도우미), 발행 기준 통과 **3,326 → 3,590 (+264)**, `/runs` 문항 3,611 → 3,612, 측정 주차 264쌍이 3주 → 4주. **판정이 뒤집힌 대진 51개** — 모두 `산본 × 비뇨의학과`가 새로 열리며 바뀐 것(대표: 비뇨의학과 산본 vs 상무지구, 지난주 B 승 3:5 → 이번 주 A 승 4:0).
2. **내 오디션 워치리스트 (05)** — 보드에서 `워치리스트에 담기` → `localStorage["sangkwon.watch.v1"]`에 업종·A·B와 **그때의 승패**를 저장. 다시 열면 저장 당시 판정과 지금 판정을 비교해 `판정 뒤집힘` 줄을 맨 위에 보여 준다(뒤집힘 0이면 `판정 그대로`). 영수증 보관함 겸용, 서버 전송 없음. 새로고침 후 유지 실측 확인(2026-12-28).
3. **다음 갱신 캘린더 (.ics)** — `다음 갱신을 캘린더(.ics)에 넣기` → `sangkwon-audition-weekly.ics`(851 bytes 실측). 다음 갱신 `2027-01-04 (월) 06:00 KST`, 이 보드 주소가 들어간다.
4. **자동 갱신** — `.github/workflows/weekly.yml` 매주 월 06:00 KST(cron `0 21 * * 0`): `/runs` 확인 → `scripts/fetch.py` → `scripts/build.py` → `data/snapshot/<주>/`·`docs/` 커밋(같은 날 `scripts/verify_site.py`로 `docs/validation.json` 갱신).

---

## 2. 이 도구로만 즉시 뽑히는 발견 (전부 실제 데이터·2026-53주)

### ③ 역전 대진 — 인구가 같은데 AI는 한쪽만 부른다 (홈 03)
주민등록 인구 ±5% 안의 두 동네 가운데 **질문 밀도가 4배 이상** 차이 나는 쌍을 75개 동네 모든 쌍에서 뽑았다(상위 8쌍은 `docs/data/audition.json` `reversal_pairs_top`).

| 순위 | 두 동네 | 밀도 차 | 인구 | 질문·밀도 |
|---|---|---|---|---|
| 01 | 성북 vs 구미 | **15.9배** | 420,278 vs 402,750 (차 17,528명 · 4.2%) | 4개 0.95개 vs 61개 15.15개 |
| 02 | 성북 vs 송도 | 14.4배 | 420,278 vs 410,657 (2.3%) | 4개 0.95개 vs 56개 13.64개 |
| 03 | 도봉 vs 춘천 | 12.8배 | 297,061 vs 284,719 (4.2%) | 5개 1.68개 vs 61개 21.42개 |
| 04 | 성북 vs 목동 | 10.0배 | 420,278 vs 419,119 (**차 1,159명 · 0.3%**) | 4개 0.95개 vs 40개 9.54개 |
| 05 | 중랑 vs 원주 | 9.7배 | 377,237 vs 366,183 (2.9%) | 7개 1.86개 vs 66개 18.02개 |

15.9배(구미 402,750명)와 0.95개(성북 420,278명)처럼 **인구는 4% 차이인데 AI 질문은 15.9배** 차이다. 각 쌍마다 그 쌍에서 한쪽에만 있는 대표 업종(예: 미용실 75곳 중 73곳)과 "이 대진을 보드에서 열기"(`?industry=…&a=lo&b=hi#board`) 링크, GenRank.com 지역·업종 지수 링크가 붙는다.

### ④ 이상 빈칸 — 75곳 중 대부분이 묻는데 한 동네만 없다 (홈 04)
전국 75개 동네 중 **60곳 이상**이 묻는 업종인데 특정 동네에만 없는 경우(상위 10건 `odd_holes_top`), 그 동네와 주민 수가 가장 가까우면서 그 업종을 묻는 동네를 1:1 상대로 세웠다.

| 순위 | 업종 (보급) | 없는 동네 | 가장 가까운 상대 | 인구 차 |
|---|---|---|---|---|
| 01 | 치과 (73/75) | 도봉 297,061명 | 신촌 298,149명 | **1,088명 (0.4%)** |
| 02 | 한의원 (73/75) | 도봉 297,061명 | 신촌 298,149명 | 1,088명 (0.4%) |
| 03 | 미용실 (73/75) | 성북 420,278명 | 목동 419,119명 | 1,159명 (0.3%) |
| 04 | 치과 (73/75) | 성북 420,278명 | 목동 419,119명 | 1,159명 (0.3%) |
| 05 | 한의원 (73/75) | 둔산 464,249명 | 의정부 462,302명 | 1,947명 (0.4%) |
| 06 | 미용실 (73/75) | 은평 453,455명 | 의정부 462,302명 | 8,847명 (1.9%) |

### ② 이번 주 개장·폐장 (홈 02)
52주 → 53주 스냅샷 diff. 새로 문 연 265쌍 가운데 **비뇨의학과 1곳(군포시 산본)**이 이번 주 유일한 의료 업종 신규 개장이고, 이것이 **51개 대진의 승패를 뒤집었다**(산본이 75개 다른 동네와의 대진에서 지난주에 지던 판정이 이번 주에 이기거나 비기게 바뀜). 닫힌 1쌍은 포항 산후조리원 및 산후도우미(지난주 통과 → 이번 주 미통과). 원문: `docs/data/week-diff.json`.

### ⑤ 대표 판정서 13장 (홈 06) — 주소가 따로 열리는 대진
`/m/{업종key}/{a}-vs-{b}/` 정적 페이지 13장(같은 인구 역전 5 · 이상 빈칸 5 · 이번 주 반전 1 · 둘 다 있음 2). 홈 보드와 같은 `judge_core`로 계산했고, 각 페이지에 같은 업종 다른 대진 링크·GenRank.com 딥링크 6개·보드에서 불러오기(`?industry=&a=&b=#board`)가 있다. 예: `/m/services-beauty-hair/seoul-seongbuk-vs-seoul-yangcheon/`, `/m/services-health-urology/gg-gunpo-vs-gwangju-sangmu/`.

### ⑥ 도감 — 동네 75곳 · 업종 91개 (홈 07)
동네를 누르면 `/r/{slug}/`(그 동네 오디션 카드·공개 질문·빠진 업종·인구·제안 문장), 업종을 누르면 `/u/{key}/`(동네별 카드). 각 줄 옆 `GenRank` 링크는 GenRank.com 원문 `/ko-kr/r/{slug}`, `/ko-kr/c/{key}`.

---

## 3. GenRank.com 연결 — 모든 항목 옆 실제 딥링크

| 링크 | 주소 | 붙는 곳 |
|---|---|---|
| 동네 지역 지수 | `https://www.genrank.com/ko-kr/r/{slug}` | 판정서 티켓 아래(6개 중 2), 역전·빈칸·대표 판정서 카드, 도감 75곳 |
| 업종 지수 | `https://www.genrank.com/ko-kr/c/{key}` | 판정서, 역전·빈칸·판정서 카드, 도감 91개(+ 분야 묶음 14개) |
| 동네별 업종 결과 | `https://www.genrank.com/ko-kr/c/{key}/r/{slug}` | 판정서의 공개 질문이 있는 동네(질문 유무와 무관하게 발행 기준 통과 쪽) |
| 질문 원문 | `https://www.genrank.com/ko-kr/q/{key}--{slug}` | 판정서의 공개 질문이 **발행 기준 통과(state 2)** 인 동네에만 |
| 질문 제안 | `https://www.genrank.com/ko-kr/proposals` | `#next-propose` 버튼 · 판정서 제안 칸 · 푸터 |

- **실제 열어 확인(2026-12-28, 원격 Chrome)**: `https://www.genrank.com/ko-kr/q/services-beauty-hair--seoul-yangcheon` → HTTP 200, 제목 `목동 미용실 추천해 줘 | GenRank.com`, 질문 제목·6개 AI 응답 순위 표 일치. (이 작업 환경의 curl은 GenRank의 Vercel 보안 검문에 막혀 403/429라 브라우저로 확인했다.) `/ko-kr/proposals`는 2026-12-27 v3 제작 시 실제 페이지로 확인.
- **구조 검증(자동, `scripts/verify_site.py` → `docs/validation.json`)**: 사이트 전체에서 GenRank.com 링크 **30,398개 · 고유 경로 7,369개**를 뽑아 ① 동네 75개 ② 업종 91개(+분야 14) ③ (업종,동네) 쌍 3,591개 ④ 질문 3,591개가 모두 **스냅샷의 실제 동네·업종·쌍**과 일치함을 확인(불일치 0). 발행 기준 미통과 쌍 1개(포항 산후조리원)도 `/regions`에 존재하는 쌍이다.
- 추정 URL로 만든 동네·업종 페이지 없음. 발행 기준 미통과 쌍은 질문 원문 링크를 걸지 않는다.

---

## 4. 상태 · 빈 결과 · 오류 처리 (`src/app.js`의 `UIState`, `data-state`)

| 상황 | 화면에 보이는 것 | 처리 |
|---|---|---|
| 정상 ↔ 지연·실패 | 정상 띠 "데이터 상태 정상 · 2026-53주 스냅샷(2026-12-27 측정) · 항목 8/8 통과" / 1.5초 "느리다", 4초에 끊고 "4초 넘게 응답 없음 [다시 확인]" / 실패 시 붉은 띠·"상태 확인 실패(HTTP/네트워크)" | `docs/status.json` · `AbortController`+타이머 (`data-state="ok|slow|error"`) |
| 잘못된 URL `?industry=zzz&a=abc&b=qqq` | "주소에 있는 업종 ‘zzz’·동네 ‘abc’·동네 ‘qqq’를 찾을 수 없습니다." + [기본 대진으로 되돌리기] | `UIState.fill(notice, "notfound", …)` (`data-state="notfound"`) |
| A = B 같은 동네 | "A와 B에 같은 동네가 골라졌습니다." | `UIState.fill(notice, "empty", …)` (`data-state="empty"`) |
| 검색 빈 결과·한 글자 | "‘zzzz’와 맞는 동네·업종이 없습니다…" / "한 글자로는 찾기 어렵습니다." | `UIState.panelHTML("empty", …)` |
| GPS 권한 거부·실패·8초 초과·미지원·75곳 밖(40km) | 상황별 문구 + "위 ‘A 동네’에서 직접 고르세요" | `UIState.line(geoStatus, "gps-denied|gps-unavailable|gps-timeout|gps-unsupported|gps-outside", …)` · `navigator.geolocation` |
| 없는 대진 주소(`?industry=services-beauty-hair&a=seoul-seongbuk&b=seoul-seongbuk`) | 빈 상태 상자 | `UIState` |
| 404 | `docs/404.html` — 오디션 보드·대표 판정서 6개·동네/업종 도감 링크 | 정적 |

브라우저 실측(2026-12-28~29): 잘못된 URL → `notfound` 상자, 검색 `zzzz` → `empty`, `미용` → 결과, 기본 → `ok`(8/8). `빠진 질문 문장 복사` 클릭 → 버튼 "복사됨 — 붙여넣기".

## 5. 자동 갱신 · 출처 · 데이터 정합성

| 항목 | 내용 |
|---|---|
| 자동 갱신 | `.github/workflows/weekly.yml` — **매주 월 06:00 KST** (cron `0 21 * * 0`): `/runs` 확인 → `fetch.py` → `build.py` → 커밋·푸시(빌드 뒤 `verify_site.py`를 돌려 `docs/validation.json` 갱신). 시크릿 `GENRANK_API_KEY` 없으면 실패 없이 건너뜀 |
| GenRank.com | **출처: GenRank.com** — API v2 응답을 `data/raw/`·`data/snapshot/<week>/`·`data/raw/q_*.json`(질문 원문 17쌍)에 저장, 런타임 API 호출 0, 키는 GitHub Secrets에만 |
| 인구 | **행정안전부 주민등록 인구통계 2026-11-30(2026년 11월 말일) 기준** · https://jumin.mois.go.kr/statMonth.do · 전국 51,064,455명 · 전국 기준선 **7.03개/10만 명** · `data/population.json` · 원문 `data/raw/mois_population_2026-11.csv` · 계산표 `docs/data/population.json` · 위치 좌표 OpenStreetMap Nominatim (ODbL) |
| 공식 | 밀도 = (동네의 지역 지수 `leaves` 개수 ÷ 주민등록 인구) × 100,000 · 인구 차이 비율 = (큰 인구 − 작은 인구) ÷ 큰 인구 × 100 (판정서·역전·빈칸 모두 같은 분모) · 역전 쌍 조건: 인구비 ≤1.05 & 밀도비 ≥4 · 이상 빈칸 조건: 업종 보급 ≥60곳 & 그 동네에 없음 |
| 정합성 점검 | `docs/status.json` **8/8** — 동네 75 · 업종 91 · 쌍 합계 3,591(= 발행 3,590 + 미통과 1) · 인구 75곳·좌표 75곳 · 측정 완료(2026-53주, `/runs` 문항 3,612) · 직전 스냅샷 비교(52→53주) · 수집 오류 없음 · **오디션 대표 대진 13건 4라운드 9점 계산 · 질문 원문 17쌍 · 기본 대진 성북 vs 목동 = B 승 0 : 8** |
| 정적 검증 | `scripts/verify_site.py` → `docs/validation.json` `ok: true` — HTML 183장 · OG 182장 · sitemap 182 URL · canonical 183 · meta description 183 · 내부 링크 32,383개 누락 0 · 키 노출(`grk_`) 0 · `NaN` 0 · 미치환 템플릿 0 · GenRank 딥링크 30,398개(고유 7,369) 불일치 0 · design_scan 전부 0 |

## 6. 실행 방법 · 구조

```
genrank-unasked/
├─ scripts/
│  ├─ fetch.py        # GenRank API v2 수집(원문 data/raw/ · 스냅샷 · 질문 원문 17쌍) — 키는 env GENRANK_API_KEY
│  ├─ build.py        # 정적 빌더: 홈·동네 75·업종 91·매치업 13·매트릭스·방법론·404 + sitemap + OG
│  ├─ audition.py     # 4라운드 9점 judge_core · 역전/빈칸/주간반전 · featured · 제안 문장 조사(josa)
│  ├─ verify_site.py  # 키/NaN/템플릿/내부링크/딥링크 구조/장식 스캔 → docs/validation.json
│  ├─ build_population.py  # 행안부 CSV → data/population.json
│  └─ model.py · charts.py · og.py · fonts.py · check_new_week.py
├─ templates/  base.html · _board.html · index.html · matchup.html · region.html · industry.html · matrix.html · methodology.html · 404.html
├─ src/        app.js (Audition·UIState·Canvas 영수증·워치리스트·.ics·검색) · style.css (평면 편집 디자인 · 상단 토큰 주석)
├─ data/       snapshot/2026-12-20 · 2026-12-27/ · raw/q_*.json(17) · featured.json · population.json · raw/mois_population_2026-11.csv
└─ docs/       빌드 산출물(GitHub Pages 루트): index.html · m/13 · r/75 · u/91 · matrix · methodology · 404 · og/182 · data/audition.json · data/week-diff.json · data/population.json · status.json · validation.json · sitemap.xml · robots.txt · assets/ · screenshots/4
```

- 빌드: `scripts/fetch.py` → `data/` → `scripts/build.py` → `docs/` (183 HTML, 19MB) → `scripts/verify_site.py` → `docs/validation.json`.
- 검색 노출: 182 URL sitemap(`/`, `/r/75`, `/u/91`, `/m/13`, matrix, methodology), 전 페이지 canonical·OG(Twitter card 포함)·JSON-LD, `robots.txt`, OG 이미지 182장(홈·동네·업종·매치업 카드 13종).
- JS는 `app.js?v=<해시>`로 캐시 무효화, 서버 런타임 없음(정적).

## 7. QA 기록 (2026-12-28~29, v5 배포 후)

| 항목 | 결과 |
|---|---|
| 정적 검증 | `verify_site.py` ok — 위 §5 표 (183 HTML · 내부 링크 누락 0 · 키 0 · NaN 0 · 딥링크 불일치 0 · 장식 0) |
| 배포 | `https://adqwzx.github.io/unasked-neighborhood/` HTTP 200 (홈 180,141 bytes), `docs/data/audition.json` 200 |
| 첫 화면 기본 판정 | 미용실 · 성북 vs 목동 → **B 승 0 : 8**, `NO. 20261227-03-75x48`, 다음에 할 일 `성북 미용실 추천해 줘` · `#next-propose` → `https://www.genrank.com/ko-kr/proposals` · `#next-reversal` → `#reversal` |
| 선택 변경 | 업종·A·B 변경 → 주소 `?industry=…&a=…&b=…` 갱신, 판정·티켓·딥링크·다음에 할 일 재계산. 비뇨의학과 산본 vs 상무지구 → **A 승 4 : 0**(`NO. 20261227-17-51x57`) |
| 자리 바꾸기 | 목동 vs 성북 → **A 승 8 : 0**, `NO. 20261227-03-48x75`, 도장 A, 다음에 할 일 "B 성북에는 … 질문이 없습니다" + `성북 미용실 추천해 줘` |
| 역전 대진 하나 뽑기 | 성북 vs 구미 → **B 승 0 : 8**, `NO. 20261227-03-75x21` |
| 빠진 질문 문장 복사 | 클릭 → 버튼 "복사됨 — 붙여넣기" (클립보드 쓰기 성공) |
| 영수증 PNG | 클릭 → `downloads/sangkwon-audition-services-beauty-hair-seoul-seongbuk-vs-seoul-yangcheon-3.png` (415,008 bytes, 1080×1920) 생성·확인 → `docs/screenshots/v5_06_receipt_png.png` |
| 캘린더 .ics | 클릭 → `downloads/sangkwon-audition-weekly.ics` (851 bytes), 버튼 "내려받음 — .ics 파일 열기" |
| 워치리스트 | 담기 → "저장: 2026-53주 · B 승 · 12/28 07:49 · 판정 그대로" / 새로고침 뒤에도 유지 |
| 모바일 390px | README 상단 표 — 9쪽 `scrollWidth == clientWidth == 375`, 가로 넘침 0, 최소 터치 44px, 보드 시작 792px(홈)·468px(판정서), 다음에 할 일 2,222px·1,898px |
| 오류 상태 | `?industry=zzz&a=abc&b=qqq` → `notfound` 안내, 검색 `zzzz` → `empty`, A=B → `empty` |
| 딥링크 | `/ko-kr/q/services-beauty-hair--seoul-yangcheon` 브라우저 200·제목 일치, 구조 30,398링크 불일치 0 |

## 8. 데이터 출처 · 라이선스

- **출처: GenRank.com** — 지역 지수 2026-53주(week_start 2026-12-27), 방법론 v7.2, API v2. 질문 원문 17쌍은 `/categories/{key}/questions?region_id={slug}` 응답을 그대로 인용.
- **행정안전부 주민등록 인구통계** 2026-11-30 기준 (jumin.mois.go.kr, 공공 통계).
- 위치 좌표 © OpenStreetMap contributors (Nominatim, ODbL 1.0). 글꼴 Noto Serif KR · Noto Sans KR (SIL OFL 1.1). 코드 MIT.
- 이 도구는 AI 추천 순위·질문 문장이 아니라 "AI가 어느 동네에 무엇을 묻고 있는가"의 측정값을 비교한다. 투자·계약 권유가 아니며, 판정은 스냅샷 시점의 GenRank.com 지역 지수와 행안부 인구로 계산한 규칙 결과다.

## 9. 만든 사람 · AI 사용 범위

- 기획·검수·제출: **하재언** (참가번호 0755). 구현: AI 어시스턴트 Pickle(Anthropic Claude 기반) — 수집·빌드·판정 함수·템플릿·CSS·JS·영수증 Canvas·README 초안. 시연 영상: v5 「상권 오디션」 61초 시연 영상 — https://youtu.be/Se8AccGQnGs (YouTube 공개, 1920×1080 · 13.8MB · AI 음성 나레이션).
