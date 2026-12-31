# 상권 오디션 — 간판 걸기 전날, 두 동네 1:1 AI 질문 승부

**계약 도장을 찍기 전날 1인 매장 사장님이, 후보 동네 A와 옆 동네 B를 같은 업종으로 1:1 맞대결시켜 GenRank.com 지역 지수(2026-53주)와 행정안전부 주민등록 인구로 4라운드 9점 판정을 받고 감열지 영수증(PNG)으로 뽑아 드는 정적 웹 앱.** 업종·A·B를 고르면 도장·점수·4라운드 근거·일련번호·질문 원문·영수증이 그 자리에서 다시 계산된다.
- **배포(라이브)**: https://adqwzx.github.io/unasked-neighborhood/ (정적 원본 `docs/index.html`) · **저장소**: https://github.com/adqwzx/unasked-neighborhood · GenRank.com 개발 트랙 참가번호 **0755** · 시연 영상(v5 · 61초 · 1920×1080 · 공개): https://youtu.be/Se8AccGQnGs · 코드 MIT · **출처: GenRank.com** + 행정안전부 주민등록 인구통계(2026-11-30)
- **정적 페이지 200장** — 홈 `/` · 동네 `/r/{slug}/` 75 · 업종 `/u/{key}/` 91 · 대표 판정서 `/m/{key}/{a}-vs-{b}/` 13 · 질문 `/q/{key}--{slug}/` 17 · `/matrix/` · `/methodology/` · `404.html` · `sitemap.xml` 199 URL(199/199가 홈 첫 HTML의 크롤 가능한 `<a>` 링크) · `robots.txt` · JSON-LD · 숫자 옆 인라인 `GenRank 원문 ↗` 링크 **54개(보드 18개)** · 전체 GenRank.com 링크 30,829(고유 경로 7,369) 불일치 0

## 로컬 실행 (clone → 빌드 → 검증 → 열기)
```bash
git clone https://github.com/adqwzx/unasked-neighborhood.git && cd unasked-neighborhood
pip install -r requirements.txt
python3 scripts/build.py        # data/ → docs/ (정적 200 HTML · 18.8MB)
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
| 정적 빌드 | `python3 scripts/build.py` | `docs/` 200 HTML · OG 199장 · sitemap 199 URL · 18.8MB |
| 정적 검증 | `python3 scripts/verify_site.py` | `docs/validation.json` **`ok: true`** — 키 0 · NaN 0 · 미치환 템플릿 0 · 내부 링크 33,063 누락 0 · GenRank 딥링크 30,829 불일치 0 · `design_scan` 전부 0 · 인라인 `.gr-in` 54(보드 18) · 질문 페이지 17 |
| 새 측정 주 수집 | `GENRANK_API_KEY=... python3 scripts/fetch.py` | `data/raw/` · `data/snapshot/<week_start>/` 갱신 |
| 인구 JSON 재생성 | `python3 scripts/build_population.py` | 행안부 CSV → `data/population.json` 75곳 |

## 대표 화면 — 실제 배포본 캡처 (2026-12-31, 1280×800 · 390×844)

| 1280×800 · 첫 화면 (한 줄 훅 → 역전 TOP 5 한 줄 → 선택 3칸 → [B 승] 도장·점수) | 1280×800 · 역전 TOP 5 한눈 비교 카드 (질문 밀도 막대 + 숫자 옆 원문 링크) |
|---|---|
| <img src="docs/screenshots/v7_01_home_desktop.png" width="560" alt="1280×800 첫 화면: 간판 걸 동네 1:1 맞대결, 역전 TOP 5 한 줄, 업종·A·B 선택 3칸, B 승 도장과 성북 0 : 8 목동"> | <img src="docs/screenshots/v7_07_reversal_desktop.png" width="560" alt="역전 대진 TOP 5 한눈 비교 카드 — 구미 15.15개 vs 성북 0.95개 막대와 원문 링크"> |

| 1280×800 · 접힌 3초 블라인드 예측 펼침 → 반전 판정 | 390×844 · 첫 화면 | 390×844 · 도장·점수 | 390×844 · 역전 비교 카드 |
|---|---|---|---|
| <img src="docs/screenshots/v7_04_blind_flip_desktop.png" width="420" alt="3초 블라인드 예측 펼침: 성북을 고르면 반전 — 내 직감이 뒤집혔다"> | <img src="docs/screenshots/v7_m1_home_390.png" width="148" alt="390×844 첫 화면"> | <img src="docs/screenshots/v7_m2_verdict_390.png" width="148" alt="390×844 B 승 도장과 점수"> | <img src="docs/screenshots/v7_m3_reversal_390.png" width="148" alt="390×844 역전 비교 카드"> |

## 디자인 시스템 명세 — 코드 `src/style.css` (배포 `docs/assets/style.css`)

| 항목 | 값 | 근거 |
|---|---|---|
| 글꼴 스택 | 제목 `--serif: "Noto Serif KR", "Nanum Myeongjo", "AppleMyungjo", serif` (900/700) · 본문 `--sans: "Noto Sans KR", -apple-system, "Malgun Gothic", "Apple SD Gothic Neo", sans-serif` (400/500/700) — 셀프호스트 woff2 5종 subset | `src/style.css` 17~26행 `@font-face`·`:root` |
| 활자 위계 | hero `clamp(1.85rem → 3.2rem)` / 섹션 `clamp(1.32rem → 1.9rem)` / 본문 16px·행간 1.72 (`word-break: keep-all`, `tabular-nums`) / kicker 0.76rem 자간 0.12em | 28~40행, 76~86행 |
| 색 팔레트 (대비) | `--paper #f3efe4` 종이 · `--paper-deep #e8e1cd` · `--ink #16150f` 15.9:1 · `--ink-2 #3d3a2c` 9.9:1 · `--ink-3 #6d6956` 4.8:1 · `--hair #c8c1ac` 괘선 · **`--verm #bf3625` 붉은 잉크 1색(도장·강조·역전 막대만)** | `:root` 28~37행 |
| 여백·간격 토큰 | 좌우 20px(모바일 14px) · `--max 1180px` · `--read 880px` · 세로 리듬 4/8/12/14/20/40/56px · `border-radius: 0` 전면 | 33~34행, 77~81행 |
| 괘선·테두리 | 3px 이중선(`.board`) · 2px 실선(`.fold` 윗선) · 1px `--hair` · 점선 감열지 줄(`1px dashed`) · `border-radius: 0` | 80~82, 188~214, 356~400행 |
| 접힌 2차 섹션 | `<details class="fold">` — `summary` 최소 높이 48px, 오른쪽에 `펼치기 ＋`/`접기 －`, `[open]`이면 `--hair` 구분선 | `.fold` 규칙(v7) |
| 역전 한눈 비교 | `.rev-cmp` 2열(모바일 1열) · `.rc2-bar` 8px 잉크 막대(높은 쪽 100% · 낮은 쪽 비율만큼 `--verm`) | `.rev-*`·`.rc2-*`(v7) |
| 모바일 규칙 | `@media (max-width: 640px)`: `masthead-in` 10px 14px · `.mast-nav` 가로 스크롤(링크 44px) · `.hero-title` 1.52rem · `.board-form` 1열·select 44px · `.ticket` 세로 적층(VS 띠) · `.round-cells` 1열 · `.blind-btn` 60px · `.fold-t` 100% 폭 · `.rev-cmp` 1열 · 버튼 44px | 473~560행 |
| 흔한 AI 디자인 배제 | **그라데이션 0 · `box-shadow` 0 · 왼쪽 색 띠(`border-left` ≥2px) 0 · 이모지 0 · 펄스/점멸 키프레임 0 · 유리/블러 0 · 같은 숫자 상자 격자 없음** — 위계는 괘선과 활자 크기·기울어진 붉은 도장 하나로만 | `scripts/verify_site.py` `design_scan` → `docs/validation.json` 전부 0 |

## v7 첫 화면 — 한 줄 훅 → 역전 TOP 5 한 줄 → 1:1 승부 보드 (6차 사용자③·독창성 회복)

6차 심사평 *"첫 화면에 블라인드 예측과 보드, 재심 대시보드가 많아 바로 쓰기보다 설명이 먼저 읽힌다."* 에 대한 응답. 첫 화면(`/`)은 이제 네 가지 순서로만 읽힌다.

1. **한 줄 훅** — kicker(`상가 계약 도장 전날 · 1인 매장 사장님 · GenRank.com 지역 지수 2026-53주 · 2026-12-27 측정`) + h1 `간판 걸 동네, 같은 업종으로 1:1 맞대결` + 두 줄 설명(4라운드 9점·고르면 바로 다시 계산).
2. **역전 TOP 5 한 줄** `.rev-strip` — `01 성북 vs 구미 15.9배 · 02 성북 vs 송도 14.4배 · 03 도봉 vs 춘천 12.8배 · 04 성북 vs 목동 10.0배 · 05 중랑 vs 원주 9.7배` (인구 ±5% 안, 질문 밀도 차). 모두 실제 `data/snapshot/2026-12-27/snapshot.json` + `data/population.json` 계산값이고 `#reversal` 카드로 이어진다.
3. **`#board` 1:1 상권 오디션 보드** — `1 업종 — 차릴 가게` · `2 A 동네 — 계약하려는 자리` · `3 B 동네 — 맞붙일 옆 동네` + `A와 B 자리 바꾸기`·`내 위치를 A로`·`역전 대진 하나 뽑기`. 고르는 순간 `#board-out`이 다시 렌더된다: **`[B 승]` 도장 + `성북 0 : 8 목동` + 한 줄 이유 + 같은 인구 조건 + 숫자 출처(인라인 원문 링크)** → 그 아래 티켓 2장 → 4라운드 근거 → 질문 원문 → `#next-do` 「다음에 할 일」.
4. 그 밖의 블라인드 예측·주간 재심사 대시보드는 **접힌 `<details>` 2차 섹션**으로 내려 첫 화면을 차지하지 않는다.

- 판정서 안부 순서(v7): `board-top`(판정서 머리·NO.) → `judgement`(도장·점수·이유·출처) → `ticket`(A/B 티켓) → `rounds`(4라운드) → `receipt-lines`(질문 원문·발행 기준) → `next-do` → `fo-src`. 정적 템플릿(`templates/_board.html`)과 JS 렌더(`src/app.js` `boardHTML`)가 같은 순서를 쓰고, 첫 HTML에는 기본 대진(미용실 · 성북 vs 목동, B 승 0 : 8)의 판정·수치가 그대로 들어 있어 스크립트 없이도 읽힌다.
- 첫 스크롤(1280×800)에서 `judgement` 도장·점수가 화면 안에 들어온다 — 실측은 아래 QA 표.

## 접힌 2차 섹션 — 3초 블라인드 예측 `#blind` · 주간 재심사 대시보드 `#recheck`

둘 다 삭제하지 않고 `<details class="fold">`로 접어 두었다. 상단 메뉴(`3초 예측`·`주간 재심`)·역전 카드의 `3초 블라인드로 풀기`처럼 `#blind`/`#recheck` 해시로 들어오면 `src/app.js` `hashFold()`가 자동으로 펼치고, `summary`에는 한 줄 요약이 보인다.

- **`#blind` 3초 블라인드 예측** — `미용실 AI 질문이 더 많은 동네는? 주민 수 차이 0.3%(1,159명)` · `[A · 왼쪽 성북]` `[B · 오른쪽 목동]` 중 누르면 실제 스냅샷 데이터로 `반전 — 내 직감이 뒤집혔다 · 내 예측 A 성북 → 도장은 B 목동 — 성북 0 : 8 목동` 또는 `적중 — 내 직감이 맞혔다`. 성적은 `localStorage["sangkwon.blind.v1"]`, `[다음 블라인드 대결 →]`은 역전 TOP 5 쌍으로 전환, `[직감 결과 문구 복사]`는 공유 문구를 클립보드로. summary(`#blind-sum`)는 고른 대진·결과에 맞춰 바뀐다.
- **`#recheck` 주간 재심사 대시보드** — summary에 이번 주 재심 수치(`2026-52주 → 2026-53주 · 새로 문 연 질문 265쌍 · 발행 기준 통과 3,326 → 3,590쌍 (+264) · 판정이 뒤집힌 대진 51개 · 매주 월 06:00 KST 자동 재심`)가 보이고, 펼치면 **계약 D-Day 체크리스트**(`#dday-date` → `계약 D-6일 · 그 전 주간 재심 1회`, 5단계 체크 `sangkwon.checklist.v1`·`sangkwon.dday.v1`) · **내 워치리스트**(`sangkwon.watch.v1`: 저장 때 판정 vs 지금 판정, 뒤집힘 맨 위) · **기준선 스냅샷 비교표**(2026-52주 → 2026-53주 상위 8대진, 산본×비뇨의학과 B 승 3:5 → A 승 4:0 뒤집힘 외 7건 그대로) · **원클릭 `.ics`**(다음 갱신 2027-01-04 (월) 06:00 KST)가 이어진다.

## 숫자 옆 인라인 GenRank 원문 링크

정적 HTML(`templates/_board.html`)과 동적 JS(`src/app.js` `Audition.boardHTML`) **양쪽 모두** 동네·업종·질문 수·점수가 표시되는 바로 옆에 실제 작동하는 `<a class="gr-in" href="https://www.genrank.com/..." target="_blank" rel="noopener">… 원문 ↗</a>`를 단다. 하단 모음으로 미루지 않는다.
- 홈 첫 HTML 인라인 `.gr-in` 링크 **54개** (보드 안 18개: 판정 숫자 출처 4개·티켓 A·B 지역 지수 2개·라운드 1~4 각 칸 8개·질문 원문 줄 4개) + 블라인드 정답 수치 3개 + 역전 5행×3 + 사각지대 6행×3.
- 예시 URL — `성북 지역 지수 원문 ↗` → `https://www.genrank.com/ko-kr/r/seoul-seongbuk` · `목동 지역 지수 원문 ↗` → `https://www.genrank.com/ko-kr/r/seoul-yangcheon` · `미용실 업종 지수 원문 ↗` → `https://www.genrank.com/ko-kr/c/services-beauty-hair` · `질문 원문 ↗` → `https://www.genrank.com/ko-kr/q/services-beauty-hair--seoul-yangcheon` · `모든 동네·업종 결과` `/ko-kr/c/{key}/r/{slug}` · `질문 제안` `/ko-kr/proposals`.
- 구조 검증(`docs/validation.json`): GenRank.com 링크 **30,829개 · 고유 경로 7,369개** 불일치 0 (동네 75 · 업종 91 · (업종,동네) 3,591 · 질문 3,591).

## 모바일 390px · 데스크톱 1280×800 실측 (Chrome iframe 하네스, 2026-12-31)

| 페이지 | viewport | scrollWidth | clientWidth | 가로 넘침 | 조작 컨트롤 최소 높이 |
|---|---|---|---|---|---|
| `/` (기본 미용실 · 성북 vs 목동) · `/#reversal` · `/#recheck` · 접힌 두 섹션 모두 펼침 | 390 | 375 | 375 | **0** | 버튼·셀렉트·링크 **44px** · `summary` 48px |
| `/m/services-beauty-hair/seoul-seongbuk-vs-seoul-yangcheon/` · `/q/services-beauty-hair--seoul-yangcheon/` | 390 | 375 | 375 | 0 | 44px |
| `/r/seoul-seongbuk/` · `/u/services-beauty-hair/` · `/methodology/` · `/matrix/` · `404.html` | 390 | 375 | 375 | 0 | 44px |
| `/` | 1280 | 1265 | 1265 | 0 | 데스크톱(포인터) — 44px 규칙은 `@media (max-width: 640px)` |

- 390×844 iframe 하네스 12쪽(홈 · `#reversal` · `#recheck` · 매치업 · 질문 · 동네 · 업종 · 방법론 · 매트릭스 · 404 + 홈의 접힌 두 섹션을 모두 펼친 상태) 모두 `scrollWidth == clientWidth == 375`, **가로 넘침 0**. 넘치는 자식은 ① 상단 메뉴 `.mast-nav` ② `/matrix/` 91×75 표 `.mx-wrap` 뿐이고 둘 다 `overflow-x:auto` 안이다.
- 1280×800 첫 스크롤: hero 훅 → `.rev-strip`(한 줄) → 선택 3칸 → `judgement`(`B 승` 도장 · `성북 0 : 8 목동` · 한 줄 이유 · 같은 인구 조건 · 숫자 출처 4링크) → `ticket` 시작. 하네스 실측 판정 블록 하단 **784px** (viewport 800px) — 첫 스크롤 안에 판정 도장·점수까지 들어온다.
- 캡처: `docs/screenshots/v7_*.png` 12장 (1280×800 7장 · 390×844 5장).

---

## 1. 오디션 보드 — 선택 · 판정 규칙 · 다음에 할 일

### 선택 상자와 도구
① 업종 — 차릴 가게 · ② A 동네 — 계약하려는 자리 · ③ B 동네 — 맞붙일 옆 동네 + `A와 B 자리 바꾸기` · `내 위치를 A로` · `역전 대진 하나 뽑기` + 판정서 도구 `영수증 이미지 저장 (PNG)` · `영수증 인쇄` · `결과 주소 복사` · `워치리스트에 담기`.

### 판정 규칙 — 4라운드 9점 (`scripts/audition.py` `judge_core` ↔ `src/app.js` `Audition.judge`)

| 라운드 | 잣대 | 점수 | 이기는 쪽 |
|---|---|---|---|
| 1 공개 질문 | 그 동네에 이 업종 질문이 공개됐나 | **5** | 발행 기준 통과 > 공개 전(발행 기준 미통과) > 없음 |
| 2 주민 10만 명당 질문 밀도 | (지역 지수 업종 수 ÷ 주민등록 인구) × 100,000 | **2** | 높은 쪽 |
| 3 전체 질문 업종 수 | 동네의 지역 지수 `leaves` 개수 | **1** | 많은 쪽 |
| 4 이번 주 새로 열림 | 지난주 스냅샷 대비 공개 상태가 올라갔나 | **1** | 오른 쪽 (새로 열림 > 변동 없음 > 공개 중단) |

동점 라운드는 양쪽 0점. 합계 9점이 높은 쪽이 승, 같으면 무승부. 합계 1점 차 이내는 `close_call`. 같은 인구 조건(±5% 안)이면 판정서에 "같은 인구 조건 — A 420,278명 vs B 419,119명 · 차이 1,159명(0.3%)" 줄이 붙는다. 판정서 일련번호 `NO.` = `측정일 YYYYMMDD - 업종 순번(2자리) - A 동네 번호(2자리) × B 동네 번호(2자리)` (동네 번호 = 밀도 순 번호 `o`). 예: 기본 대진 `NO. 20261227-03-75x48`.

### 다음에 할 일 — 판정·영수증으로 끝나지 않는다

판정서·영수증(`#board-out`) 안, 질문 원문 줄 바로 아래에 `#next-do`가 **항상** 렌더된다. 안내 문장과 제안 문장(`#draft-text`)은 고른 업종·동네에 따라 다시 계산된다.

| 버튼 | id | 동작 | 링크·함수 |
|---|---|---|---|
| `빠진 질문 문장 복사` | `#next-copy` | `성북 미용실 추천해 줘` 같은 제안 문장을 클립보드로 (`data-copy="#draft-text"`) | `copyText()` · `flash()` |
| `GenRank.com에 이 동네 질문 제안하기 →` | `#next-propose` | GenRank.com 질문 제안 페이지 새 탭 | `https://www.genrank.com/ko-kr/proposals` |
| `다른 역전 대진 바로 보기 →` | `#next-reversal` | 03 역전 대진으로 이동(판정서 페이지에선 `../../../#reversal`) | `{{ v.root }}#reversal` |

### 선택이 바뀌면 그 자리에서 다시 계산되는 것

| 바뀌는 것 | 코드 위치 |
|---|---|
| **도장·점수·이유·숫자 출처(인라인 원문 링크)·티켓 2장 · 4라운드 점수 · 질문 원문 · 다음에 할 일** | `Audition.boardHTML(j)` (`src/app.js`) · `templates/_board.html` macro `board` |
| `#board-out` 의 `data-verdict` `data-key` `data-a` `data-b` `data-serial` | `renderBoard()` |
| 블라인드 질문·버튼 이름·정답 상자(reset → idle), 직감 성적, 공유 문구, summary `#blind-sum` | `blindSync()` · `blindRevealHTML()` (`src/app.js`) · `#blind` (`templates/index.html`) |
| 주소 `?industry=<업종 key>&a=<A slug>&b=<B slug>` | `updateUrl()` · `paramsOf()` |
| 영수증 PNG 1080×1920 | `drawReceiptCanvas(j)` |
| 워치리스트 · 재심사 대시보드 | `watchList()` · `updateWatchUI()` · `renderWatchList()` |

### Before / After 테스트 케이스 (2026-12-28~31 브라우저·Python 실측)

| 입력 (업종 · A vs B) | 판정 | 점수 | 라운드 | 일련번호 | 블라인드 결과(예측→실제) |
|---|---|---|---|---|---|
| 기본: 미용실 · 성북 vs 목동 | **B 승** | 0 : 8 | B+5, B+2, B+1, 무 | `20261227-03-75x48` | A 성북 예측 → **반전**, B 목동 예측 → 적중 |
| `A와 B 자리 바꾸기` → 미용실 · 목동 vs 성북 | **A 승** | 8 : 0 | A+5, A+2, A+1, 무 | `20261227-03-48x75` | — |
| `다음 블라인드 대결` → 미용실 · 성북 vs 구미 | **B 승** | 0 : 8 | B+5, B+2, B+1, 무 | `20261227-03-75x21` | B 구미 예측 → 적중 (15.9배) |
| 비뇨의학과 · 산본 vs 상무지구 | **A 승** | 4 : 0 | 무, A+2, A+1, A+1 | `20261227-17-51x57` | — |
| 미용실 · 서초 vs 강남 | **B 승** | 0 : 3 | 무, B+2, B+1, 무 | — | — |
| A = B (같은 동네) | 판정 없음 | — | — | — | `UIState.fill(…, "empty", "A와 B에 같은 동네가 골라졌습니다.")` |
| `?industry=zzz&a=abc&b=qqq` | 오류 안내 | — | — | — | `UIState.fill(…, "notfound", "주소에 있는 …를 찾을 수 없습니다.")` |

### 결과물 — 감열지 영수증 (PNG · 인쇄)

`영수증 이미지 저장 (PNG)` → Canvas 1080×1920, 파일명 `sangkwon-audition-<업종key>-<A>-vs-<B>.png` (415,008 bytes 실측). 종이 한 장에 머리글·`NO.`·티켓 2장·4라운드 줄·큰 점수 + 붉은 `B 승` 도장·한 줄 이유·같은 인구 조건·질문 원문·**다음 할 일 — genrank.com/ko-kr/proposals 에 이 문장을 제안**·다음 갱신·영수증 주소. `영수증 인쇄`는 `@media print`로 판정서만 인쇄.

### 재방문 루프 — 주간 재심사 대시보드 `#recheck` + 매주 월 06:00 KST 재심

1. **계약 D-Day 체크리스트** — 날짜 입력 → `D-n일`·그 전 재심 횟수, 5단계 체크(`sangkwon.checklist.v1`, `sangkwon.dday.v1`).
2. **내 워치리스트 — 저장 때 판정 vs 지금 판정** — `sangkwon.watch.v1`, 저장 당시 승패·점수와 현재 비교, 뒤집힘 맨 위.
3. **기준선 스냅샷 비교표** — 2026-52주 → 2026-53주 상위 8대진 (산본×비뇨의학과 B 승 3:5 → A 승 4:0 뒤집힘 외 7건 그대로).
4. **다음 갱신 캘린더 (.ics)** — `sangkwon-audition-weekly.ics`, 다음 갱신 `2027-01-04 (월) 06:00 KST`.
5. **자동 갱신** — `.github/workflows/weekly.yml` 매주 월 06:00 KST: `/runs` 확인 → `fetch.py` → `build.py` → 커밋.

---

## 2. 이 도구로만 즉시 뽑히는 발견 (전부 실제 데이터·2026-53주)

### ③ 역전 대진 TOP 5 — 인구가 같은데 AI는 한쪽만 부른다 (홈 03, 첫 화면 `.rev-strip`에도 한 줄 요약)
주민등록 인구 ±5% 안의 두 동네 가운데 **질문 밀도가 4배 이상** 차이 나는 쌍(상위 8쌍 `docs/data/audition.json` `reversal_pairs_top`). v7에서 한눈 비교 카드(`.rev-cmp`)로 다시 그렸다 — 두 동네의 질문 밀도를 막대로 나란히 놓고, 숫자 바로 옆에 `GenRank 원문 ↗` 링크.

| 순위 | 두 동네 | 밀도 차 | 인구 | 질문·밀도(원문은 숫자 옆 인라인 링크) |
|---|---|---|---|---|
| 01 | 성북 vs 구미 | **15.9배** | 402,750 vs 420,278명 (차 17,528명 · 4.2%) | 구미 61개 15.15개 vs 성북 4개 0.95개 |
| 02 | 성북 vs 송도 | 14.4배 | 410,657 vs 420,278명 (2.3%) | 송도 56개 13.64개 vs 성북 4개 0.95개 |
| 03 | 도봉 vs 춘천 | 12.8배 | 284,719 vs 297,061명 (4.2%) | 춘천 61개 21.42개 vs 도봉 5개 1.68개 |
| 04 | 성북 vs 목동 | 10.0배 | 419,119 vs 420,278명 (**차 1,159명 · 0.3%**) | 목동 40개 9.54개 vs 성북 4개 0.95개 |
| 05 | 중랑 vs 원주 | 9.7배 | 366,183 vs 377,237명 (2.9%) | 원주 66개 18.02개 vs 중랑 7개 1.86개 |

계산 원문 — `data/audition.json` · `data/population.json` · `data/snapshot/2026-12-27/snapshot.json`(GenRank 응답 원문, GitHub 링크를 홈 03 노트에 인라인) · `data/raw/mois_population_2026-11.csv`(행안부 인구 원문).

### ④ 측정 사각지대 — 75곳 중 73곳이 묻는데 한 동네만 없다 (홈 04)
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
52주 → 53주 스냅샷 diff. 새로 문 연 265쌍 가운데 **비뇨의학과 1곳(군포시 산본)**이 이번 주 유일한 의료 업종 신규 개장이고, 이것이 **51개 대진의 승패를 뒤집었다**. 닫힌 1쌍은 포항 산후조리원 및 산후도우미. 원문 `docs/data/week-diff.json`.

### ⑤ 대표 판정서 13장 (홈 06) · 질문 페이지 17장 (홈 07 `#questions`)
- `/m/{업종key}/{a}-vs-{b}/` 정적 판정서 13장(같은 인구 역전 5 · 이상 빈칸 5 · 이번 주 반전 1 · 둘 다 있음 2). 예: `/m/services-beauty-hair/seoul-seongbuk-vs-seoul-yangcheon/`, `/m/services-health-urology/gg-gunpo-vs-gwangju-sangmu/`.
- `/q/{key}--{slug}/` 정적 질문 페이지 17장 — GenRank.com 질문 원문 문장(`‘목동 미용실 추천해 줘’` 등)마다 따로 열리는 주소. 동의 모델·응답 이름·발행 기준·GenRank 질문 원문 링크·"질문이 없는 동네와 1:1로 세워 보기" 보드 링크. 예: `/q/services-beauty-hair--seoul-yangcheon/`.
- 도감: 동네 `/r/{slug}/` 75 · 업종 `/u/{key}/` 91. 각 줄 옆 `GenRank` 링크는 `/ko-kr/r/{slug}`, `/ko-kr/c/{key}`.

---

## 3. GenRank.com 연결 — 숫자 옆 인라인 링크 + 하단 원문 모음

| 링크 | 주소 | 붙는 곳 |
|---|---|---|
| 동네 지역 지수 | `https://www.genrank.com/ko-kr/r/{slug}` | **판정 숫자 출처 인라인** · 티켓의 밀도 숫자 옆 · 라운드 2~4 각 칸 · 블라인드 정답 수치 · 역전 비교 카드 두 동네 · 역전/사각지대 각 숫자 옆 · 대표 판정서 카드 · 도감 75곳 |
| 업종 지수 | `https://www.genrank.com/ko-kr/c/{key}` | **판정서 머리글·숫자 출처 인라인** · 역전 비교 카드 대표 업종 · 블라인드·사각지대 인라인 · 도감 91개(+ 분야 14개) |
| 동네별 업종 결과 | `https://www.genrank.com/ko-kr/c/{key}/r/{slug}` | 라운드 1 칸(공개 전 쌍) · 질문 줄 · `#fo-src` |
| 질문 원문 | `https://www.genrank.com/ko-kr/q/{key}--{slug}` | 라운드 1 칸(발행 기준 통과 동네) · 질문 줄 · 질문 페이지 17장 |
| 질문 제안 | `https://www.genrank.com/ko-kr/proposals` | `#next-propose` 버튼 · 판정서 제안 칸 · 재심 체크리스트 3단계 · 푸터 |

- **실제 열어 확인(2026-12-28, 원격 Chrome)**: `https://www.genrank.com/ko-kr/q/services-beauty-hair--seoul-yangcheon` → HTTP 200, 제목 `목동 미용실 추천해 줘 | GenRank.com`. (이 작업 환경의 curl은 Vercel 보안 검문에 403/429라 브라우저로 확인.)
- **구조 검증(자동, `scripts/verify_site.py` → `docs/validation.json`)**: GenRank.com 링크 **30,829개 · 고유 경로 7,369개** — ① 동네 75 ② 업종 91(+분야 14) ③ (업종,동네) 쌍 3,591 ④ 질문 3,591 모두 스냅샷과 일치(불일치 0). 첫 HTML 인라인 `.gr-in` 54개.

## 4. 상태 · 빈 결과 · 오류 처리 (`src/app.js`의 `UIState`, `data-state`)

| 상황 | 화면에 보이는 것 | 처리 |
|---|---|---|
| 정상 ↔ 지연·실패 | 정상 띠 "데이터 상태 정상 · 2026-53주 스냅샷(2026-12-27 측정) · 항목 8/8 통과" / 1.5초 "느리다", 4초에 끊고 "4초 넘게 응답 없음 [다시 확인]" / 실패 시 붉은 띠 | `docs/status.json` · `AbortController`+타이머 |
| 잘못된 URL `?industry=zzz&a=abc&b=qqq` | "주소에 있는 업종 ‘zzz’·동네 ‘abc’·동네 ‘qqq’를 찾을 수 없습니다." + 기본 대진으로 되돌리기 | `UIState.fill(notice, "notfound", …)` |
| A = B 같은 동네 | "A와 B에 같은 동네가 골라졌습니다." | `UIState.fill(notice, "empty", …)` |
| 검색 빈 결과·한 글자 | "‘zzzz’와 맞는 동네·업종이 없습니다…" / "한 글자로는 찾기 어렵습니다." | `UIState.panelHTML("empty", …)` |
| GPS 권한 거부·실패·8초 초과·미지원·75곳 밖(40km) | 상황별 문구 + "위 ‘A 동네’에서 직접 고르세요" | `UIState.line(geoStatus, "gps-denied\|…", …)` |
| 블라인드 미선택(idle) | 정답 상자 숨김 + 안내 한 줄 "고르는 순간 실제 판정이 열린다" | `#blind[data-state="idle"]` CSS |
| 워치리스트 저장 불가 | "이 브라우저에서는 저장(localStorage)이 막혀 있어…" | `watchListSave()` 실패 분기 |
| 404 | `docs/404.html` | 정적 |

## 5. 자동 갱신 · 출처 · 데이터 정합성

| 항목 | 내용 |
|---|---|
| 자동 갱신 | `.github/workflows/weekly.yml` — **매주 월 06:00 KST** (cron `0 21 * * 0`): `/runs` 확인 → `fetch.py` → `build.py` → 커밋·푸시. 시크릿 `GENRANK_API_KEY` 없으면 실패 없이 건너뜀 |
| GenRank.com | **출처: GenRank.com** — API v2 응답을 `data/raw/`·`data/snapshot/<week>/`·`data/raw/q_*.json`(질문 원문 17쌍)에 저장, 런타임 API 호출 0, 키는 GitHub Secrets에만 |
| 인구 | **행정안전부 주민등록 인구통계 2026-11-30 기준** · https://jumin.mois.go.kr/statMonth.do · 전국 51,064,455명 · 전국 기준선 **7.03개/10만 명** · `data/population.json` · 원문 `data/raw/mois_population_2026-11.csv` · 좌표 OpenStreetMap Nominatim (ODbL) |
| 공식 | 밀도 = (동네의 지역 지수 `leaves` 개수 ÷ 주민등록 인구) × 100,000 · 인구 차이 비율 = (큰 인구 − 작은 인구) ÷ 큰 인구 × 100 · 역전 쌍 조건: 인구비 ≤1.05 & 밀도비 ≥4 · 이상 빈칸 조건: 업종 보급 ≥60곳 & 그 동네에 없음 |
| 정합성 점검 | `docs/status.json` **8/8** — 동네 75 · 업종 91 · 쌍 3,591(= 발행 3,590 + 미통과 1) · 인구·좌표 75곳 · 측정 완료(2026-53주, `/runs` 3,612문항) · 직전 스냅샷 비교(52→53주) · 수집 오류 없음 · 오디션 대표 13건·질문 원문 17쌍·기본 대진 성북 vs 목동 = B 승 0 : 8 |
| 정적 검증 | `docs/validation.json` `ok: true` — HTML 200장 · OG 199장 · sitemap 199 URL(**199/199 홈에서 링크됨, sitemap 누락 HTML 0**) · canonical 200 · meta description 200 · 내부 링크 33,063개 누락 0 · `grk_` 0 · `NaN` 0 · 미치환 템플릿 0 · GenRank 딥링크 30,829 불일치 0 · design_scan 전부 0 · 질문 페이지 17 · 인라인 `.gr-in` 54(보드 18) |

## 6. 실행 방법 · 구조

```
genrank-unasked/
├─ scripts/
│  ├─ fetch.py        # GenRank API v2 수집(원문 data/raw/ · 스냅샷 · 질문 원문 17쌍) — 키는 env GENRANK_API_KEY
│  ├─ build.py        # 정적 빌더: 홈·동네 75·업종 91·매치업 13·질문 17·매트릭스·방법론·404 + sitemap + OG
│  ├─ audition.py     # 4라운드 9점 judge_core · 역전/빈칸/주간반전 · featured
│  ├─ verify_site.py  # 키/NaN/템플릿/내부링크/딥링크/장식 스캔 + sitemap 완전성·인라인 링크 수 → docs/validation.json
│  ├─ build_population.py  # 행안부 CSV → data/population.json
│  └─ model.py · charts.py · og.py · fonts.py · check_new_week.py
├─ templates/  base.html · _board.html · index.html · matchup.html · question.html · region.html · industry.html · matrix.html · methodology.html · 404.html
├─ src/        app.js (Audition·Blind·Recheck·UIState·hashFold·Canvas 영수증·워치리스트·.ics·검색) · style.css (상단 토큰 주석)
├─ data/       snapshot/2026-12-20 · 2026-12-27/ · raw/q_*.json(17) · featured.json · population.json · raw/mois_population_2026-11.csv
└─ docs/       빌드 산출물(GitHub Pages 루트): index.html · m/13 · q/17 · r/75 · u/91 · matrix · methodology · 404 · og/199 · data/*.json · status.json · validation.json · sitemap.xml · robots.txt · assets/ · screenshots/
```

- 빌드: `scripts/fetch.py` → `data/` → `scripts/build.py` → `docs/` (200 HTML, 18.8MB) → `scripts/verify_site.py` → `docs/validation.json`.
- 검색 노출: 199 URL sitemap(`/`, `/r/75`, `/u/91`, `/m/13`, `/q/17`, matrix, methodology), 전 페이지 canonical·OG(Twitter card 포함)·JSON-LD, `robots.txt`, OG 199장(홈·동네·업종·매치업 13·질문 17). JS는 `app.js?v=<해시>` 캐시 무효화, 서버 런타임 없음.

## 7. QA 기록 (2026-12-31, v7 배포 후 · 원격 Chrome iframe 하네스)

| 항목 | 결과 |
|---|---|
| 정적 검증 | `verify_site.py` ok — §5 표 (200 HTML · 내부 링크 33,063 누락 0 · 키 0 · NaN 0 · 딥링크 0 · sitemap 199/199 링크 · design 0 · 인라인 `.gr-in` 54/보드 18) |
| 첫 화면·순서 | 1280×800: 선택 3칸 → `judgement`(하단 784px · 도장·점수·이유·출처) → `ticket` → `rounds` → `receipt-lines` → `next-do`. `#blind`·`#recheck`는 첫 HTML에 `details` **닫힘**(`open` 없음) 상태 |
| 해시 진입 | `#blind`로 열면 `details.open=true`, 정답 상자 숨김(idle) · `#recheck`로 열면 `details.open=true` · `hashFold()`가 `hashchange`에도 반응 |
| 블라인드 | 초기 `data-state="idle"` → `A 성북` 클릭 → `반전 — 내 직감이 뒤집혔다 · 내 예측 A 성북 → 도장은 B 목동 — 성북 0 : 8 목동` · `1전 0승 1반전 · 적중률 0%` → `다음 블라인드 대결` → 성북 vs 구미 · idle → `B 구미` 클릭 → `적중 — 내 직감이 맞혔다` · `2전 1승 1반전 · 50%` → A를 강남으로 바꾸면 `정답 — B 승 0 : 3` · idle. summary(`#blind-sum`)도 함께 갱신 |
| 주간 재심사 대시보드 | 펼침 → `워치리스트에 담기` → `저장: 2026-53주 · B 승 0:8 → 지금 B 승 0:8 · 판정 그대로` · 체크 2개 → `2/5 완료` · 계약일 2027-01-05 → `계약 D-5일 (2027-01-05) · 그 전 주간 재심 1회 (다음 갱신 1월 4일(월) 06:00 KST · 매주 월 06:00 KST)` · 2026-12-31 → `계약 D-DAY (2026-12-31) · 그 전 주간 재심 0회` |
| 영수증 PNG | `AuditionCanvas.draw()` 1080×1920 (415,008 bytes 실측 유지, 영수증 줄 구성 동일) |
| 모바일 390px | 12쪽 `scrollWidth == clientWidth == 375`, 가로 넘침 0, 최소 터치 44px(요약 `summary` 48px) |
| 1280×800 | `scrollWidth == clientWidth == 1265`, 넘침 0 |
| 인라인 링크 | 홈 `.gr-in` 54개 · 보드 18개 · 예: `성북 지역 지수 원문 ↗` `/ko-kr/r/seoul-seongbuk` |
| 배포 | https://adqwzx.github.io/unasked-neighborhood/ HTTP 200, v7 `.rev-strip`·`fold blind`·`judgement→ticket→rounds` 순서 반영 확인 |

## 8. 데이터 출처 · 라이선스

- **출처: GenRank.com** — 지역 지수 2026-53주(week_start 2026-12-27), 방법론 v7.2, API v2. 질문 원문 17쌍은 `/categories/{key}/questions?region_id={slug}` 응답을 그대로 인용.
- **행정안전부 주민등록 인구통계** 2026-11-30 기준 (jumin.mois.go.kr, 공공 통계).
- 위치 좌표 © OpenStreetMap contributors (Nominatim, ODbL 1.0). 글꼴 Noto Serif KR · Noto Sans KR (SIL OFL 1.1). 코드 MIT.
- 이 도구는 AI 추천 순위·질문 문장이 아니라 "AI가 어느 동네에 무엇을 묻고 있는가"의 측정값을 비교한다. 투자·계약 권유가 아니며, 판정은 스냅샷 시점의 GenRank.com 지역 지수와 행안부 인구로 계산한 규칙 결과다.

## 9. 만든 사람 · AI 사용 범위

- 기획·검수·제출: **하재언** (참가번호 0755). 구현: AI 어시스턴트 Pickle(Anthropic Claude 기반) — 수집·빌드·판정 함수·템플릿·CSS·JS·영수증 Canvas·README 초안. 시연 영상: v5 「상권 오디션」 61초 — https://youtu.be/Se8AccGQnGs (YouTube 공개, 1920×1080 · 13.8MB · AI 음성 나레이션).
